import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AutoProcessor, AutoTokenizer, RawImage, SiglipTextModel, SiglipVisionModel, env, softmax, dot } from '@huggingface/transformers'
import sharp from 'sharp'
import { dataDir } from './db'
import { ALL_PROMPTS, type Classifier } from './describe'

// Marqo FashionSigLIP (Apache-2.0): a SigLIP model fine-tuned on fashion products, run on the CPU in this process.
// fp32 on purpose: fp16 crashes onnxruntime on the CPU, and int8 misread plain jeans as striped on the owner's wardrobe.
const MODEL_ID = 'Marqo/marqo-fashionSigLIP'
const DTYPE = 'fp32'

type Loaded = {
  vision: Awaited<ReturnType<typeof SiglipVisionModel.from_pretrained>>
  processor: Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>
  prompts: Map<string, number[]>
}
let loading: Promise<Loaded> | null = null

// Bytes received per model file while it downloads, for the settings page.
const received = new Map<string, number>()
type Progress = { status: string, file?: string, loaded?: number }
const progress_callback = (p: Progress) => { if (p.status === 'progress' && p.file) received.set(p.file, p.loaded ?? 0) }

export type ModelState = { state: 'missing' | 'downloading' | 'ready', downloadedMb: number }
/** Whether the model is on disk yet, and how much of it has arrived while it downloads. */
export function modelState(): ModelState {
  const downloadedMb = Math.round([...received.values()].reduce((a, b) => a + b, 0) / 1e6)
  if (existsSync(join(dataDir(), 'models', MODEL_ID, 'onnx', 'vision_model.onnx'))) return { state: 'ready', downloadedMb }
  return { state: loading ? 'downloading' : 'missing', downloadedMb }
}

/** Starts loading the model (downloading it the first time) without waiting for it. */
export function prepareFashionModel(): void {
  loading ??= load().catch((e) => { loading = null; console.error('[describe] model:', e); throw e })
  loading.catch(() => {})
}

// The text side only turns the fixed prompts into vectors (~440 MB): they are kept in a file next to the model,
// so the text model loads only when a prompt is new.
async function promptVectors(dir: string): Promise<Map<string, number[]>> {
  const file = join(dir, 'prompt-vectors.json')
  const known = new Map<string, number[]>(Object.entries(await readFile(file, 'utf8').then(JSON.parse).catch(() => ({}))))
  const missing = ALL_PROMPTS.filter(p => !known.has(p))
  if (!missing.length) return known
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID)
  const text = await SiglipTextModel.from_pretrained(MODEL_ID, { dtype: DTYPE, progress_callback })
  const { text_embeds } = await text(tokenizer(missing, { padding: 'max_length', truncation: true }))
  ;(text_embeds.normalize().tolist() as number[][]).forEach((v, i) => known.set(missing[i]!, v))
  await text.dispose()
  await writeFile(file, JSON.stringify(Object.fromEntries(known)))
  return known
}

async function load(): Promise<Loaded> {
  env.cacheDir = join(dataDir(), 'models') // downloaded on first use (~800 MB), then kept with the data
  const prompts = await promptVectors(env.cacheDir)
  const [processor, vision] = await Promise.all([AutoProcessor.from_pretrained(MODEL_ID), SiglipVisionModel.from_pretrained(MODEL_ID, { dtype: DTYPE, progress_callback })])
  return { vision, processor, prompts }
}

// One image at a time: the queue and "describe the wardrobe" may ask together, and each inference uses every core.
let chain: Promise<unknown> = Promise.resolve()

/** Classifies with the local fashion model; the first call loads it (about a minute), later ones take ~0.1 s. */
export const classifyFashion: Classifier = (image, groups) => {
  const run = async () => {
    prepareFashionModel() // a failed download is retried next time
    const { vision, processor, prompts } = await loading!
    // Cutouts are transparent: on white they look like the product photos the model learnt from.
    const { data, info } = await sharp(image).flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const { image_embeds } = await vision(await processor(new RawImage(new Uint8ClampedArray(data), info.width, info.height, 3)))
    const v = (image_embeds.normalize().tolist() as number[][])[0]!
    return Object.fromEntries(Object.entries(groups).map(([group, options]) => {
      const keys = Object.keys(options)
      const p = softmax(keys.map(k => 100 * dot(v, prompts.get(options[k]!)!)))
      return [group, Object.fromEntries(keys.map((k, i) => [k, p[i]!]))]
    }))
  }
  const next = chain.then(run, run)
  chain = next.catch(() => {})
  return next
}
