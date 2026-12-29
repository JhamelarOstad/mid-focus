"""Draws the wood, leather and linen of the Skeuomorphism theme from noise, as seamless tiles. Needs numpy and Pillow. Only run it to change them: python3 tools/themes/textures.py"""
import pathlib
import numpy as np
from PIL import Image
here = pathlib.Path(__file__).parent; R = np.random.default_rng(7)

def noise(h, w, fy, fx, p=2.0):
    """Soft noise that repeats at the edges. A larger fy or fx makes it finer that way."""
    y, x = np.fft.fftfreq(h)[:, None] * h, np.fft.fftfreq(w)[None] * w
    r = np.sqrt((y / fy) ** 2 + (x / fx) ** 2); n = np.fft.ifft2(np.fft.fft2(R.normal(size=(h, w))) / (1 + r ** p)).real
    return (n - n.mean()) / n.std()

def mix(t, *stops):
    t = np.clip(t, 0, 1); k = np.linspace(0, 1, len(stops)); return np.stack([np.interp(t, k, [s[i] for s in stops]) for i in range(3)], -1)

def light(z, k):
    gx, gy = np.roll(z, -1, 1) - np.roll(z, 1, 1), np.roll(z, -1, 0) - np.roll(z, 1, 0); return -(gx * .6 + gy) * k

def save(a, name, q): Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(here / name, quality=q, method=6); print(name, (here / name).stat().st_size)

def wood(h=640, w=480, boards=3):
    out = np.zeros((h, w, 3)); bw = w // boards
    for b in range(boards):
        x = np.linspace(0, 1, bw)[None]; warp = noise(h, bw, 2.2, 1.6, 3)
        ring = np.sin((x * (7 + b) + warp * .55 + b) * 2 * np.pi) * .5 + .5
        fine = noise(h, bw, 5, 90, 1.6); pore = np.clip(noise(h, bw, 12, 150, 1.3) - 1.35, 0, 1)
        t = .5 + (ring ** 1.6 - .4) * .3 + fine * .085 + (b - 1) * .07 - pore * .35
        out[:, b * bw:(b + 1) * bw] = mix(t, (58, 31, 14), (112, 66, 32), (158, 101, 54), (190, 131, 78))
        out[:, b * bw:b * bw + 2] *= .38; out[:, b * bw + 2:b * bw + 4] *= 1.18
    return out

def leather(n=256, m=26):
    p = (np.stack(np.mgrid[0:m, 0:m], -1).reshape(-1, 2) + R.random((m * m, 2)) * .95) * n / m; y, x = np.mgrid[0:n, 0:n]; d = np.full((2, n, n), 1e9)
    for py, px in p:
        dy, dx = np.abs(y - py), np.abs(x - px); q = np.hypot(np.minimum(dy, n - dy), np.minimum(dx, n - dx))
        d[1] = np.where(q < d[0], d[0], np.minimum(d[1], q)); d[0] = np.minimum(d[0], q)
    z = np.clip((d[1] - d[0]) / 5, 0, 1) ** .5; z = (z + np.roll(z, 1, 0) + np.roll(z, 1, 1) + np.roll(z, (1, 1), (0, 1))) / 4
    s = light(z, 26) + (z - .8) * 22 + noise(n, n, 40, 40, 1) * 2.5
    return np.array([124, 66, 34])[None, None] * (1 + s[..., None] / 100)

def linen(n=96):
    y, x = np.mgrid[0:n, 0:n]; a, b = noise(n, n, 3, 60, 1.5), noise(n, n, 60, 3, 1.5)
    s = np.where((x // 2 + y // 2) % 2, a, b) * 6 + ((x % 2) + (y % 2) - 1) * 5
    return np.array([72, 75, 84])[None, None] + s[..., None]

save(wood(), 'wood.webp', 58); save(leather(), 'leather.webp', 50); save(linen(), 'linen.webp', 88)
