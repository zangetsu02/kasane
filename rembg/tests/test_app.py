import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app import app, cut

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
        assert client.get('/health').json() == {'ok': True, 'model': 'isnet-general-use', 'clothes': 'u2net_cloth_seg'}


def _mask(fill: float) -> Image.Image:
    """A 100x100 cutout whose top `fill` share is opaque."""
    out = Image.new('RGBA', (100, 100), (0, 0, 0, 0))
    out.paste((0, 0, 0, 255), (0, 0, 100, round(100 * fill)))
    return out


def test_cut_keeps_the_clothes_model_when_it_finds_a_garment():
    # The general model also keeps a hanger (a little extra at the top): the clothes cutout wins.
    out = cut(lambda model: _mask(0.3) if model == 'clothes' else _mask(0.32))
    assert out.getpixel((50, 31))[3] == 0


def test_cut_falls_back_to_the_general_model_when_the_clothes_model_invents_area():
    # Shoes half-recognised as clothes: the clothes mask spills over what the general model sees.
    out = cut(lambda model: _mask(0.5) if model == 'clothes' else _mask(0.4))
    assert out.getpixel((50, 45))[3] == 0


def test_cut_falls_back_to_the_general_model_when_the_clothes_model_finds_nothing():
    # Shoes, bags and jewellery are not clothes to that model: it returns an empty mask.
    out = cut(lambda model: _mask(0) if model == 'clothes' else _mask(0.5))
    assert out.getpixel((50, 40))[3] == 255
