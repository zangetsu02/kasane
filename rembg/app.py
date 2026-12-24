import io
import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageOps, UnidentifiedImageError
import onnxruntime as ort
from rembg import new_session, remove

MODEL = os.environ.get('REMBG_MODEL', 'isnet-general-use')
# Trained on clothes only: it drops the hanger and the wall a general model keeps,
# but finds nothing in shoes, bags or jewellery, which then go to MODEL.
CLOTHES_MODEL = 'u2net_cloth_seg'
# Below this share of opaque pixels the clothes model found no garment.
MIN_COVERAGE = 0.02
# The models see 320-1024 px anyway: inferring on a phone's 12 MP photo only costs gigabytes of RAM.
MAX_SIDE = 1600


def session(model: str):
    opts = ort.SessionOptions()
    # Without this ONNX keeps each request's peak memory for the next one, and two models outgrow the container.
    opts.enable_cpu_mem_arena = False
    return new_session(model, sess_opts=opts)
state = {}
# FastAPI runs sync endpoints in a thread pool: without the lock a timed-out request and the next one would infer at once.
inference = threading.Lock()


@asynccontextmanager
async def lifespan(_app):
    # One session for the process: loading the model per request would cost seconds and RAM.
    state['general'] = session(MODEL)
    state['clothes'] = session(CLOTHES_MODEL)
    yield


app = FastAPI(lifespan=lifespan)


@app.get('/health')
def health():
    return {'ok': True, 'model': MODEL, 'clothes': CLOTHES_MODEL}


def coverage(cutout: Image.Image) -> float:
    alpha = cutout.getchannel('A').point(lambda a: 255 if a > 128 else 0)
    return alpha.histogram()[255] / (cutout.width * cutout.height)


def cut(run) -> Image.Image:
    """Cut out with the clothes model, falling back to the general one when it finds no garment."""
    out = run('clothes')
    return out if coverage(out) >= MIN_COVERAGE else run('general')


@app.post('/remove')
def remove_background(file: UploadFile):
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(file.file.read())))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=415, detail='Formato non supportato')
    with inference:
        rgb = img.convert('RGB')
        small = rgb.copy()
        small.thumbnail((MAX_SIDE, MAX_SIDE))
        # 'attire' keeps tops, bottoms and dresses together in one mask.
        mask = cut(lambda model: remove(small, session=state[model], **({'cc': 'attire'} if model == 'clothes' else {})))
    rgb.putalpha(mask.getchannel('A').resize(rgb.size, Image.Resampling.LANCZOS))
    buf = io.BytesIO()
    rgb.save(buf, format='PNG')
    return Response(buf.getvalue(), media_type='image/png')
