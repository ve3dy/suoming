"""Find where the official Spine scene (its first-frame render, which spans exactly the skeleton bounds)
sits inside the full splash wallpaper, as fractions of the wallpaper, so the live animation can be laid
exactly over the static backdrop.  .venv/bin/python tools/register_spine.py"""
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
wall = cv2.imread(str(ROOT / "research/art/user/official-suoming-splash-wide.jpg"))
wall = cv2.resize(wall, (2560, 1440), interpolation=cv2.INTER_AREA)
rend = cv2.imread(str(ROOT / "research/art/official-site/suoming-splash-full-render.png"), cv2.IMREAD_UNCHANGED)
alpha = rend[:, :, 3]
rgb = rend[:, :, :3]

orb = cv2.ORB_create(8000)
k1, d1 = orb.detectAndCompute(cv2.cvtColor(rgb, cv2.COLOR_BGR2GRAY), (alpha > 250).astype(np.uint8) * 255)
k2, d2 = orb.detectAndCompute(cv2.cvtColor(wall, cv2.COLOR_BGR2GRAY), None)
matches = sorted(cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True).match(d1, d2), key=lambda m: m.distance)[:1500]
src = np.float32([k1[m.queryIdx].pt for m in matches])
dst = np.float32([k2[m.trainIdx].pt for m in matches])
M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=3)
scale = float(np.hypot(M[0, 0], M[1, 0]))
rot = float(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
h, w = rend.shape[:2]
x0, y0 = M[0, 2], M[1, 2]
print(f"inliers {int(inl.sum())}/{len(matches)} scale {scale:.4f} rot {rot:.3f}deg")
print(f"rect in 2560x1440: x {x0:.1f} y {y0:.1f} w {w*scale:.1f} h {h*scale:.1f}")
print(f"fractions: left {x0/2560:.5f} top {y0/1440:.5f} width {w*scale/2560:.5f} height {h*scale/1440:.5f}")

# visual check: composite render over wallpaper
warped = cv2.warpAffine(rend, M, (2560, 1440), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
a = warped[:, :, 3:4].astype(np.float32) / 255
comp = (wall * (1 - a) + warped[:, :, :3] * a).astype(np.uint8)
diff = cv2.absdiff(comp, wall)
cv2.imwrite("/tmp/reg-comp.jpg", cv2.resize(comp, (1280, 720)))
cv2.imwrite("/tmp/reg-diff.jpg", cv2.resize(diff * 4, (1280, 720)))
