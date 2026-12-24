import io
import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageOps, UnidentifiedImageError
from rembg import new_session, remove

MODEL = os.environ.get('REMBG_MODEL', 'isnet-general-use')
state = {}
# FastAPI runs sync endpoints in a thread pool: without the lock a timed-out request and the next one would infer at once.
inference = threading.Lock()


@asynccontextmanager
async def lifespan(_app):
    # One session for the process: loading the model per request would cost seconds and RAM.
    state['session'] = new_session(MODEL)
    yield


app = FastAPI(lifespan=lifespan)


@app.get('/health')
def health():
    return {'ok': True, 'model': MODEL}


@app.post('/remove')
def remove_background(file: UploadFile):
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(file.file.read())))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=415, detail='Formato non supportato')
    with inference:
        out = remove(img.convert('RGB'), session=state['session'])
    buf = io.BytesIO()
    out.save(buf, format='PNG')
    return Response(buf.getvalue(), media_type='image/png')
