# Optional AI: describing garments from their photo

## Why
The outfit rules the owner's liked looks call for (one patterned statement piece, wide trousers) need two facts the app did not know: a garment's pattern and, for bottoms, its fit. Typing them for every garment is a chore; a model can read them from the cutout.

## Decisions (owner)
- Optional: a switch in Impostazioni, off by default. Off, nothing loads and the app works as before.
- Local, not online: photos never leave the home server.
- The AI only suggests: it fills empty fields; the owner confirms in "Da rivedere" and can change anything.

## Approaches considered
1. Claude online (most accurate; photos leave the server, needs a paid key). Not chosen: privacy.
2. Marqo FashionSigLIP in the Python rembg service (PyTorch). Dropped: ~1-2 GB more image and memory for torch.
3. **Chosen:** Marqo FashionSigLIP (Apache-2.0) as ONNX inside the Nuxt server via `@huggingface/transformers`, zero-shot against fixed English prompts.

## What it does
- New garment fields `pattern` (solid, graphic, camo, check, stripes) and `fit` (wide, straight, slim; bottoms only), editable in the garment form.
- After the cutout, with the AI on: suggests category (if empty, ≥70%), pattern (≥60%) and fit (bottoms, ≥60%). Below the threshold the field stays empty. A failure never blocks the garment.
- "Descrivi i capi che hai già" fills pattern and fit on existing garments missing them.
- Scoring: two patterned pieces that both show (visible weight ≥0.5) −1.5; a wide bottom +0.25.

## Measured on the owner's wardrobe (CPU)
- ~0.1 s per garment; first load downloads ~800 MB into `<data>/models`.
- fp16 crashes onnxruntime-node on the CPU. int8 vision uses ~310 MB instead of ~800 MB but calls the plain Saikuru jacket "graphic": fp32 kept.
- Prompt vectors are cached in `<data>/models/prompt-vectors.json`, so the text model loads only when a prompt changes.
- Category: 15/19 right; most misses were very wide jeans read as shorts (one "jeans" was actually denim shorts).

## Left out
Styles and seasons (subjective, the category defaults already cover them), rendered outfits (separate experiment).
