"""Upscale the official Spine atlas 4x without bleeding between packed parts.

Each region is cut out on its own, its transparent pixels are filled with the nearest opaque colour
(so the model never sees black or a neighbour's paint at an edge), padded by edge replication, run
through an ncnn-vulkan anime upscaler, and pasted back at 4x the packed position. Alpha is resized
separately with Lanczos so edges stay clean. The layout is exactly 4x, so the atlas text only changes
its page name.

The shipped atlas uses Real-ESRGAN x4plus-anime: it is the crispest, but it invents detail on small
parts and turned her pupils into keyhole shapes, so her face is then repainted from the sharp splash
(see paint_face). Real-CUGAN (conservative) also works here but reads softer overall.

  node tools/face_map.mjs > .work/face-map.json
  .venv/bin/python tools/upscale_atlas.py /path/to/realesrgan-ncnn-vulkan   (or realcugan-ncnn-vulkan)
Writes public/assets/spine/suoming-hd.webp (8192) and suoming.webp (4096).
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "research/art/official-site"
OUT = ROOT / "public/assets/spine"
S, PAD = 4, 12


def regions(atlas_text):
    out, cur = [], None
    for line in atlas_text.splitlines()[1:]:
        if not line.strip():
            continue
        if ":" not in line:
            cur = {"name": line.strip(), "rotate": 0}
            out.append(cur)
        elif cur is not None and not line.startswith(("size", "filter", "format", "repeat", "pma", "scale")):
            k, v = line.strip().split(":", 1)
            cur[k] = v
    rects = []
    for r in out:
        x, y, w, h = map(int, r["bounds"].split(","))
        rot = r["rotate"] in ("90", "true", "270")
        rects.append((r["name"], x, y, h if rot else w, w if rot else h))
    return rects


def fill_transparent(rgba):
    rgb, a = rgba[:, :, :3].copy(), rgba[:, :, 3]
    hole = (a < 8).astype(np.uint8)
    if hole.all() or not hole.any():
        return rgb
    _, labels = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(hole == 0)
    lut = np.zeros((labels.max() + 1, 3), np.uint8)
    lut[labels[ys, xs]] = rgb[ys, xs]
    return lut[labels]


def main(esrgan):
    atlas = cv2.imread(str(SRC / "spine-c_suoming_01.png"), cv2.IMREAD_UNCHANGED)
    rects = regions((SRC / "spine-c_suoming_01.atlas").read_text())
    with tempfile.TemporaryDirectory() as tmp:
        src_dir, up_dir = Path(tmp, "in"), Path(tmp, "out")
        src_dir.mkdir(); up_dir.mkdir()
        for i, (_, x, y, w, h) in enumerate(rects):
            part = atlas[y:y + h, x:x + w]
            rgb = cv2.copyMakeBorder(fill_transparent(part), PAD, PAD, PAD, PAD, cv2.BORDER_REPLICATE)
            cv2.imwrite(str(src_dir / f"{i:04d}.png"), rgb)
        model = (["-n", "-1", "-m", "models-se"] if "realcugan" in Path(esrgan).name else ["-n", "realesrgan-x4plus-anime"])
        subprocess.run([esrgan, "-i", str(src_dir), "-o", str(up_dir), *model, "-s", str(S), "-f", "png"],
                       check=True, cwd=Path(esrgan).parent, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        big = np.zeros((atlas.shape[0] * S, atlas.shape[1] * S, 4), np.uint8)
        for i, (_, x, y, w, h) in enumerate(rects):
            up = cv2.imread(str(up_dir / f"{i:04d}.png"), cv2.IMREAD_COLOR)[PAD * S:(PAD + h) * S, PAD * S:(PAD + w) * S]
            alpha = cv2.resize(atlas[y:y + h, x:x + w, 3], (w * S, h * S), interpolation=cv2.INTER_LANCZOS4)
            big[y * S:(y + h) * S, x * S:(x + w) * S] = np.dstack([up, alpha])
    print(f"{len(rects)} regions")
    paint_face(big)
    for name, size in (("suoming-hd.webp", 8192), ("suoming.webp", 4096)):
        img = big if size == big.shape[0] else cv2.resize(big, (size, size), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / name), img, [cv2.IMWRITE_WEBP_QUALITY, 90])
        print(name, (OUT / name).stat().st_size)


def paint_face(big):
    """Repaint her face parts from the full-resolution splash (map from tools/face_map.mjs).
    Upscalers cannot recover eyes from 28%-scale parts; the painting already has them. Each
    attachment triangle is warped from the splash into its atlas UVs; the part's own alpha is kept,
    so stacked layers recombine into the painting's face in the first frame and still deform with
    the rig (blink frames that swap attachments keep the upscaled parts)."""
    face_map = ROOT / ".work/face-map.json"
    if not face_map.exists():
        print("no .work/face-map.json: run node tools/face_map.mjs > .work/face-map.json")
        return
    splash = cv2.imread(str(ROOT / "research/art/user/official-suoming-splash-wide.jpg"))
    k = 0.25  # 2560 frame: ~1.8 px per skeleton unit against the atlas's 1.12, so a light downsample
    splash = cv2.resize(splash, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    n = big.shape[0]
    rgb = big[:, :, :3]
    for att in json.loads(face_map.read_text()):
        uv = np.float32(att["uvs"]).reshape(-1, 2) * n
        sp = np.float32(att["splash"]) * k
        t = att["tris"]
        for i in range(0, len(t), 3):
            src, dst = sp[t[i:i + 3]], uv[t[i:i + 3]]
            x0, y0 = np.floor(dst.min(0)).astype(int) - 1
            x1, y1 = np.ceil(dst.max(0)).astype(int) + 2
            if x1 - x0 < 2 or y1 - y0 < 2:
                continue
            m = cv2.getAffineTransform(src, np.float32(dst - [x0, y0]))
            patch = cv2.warpAffine(splash, m, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            mask = np.zeros((y1 - y0, x1 - x0), np.uint8)
            cv2.fillConvexPoly(mask, np.round((dst - [x0, y0]) * 16).astype(np.int32), 255, cv2.LINE_AA, 4)
            mask = cv2.dilate(mask, np.ones((3, 3), np.uint8))[:, :, None] / 255.0
            region = rgb[y0:y1, x0:x1]
            region[:] = (patch * mask + region * (1 - mask)).astype(np.uint8)
    print(f"face repainted from the splash: {len(json.loads(face_map.read_text()))} attachments")


if __name__ == "__main__":
    main(sys.argv[1])
