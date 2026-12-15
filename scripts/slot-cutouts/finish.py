"""Give photo cut-outs the Gemini look: the same symmetric almond outline per
finger and a smooth gel-dome light, keeping the real design from Gabs's photo.

usage: finish.py <raw-root> <out-root> <set-id> [...]
  raw-root/<set>/<finger>.webp  -> cutout.py output (tip up)
  out-root/<set>/<finger>.webp + preview.png, and out-root/<set>/compare.png
"""
import io, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO = Path(__file__).resolve().parents[2]
FINGERS = ["thumb", "index", "middle", "ring", "pinky"]
TEMPLATE_SETS = ["red-velvet-snow", "peppermint-gingerbread"]  # Gemini redraws
H = 480
CREAM = (0xFB, 0xF6, 0xF1)


def profile(alpha):
    """Per-row (left, right) edges of a tip-up mask, rows from top of mask."""
    m = alpha > 127
    rows = np.where(m.any(1))[0]
    m = m[rows.min(): rows.max() + 1]
    L = np.array([np.argmax(r) if r.any() else np.nan for r in m], float)
    R = np.array([len(r) - 1 - np.argmax(r[::-1]) if r.any() else np.nan for r in m], float)
    return L, R


def resample(v, n):
    x = np.linspace(0, 1, len(v)); return np.interp(np.linspace(0, 1, n), x, v)


_T = {}
def template(finger):
    """Symmetric half-width profile (480 rows) and width, averaged over the Gemini sets."""
    if finger not in _T:
        hws = []
        for s in TEMPLATE_SETS:
            a = np.array(Image.open(REPO / "public/slot-nails" / s / f"{finger}.webp"))[:, :, 3]
            L, R = profile(a)
            hws.append(resample((R - L) / 2, H))
        hw = np.mean(hws, 0)
        hw = cv2.GaussianBlur(hw.reshape(-1, 1), (1, 0), 2).ravel()
        # Round caps: a smooth point at the tip, a soft curve at the cuticle.
        y = np.arange(H, dtype=float)
        k = int(np.argmax(hw > 0.75 * hw.max()))
        hw[:k] = hw[k] * np.clip(y[:k] / k, 0, 1) ** 0.62
        kb = H - 1 - int(np.argmax(hw[::-1] > 0.55 * hw.max()))
        n = H - 1 - kb
        hw[kb:] = hw[kb] * np.sqrt(np.clip((H - 1 - y[kb:]) / n, 0, 1))
        _T[finger] = hw
    return _T[finger]


