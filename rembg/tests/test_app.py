import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app import app

FIXTURE = str(Path(__file__).parent / 'fixtures' / 'shirt_on_bed.jpg')


def test_remove_returns_rgba_cutout_same_size():
    with TestClient(app) as client, open(FIXTURE, 'rb') as f:
        r = client.post('/remove', files={'file': ('shirt.jpg', f, 'image/jpeg')})
    assert r.status_code == 200
    assert r.headers['content-type'] == 'image/png'
    out = Image.open(io.BytesIO(r.content))
    assert out.mode == 'RGBA'
    assert out.size == Image.open(FIXTURE).size
    w, h = out.size
    alpha = out.getchannel('A')
    for corner in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        assert alpha.getpixel(corner) < 16
    assert alpha.getpixel((w // 2, h // 2)) > 240


def test_remove_rejects_non_image():
    with TestClient(app) as client:
        r = client.post('/remove', files={'file': ('x.jpg', b'not an image', 'image/jpeg')})
    assert r.status_code == 415
    assert r.json() == {'detail': 'Formato non supportato'}


def test_health_reports_model():
    with TestClient(app) as client:
        assert client.get('/health').json() == {'ok': True, 'model': 'isnet-general-use'}
