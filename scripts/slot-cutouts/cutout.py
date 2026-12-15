"""
Nail slot machine cut-outs: turn one nail-set photo into five transparent,
tip-up nail images plus an email preview strip.

See README.md in this folder for setup and the prompt JSON format.

Pipeline per nail:
  1. Crop a generous region around the nail's rough box and upscale it so it
     fills the SAM encoder frame (1024x684). Small nails get more pixels.
  2. Segment Anything (ONNX, via rembg's SAM session) with the box plus
     positive/negative points, then one refinement pass fed with the first
     pass's low-res mask.
  3. Clean the mask: keep the component under the prompt, fill holes, smooth.
  4. Rotate so the nail's long axis is vertical and the given tip point is up.
  5. Erode slightly (drops the skin-colored rim), feather ~1px, crop, resize to
     the output height, and save as transparent WebP.
Then a cream-background PNG strip of all five nails, thumb to pinky.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

FINGERS = ["thumb", "index", "middle", "ring", "pinky"]
ENC_H, ENC_W = 684, 1024  # rembg's SAM encoder input size (h, w)
CREAM = (0xFB, 0xF6, 0xF1)


# --------------------------------------------------------------------------- SAM


class Sam:
    def __init__(self, model: str):
        from rembg import new_session  # imported late so --help works without it

        session = new_session("sam", sam_model=model)
        self.encoder = session.encoder
        self.decoder = session.decoder
        self.enc_input = self.encoder.get_inputs()[0].name

    def segment(self, rgb: np.ndarray, box, pos, neg, refine: bool = True):
        """rgb is HxWx3 uint8 at most ENC_H x ENC_W. Coordinates are in rgb's pixels.
        Returns (logits HxW float32, predicted IoU)."""
        h, w = rgb.shape[:2]
        assert h <= ENC_H and w <= ENC_W
        frame = np.zeros((ENC_H, ENC_W, 3), np.float32)
        frame[:h, :w] = rgb
        emb = self.encoder.run(None, {self.enc_input: frame})[0]

        pts = [box[:2], box[2:]] + [list(p) for p in pos] + [list(p) for p in neg]
        lbl = [2, 3] + [1] * len(pos) + [0] * len(neg)
        # The ONNX decoder expects one padding point labelled -1 when no box is
        # given; with a box it is harmless, so always add it.
        coords = np.array([pts + [[0, 0]]], np.float32)
        # Encoder frame coords -> SAM's 1024-long-side coords. The frame is
        # already 1024 wide, so this is the identity.
        labels = np.array([lbl + [-1]], np.float32)
        mask_in = np.zeros((1, 1, 256, 256), np.float32)
        has_mask = np.zeros(1, np.float32)
        best = None
        for _ in range(2 if refine else 1):
            masks, iou, low = self.decoder.run(
                None,
                {
                    "image_embeddings": emb,
                    "point_coords": coords,
                    "point_labels": labels,
                    "mask_input": mask_in,
                    "has_mask_input": has_mask,
                    "orig_im_size": np.array([ENC_H, ENC_W], np.float32),
                },
            )
            best = (masks[0, 0, :h, :w].astype(np.float32), float(iou[0, 0]))
            mask_in = low[:, :1].astype(np.float32)
            has_mask = np.ones(1, np.float32)
        return best


# ----------------------------------------------------------------------- helpers


def load_rgb(path: Path) -> np.ndarray:
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    return np.array(im)


def largest_component_at(mask: np.ndarray, seeds) -> np.ndarray:
    n, lab = cv2.connectedComponents(mask.astype(np.uint8), connectivity=8)
    if n <= 2:
        return mask.astype(bool)
    ids = {int(lab[int(y), int(x)]) for x, y in seeds if 0 <= int(y) < lab.shape[0] and 0 <= int(x) < lab.shape[1]}
    ids.discard(0)
    if not ids:  # fall back to the biggest blob
        sizes = np.bincount(lab.ravel())
        sizes[0] = 0
        ids = {int(sizes.argmax())}
    return np.isin(lab, list(ids))


def fill_holes(mask: np.ndarray) -> np.ndarray:
    m = mask.astype(np.uint8) * 255
    h, w = m.shape
    flood = m.copy()
    ff = np.zeros((h + 2, w + 2), np.uint8)
    # flood from every border pixel that is background
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if flood[y, x] == 0:
            cv2.floodFill(flood, ff, (x, y), 255)
    holes = cv2.bitwise_not(flood)
    return (m | holes) > 0


def smooth_mask(mask: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0:
        return mask
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * radius + 1, 2 * radius + 1))
    m = mask.astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k)
    # blur + threshold rounds off pixel stair-steps
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), radius * 0.8)
    return m > 0.5


def axis_angle(mask: np.ndarray, tip_xy) -> float:
    """Angle (degrees, for cv2.getRotationMatrix2D) that turns the mask's long
    axis vertical with the tip end on top."""
    ys, xs = np.nonzero(mask)
    pts = np.stack([xs, ys], 1).astype(np.float64)
    c = pts.mean(0)
    cov = np.cov((pts - c).T)
    evals, evecs = np.linalg.eigh(cov)
    v = evecs[:, np.argmax(evals)]  # long axis (x, y)
    t = np.asarray(tip_xy, np.float64) - c
    if np.dot(v, t) < 0:
        v = -v
    # v points from centre to tip. We want it to point up (0, -1) on screen.
    ang_v = np.degrees(np.arctan2(v[1], v[0]))  # image coords, y down
    # cv2 positive angle = counter-clockwise on screen. Rotating a screen
    # vector by +a (ccw) changes its atan2 (y-down) angle by -a.
    return ang_v + 90.0


def rotate(img: np.ndarray, angle: float, interp) -> np.ndarray:
    h, w = img.shape[:2]
    c = (w / 2, h / 2)
    M = cv2.getRotationMatrix2D(c, angle, 1.0)
    cos, sin = abs(M[0, 0]), abs(M[0, 1])
    nw, nh = int(h * sin + w * cos) + 2, int(h * cos + w * sin) + 2
    M[0, 2] += nw / 2 - c[0]
    M[1, 2] += nh / 2 - c[1]
    return cv2.warpAffine(img, M, (nw, nh), flags=interp, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


# ---------------------------------------------------------------------- one nail


def cut_nail(sam: Sam, src_rgb: np.ndarray, spec: dict, out_h: int, debug_prefix: Path | None):
    box = [float(v) for v in spec["box"]]  # x0, y0, x1, y1 in photo pixels
    tip = spec["tip"]
    pos = spec.get("points") or [[(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]]
    neg = spec.get("neg", [])
    margin = float(spec.get("margin", 0.45))

    H, W = src_rgb.shape[:2]
    bw, bh = box[2] - box[0], box[3] - box[1]
    cx0 = int(max(0, box[0] - margin * bw))
    cy0 = int(max(0, box[1] - margin * bh))
    cx1 = int(min(W, box[2] + margin * bw))
    cy1 = int(min(H, box[3] + margin * bh))
    crop = src_rgb[cy0:cy1, cx0:cx1]
    s = min(ENC_W / crop.shape[1], ENC_H / crop.shape[0])
    up = cv2.resize(crop, (int(crop.shape[1] * s), int(crop.shape[0] * s)), interpolation=cv2.INTER_LANCZOS4)

    def tr(p):
        return [(p[0] - cx0) * s, (p[1] - cy0) * s]

    tbox = tr(box[:2]) + tr(box[2:])
    logits, iou = sam.segment(up, tbox, [tr(p) for p in pos], [tr(p) for p in neg])
    mask = logits > float(spec.get("threshold", 0.0))
    mask = largest_component_at(mask, [tr(p) for p in pos])
    mask = fill_holes(mask)
    nail_px = max(1.0, np.sqrt(mask.sum()))
    mask = smooth_mask(mask, max(1, int(round(nail_px * 0.012))))

    if debug_prefix is not None:
        dbg = up.copy()
        overlay = dbg.copy()
        overlay[mask] = (0.45 * overlay[mask] + 0.55 * np.array([0, 255, 0])).astype(np.uint8)
        cnts, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(overlay, cnts, -1, (255, 0, 255), 1)
        b = [int(v) for v in tbox]
        cv2.rectangle(overlay, (b[0], b[1]), (b[2], b[3]), (255, 255, 0), 1)
        for p in pos:
            q = [int(v) for v in tr(p)]
            cv2.circle(overlay, tuple(q), 5, (0, 255, 0), -1)
        for p in neg:
            q = [int(v) for v in tr(p)]
            cv2.circle(overlay, tuple(q), 5, (255, 0, 0), -1)
        q = [int(v) for v in tr(tip)]
        cv2.drawMarker(overlay, tuple(q), (255, 0, 0), cv2.MARKER_TRIANGLE_UP, 14, 2)
        Image.fromarray(np.concatenate([dbg, overlay], 1)).save(f"{debug_prefix}_seg.jpg", quality=88)

    angle = float(spec.get("angle", axis_angle(mask, tr(tip)))) + float(spec.get("angle_adjust", 0))
    rgb_r = rotate(up, angle, cv2.INTER_LANCZOS4)
    m_r = rotate(mask.astype(np.float32), angle, cv2.INTER_LINEAR) > 0.5

    ys, xs = np.nonzero(m_r)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb_c = rgb_r[y0:y1, x0:x1]
    m_c = m_r[y0:y1, x0:x1].astype(np.float32)

    # Resize to output height (minus padding), then erode + feather at output scale.
    pad = int(round(out_h * 0.02))
    inner_h = out_h - 2 * pad
    sc = inner_h / rgb_c.shape[0]
    nw = max(1, int(round(rgb_c.shape[1] * sc)))
    interp = cv2.INTER_AREA if sc < 1 else cv2.INTER_LANCZOS4
    rgb_o = cv2.resize(rgb_c, (nw, inner_h), interpolation=interp)
    m_o = cv2.resize(m_c, (nw, inner_h), interpolation=cv2.INTER_LINEAR)
    rgb_o = np.pad(rgb_o, ((pad, pad), (pad, pad), (0, 0)), mode="edge")
    m_o = np.pad(m_o, ((pad, pad), (pad, pad)))
    erode_px = float(spec.get("erode", 1.5))  # at output scale
    hard = (m_o > 0.5).astype(np.uint8)
    dist = cv2.distanceTransform(hard, cv2.DIST_L2, 5)
    # alpha ramps from 0 at the eroded edge over ~1.2px: a clean anti-aliased rim
    alpha = np.clip((dist - erode_px) / 1.2, 0, 1)
    alpha = cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), 0.6)
    alpha[hard == 0] = 0
    if sc > 1.2:  # upscaled: a touch of unsharp mask brings back crispness
        blur = cv2.GaussianBlur(rgb_o.astype(np.float32), (0, 0), 1.2)
        rgb_o = np.clip(rgb_o * 1.35 - blur * 0.35, 0, 255).astype(np.uint8)
    rgba = np.dstack([rgb_o, (alpha * 255).round().astype(np.uint8)])
    # trim fully transparent columns/rows but keep the padding
    a = rgba[..., 3] > 0
    ys, xs = np.nonzero(a)
    x0, x1 = max(0, xs.min() - pad), min(rgba.shape[1], xs.max() + 1 + pad)
    rgba = rgba[:, x0:x1]
    info = {"iou": round(iou, 3), "angle": round(angle, 1), "source_px": [int(rgb_c.shape[1] / s), int(rgb_c.shape[0] / s)]}
    return Image.fromarray(rgba, "RGBA"), info


def save_webp(img: Image.Image, path: Path, max_kb: int):
    for q in (90, 85, 80, 75, 70, 60):
        img.save(path, "WEBP", quality=q, alpha_quality=100, method=6)
        if path.stat().st_size <= max_kb * 1024:
            return q
    return q


def make_preview(nails: list[Image.Image], height: int, path: Path):
    gap, pad = int(height * 0.1), int(height * 0.12)
    scaled = []
    for n in nails:
        w = max(1, round(n.width * height / n.height))
        scaled.append(n.resize((w, height), Image.LANCZOS))
    W = sum(n.width for n in scaled) + gap * (len(scaled) - 1) + 2 * pad
    canvas = Image.new("RGB", (W, height + 2 * pad), CREAM)
    x = pad
    for n in scaled:
        canvas.paste(n, (x, pad), n)
        x += n.width + gap
    canvas.save(path, "PNG", optimize=True)
    if path.stat().st_size > 150 * 1024:
        canvas.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(path, "PNG", optimize=True)


# -------------------------------------------------------------------------- main


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("config", nargs="+", help="prompt JSON file(s), one set each")
    ap.add_argument("--repo", default=str(Path(__file__).resolve().parents[2]), help="repo root (default: this script's repo)")
    ap.add_argument("--out-root", default=None, help="default: <repo>/public/slot-nails")
    ap.add_argument("--debug-dir", default=None, help="write segmentation overlays here")
    ap.add_argument("--model", default="sam_vit_l_0b3195", help="sam_vit_b_01ec64 | sam_vit_l_0b3195 | sam_vit_h_4b8939")
    ap.add_argument("--height", type=int, default=480, help="output nail height in px")
    ap.add_argument("--preview-height", type=int, default=160)
    ap.add_argument("--max-kb", type=int, default=60)
    ap.add_argument("--only", default=None, help="comma list of fingers to (re)make; preview is rebuilt from files on disk")
    args = ap.parse_args()

    repo = Path(args.repo)
    out_root = Path(args.out_root) if args.out_root else repo / "public" / "slot-nails"
    dbg_dir = Path(args.debug_dir) if args.debug_dir else None
    if dbg_dir:
        dbg_dir.mkdir(parents=True, exist_ok=True)
    sam = Sam(args.model)
    only = set(args.only.split(",")) if args.only else set(FINGERS)

    for cfg_path in args.config:
        cfg = json.loads(Path(cfg_path).read_text(encoding="utf-8"))
        set_id = cfg["id"]
        out_dir = out_root / set_id
        out_dir.mkdir(parents=True, exist_ok=True)
        cache: dict[str, np.ndarray] = {}
        report = {}
        for finger in FINGERS:
            if finger not in only:
                continue
            spec = cfg["nails"][finger]
            src = spec.get("source", cfg["source"])
            src_path = Path(src) if os.path.isabs(src) else repo / src
            if str(src_path) not in cache:
                cache[str(src_path)] = load_rgb(src_path)
            prefix = dbg_dir / f"{set_id}_{finger}" if dbg_dir else None
            img, info = cut_nail(sam, cache[str(src_path)], spec, args.height, prefix)
            q = save_webp(img, out_dir / f"{finger}.webp", args.max_kb)
            info.update(size_kb=round((out_dir / f"{finger}.webp").stat().st_size / 1024, 1), quality=q, wh=list(img.size))
            report[finger] = info
            print(f"{set_id}/{finger}: {info}", flush=True)
        nails = [Image.open(out_dir / f"{f}.webp").convert("RGBA") for f in FINGERS]
        make_preview(nails, args.preview_height, out_dir / "preview.png")
        print(f"{set_id}/preview.png: {round((out_dir / 'preview.png').stat().st_size / 1024, 1)} KB", flush=True)


if __name__ == "__main__":
    sys.exit(main())
