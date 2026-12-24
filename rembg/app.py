import io
import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageChops, ImageOps, UnidentifiedImageError
import onnxruntime as ort
from rembg import new_session, remove

MODEL = os.environ.get('REMBG_MODEL', 'isnet-general-use')
# Trained on clothes only: it drops the hanger and the wall a general model keeps,
# but finds nothing in shoes, bags or jewellery, which then go to MODEL.
CLOTHES_MODEL = 'u2net_cloth_seg'
# Below this share of opaque pixels the clothes model found no garment.
MIN_COVERAGE = 0.02
# Real clothes add under 1% to the general cutout (measured on the owner's jeans, jackets, hoodie, cap); a half-seen sneaker added 8%.
MAX_INVENTED = 0.03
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
    return _opaque(cutout).histogram()[255] / (cutout.width * cutout.height)


def _opaque(cutout: Image.Image) -> Image.Image:
    return cutout.getchannel('A').point(lambda a: 255 if a > 128 else 0)


def invented(clothes: Image.Image, general: Image.Image) -> float:
    """Share of the clothes mask the general model does not see: high when the item is not clothing."""
    c, g = _opaque(clothes), _opaque(general)
    extra = ImageChops.subtract(c, g).histogram()[255]
    return extra / max(c.histogram()[255], 1)


def cut(run) -> Image.Image:
    """
    The clothes cutout when it is one: it drops the hanger and the wall the general model keeps.
    The general cutout when the clothes model finds nothing (shoes, bags) or half-finds it and invents
    area around it (a sneaker came back with white flecks along the sole).
    """
    clothes = run('clothes')
    general = run('general')
    if coverage(clothes) < MIN_COVERAGE or invented(clothes, general) > MAX_INVENTED:
        return general
    return clothes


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