def smooth_edges(L, R):
    n = len(L); y = np.arange(n)
    ok = ~np.isnan(L)
    L = np.interp(y, y[ok], L[ok]); R = np.interp(y, y[ok], R[ok])
    c = (L + R) / 2; w = (R - L) / 2
    k = max(5, n // 25) | 1
    c = cv2.GaussianBlur(c.reshape(-1, 1), (1, k), 0).ravel()
    # A straight centre line keeps the nail from bending.
    cf = np.polyval(np.polyfit(y, c, 1), y)
    w = cv2.GaussianBlur(w.reshape(-1, 1), (1, k), 0).ravel()
    return cf - w, cf + w


def reshape(src_rgba, finger):
    a = src_rgba[:, :, 3]
    rows = np.where((a > 127).any(1))[0]
    src = src_rgba[rows.min(): rows.max() + 1].astype(np.float32)
    L, R = smooth_edges(*profile(src[:, :, 3]))
    hw = template(finger)
    W = int(np.ceil(hw.max() * 2)) + 8
    c = W / 2
    yo, xo = np.mgrid[0:H, 0:W].astype(np.float32)
    t = yo / (H - 1)
    ys = 2 + t * (len(L) - 5)  # skip the outermost rows, which carry the dark rim
    hwr = hw[yo.astype(int)]
    u = (xo + 0.5 - (c - hwr)) / np.maximum(2 * hwr, 1e-3)          # 0..1 across the nail
    uc = np.clip(u, 0.035, 0.965)                                     # stay off the skin rim
    Ls = np.interp(ys, np.arange(len(L)), L); Rs = np.interp(ys, np.arange(len(R)), R)
    xs = Ls + uc * (Rs - Ls)
    rgb = cv2.remap(np.ascontiguousarray(src[:, :, :3]), xs.astype(np.float32), ys.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # Anti-aliased template alpha from signed distance to the outline.
    d = (hwr - np.abs(xo + 0.5 - c))
    alpha = np.clip(d / 1.2 + 0.5, 0, 1)
    alpha[(t < 0.004) | (t > 0.996)] *= 0.0
    return np.clip(rgb, 0, 255), alpha, u, t


def despecular(rgba):
    """Remove the lamp's glare from a photo cut: bright, colourless spots and
    streaks smaller than ~70 px (at 480 px tall). Large white paint stays."""
    rgb = np.ascontiguousarray(rgba[:, :, :3]); a = rgba[:, :, 3] > 127
    white = rgb.min(axis=2)                                   # high only for near-white pixels
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71))
    base = cv2.morphologyEx(white, cv2.MORPH_OPEN, k)          # whiteness without small bright bits
    tophat = white.astype(np.int16) - base.astype(np.int16)
    spec = ((tophat > 30) & (white > 165) & (hsv[:, :, 1] < 110) & a).astype(np.uint8)
    # Keep painted dots. Opening removes thin glare streaks but keeps solid
    # spots; small round spots are design, so protect them.
    pale = ((white > 140) & (hsv[:, :, 1] < 130) & a).astype(np.uint8)
    solid = cv2.morphologyEx(pale, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    protect = np.zeros_like(spec)
    n, lab, st, _ = cv2.connectedComponentsWithStats(solid, connectivity=8)
    for i in range(1, n):
        area = st[i, cv2.CC_STAT_AREA]
        w, h = st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT]
        cnts, _ = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        circ = 4 * np.pi * area / max(cv2.arcLength(cnts[0], True), 1) ** 2
        if 60 < area < 1500 and circ > 0.6 and 0.6 < w / max(h, 1) < 1.6:
            protect[lab == i] = 1
    protect = cv2.dilate(protect, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    spec = cv2.dilate(spec, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    spec[protect > 0] = 0
    out = rgba.copy()
    fill = cv2.inpaint(rgb, spec, 11, cv2.INPAINT_TELEA)
    # Soften the filled area so it doesn't look smeared.
    soft = cv2.GaussianBlur(fill, (0, 0), 3)
    m = cv2.GaussianBlur(spec.astype(np.float32), (0, 0), 3)[..., None]
    out[:, :, :3] = (fill * (1 - m) + soft * m).round().astype(np.uint8)
    return out


def gel_light(rgb, alpha, u, t, gain):
    """Even exposure, gentle dome shading and a soft gloss streak, like the Gemini redraws."""
    x = rgb * gain
    edge = np.clip(np.abs(2 * u - 1), 0, 1)
    shade = 1 - 0.16 * edge ** 2.4 - 0.06 * np.clip((t - 0.85) / 0.15, 0, 1)   # darker rim and cuticle
    x = x * shade[..., None]
    fade = np.clip(t / 0.18, 0, 1) * np.clip((0.92 - t) / 0.25, 0, 1)
    streak = 0.30 * np.exp(-((u - 0.30) / 0.05) ** 2) * fade
    rim = 0.10 * np.exp(-((u - 0.86) / 0.04) ** 2) * fade
    g = (streak + rim)[..., None]
    x = x * (1 - g) + 255 * g
    return np.clip(x, 0, 255)


def set_gain(raws):
    """One exposure correction per set so the five nails match and sit near the Gemini brightness."""
    lums = []
    for im in raws:
        a = im[:, :, 3] > 200
        lum = cv2.cvtColor(im[:, :, :3], cv2.COLOR_RGB2GRAY)[a]
        lums.append(np.percentile(lum, 60))
    med = float(np.median(lums))
    return float(np.clip(165 / max(med, 1), 0.85, 1.25))


def save_webp(arr, path, max_kb=60):
    im = Image.fromarray(arr, "RGBA")
    for q in (90, 85, 80, 75, 70):
        buf = io.BytesIO(); im.save(buf, "WEBP", quality=q, alpha_quality=100, method=6)
        if buf.tell() <= max_kb * 1024 or q == 70:
            path.write_bytes(buf.getvalue()); return


def strip(ims, h, bg=CREAM, gap=None):
    ims = [i.resize((round(i.width * h / i.height), h), Image.LANCZOS) for i in ims]
    gap = gap or h // 10
    W = sum(i.width for i in ims) + gap * (len(ims) + 1)
    out = Image.new("RGBA", (W, h + 2 * gap), bg + (255,)); x = gap
    for i in ims: out.alpha_composite(i, (x, gap)); x += i.width + gap
    return out


def finish_set(raw_root, out_root, sid, spec=True):
    raws = [np.array(Image.open(raw_root / sid / f"{f}.webp").convert("RGBA")) for f in FINGERS]
    if spec:
        raws = [despecular(r) for r in raws]
    gain = set_gain(raws)
    outs = []
    (out_root / sid).mkdir(parents=True, exist_ok=True)
    for f, r in zip(FINGERS, raws):
        rgb, alpha, u, t = reshape(r, f)
        rgb = gel_light(rgb, alpha, u, t, gain)
        arr = np.dstack([rgb, alpha * 255]).round().astype(np.uint8)
        save_webp(arr, out_root / sid / f"{f}.webp")
        outs.append(Image.fromarray(arr, "RGBA"))
    strip(outs, 160).convert("RGB").save(out_root / sid / "preview.png", optimize=True)
    before = strip([Image.open(raw_root / sid / f"{f}.webp").convert("RGBA") for f in FINGERS], 300)
    after = strip(outs, 300)
    cmp = Image.new("RGB", (max(before.width, after.width), before.height + after.height + 40), CREAM)
    cmp.paste(before, (0, 40)); cmp.paste(after, (0, 40 + before.height))
    ImageDraw.Draw(cmp).text((16, 10), f"{sid}: photo cut (top) / finished (bottom)  gain {gain:.2f}", fill=(60, 40, 40), font=ImageFont.load_default(20))
    cmp.save(out_root / sid / "compare.png")
    return gain


if __name__ == "__main__":
    raw_root, out_root = Path(sys.argv[1]), Path(sys.argv[2])
    # "<set>:nospec" keeps bright white line art that the reflection remover would eat.
    for arg in sys.argv[3:]:
        sid, _, flag = arg.partition(":")
        print(sid, "gain", round(finish_set(raw_root, out_root, sid, spec=flag != "nospec"), 2))
