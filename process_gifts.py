import os
import numpy as np
from PIL import Image

src_path = r"C:\Users\dangm\.gemini\antigravity-ide\brain\ccfea9af-3cab-4671-b6b9-1ed9b4566a78\christmas_gifts_raw_1793373489524.jpg"
dst_path = r"d:\laragon\www\christmas\gifts.png"

img = Image.open(src_path).convert("RGB")
w, h = img.size
print(f"Original size: {w}x{h}")

arr = np.array(img, dtype=np.float32)
r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

# Measure background color from the large clean background margins
# E.g. top 100 rows
bg_r = np.median(r[:100, :])
bg_g = np.median(g[:100, :])
bg_b = np.median(b[:100, :])
print(f"Sampled background (R,G,B): [{bg_r:.1f}, {bg_g:.1f}, {bg_b:.1f}]")

diff = np.sqrt((r - bg_r)**2 + (g - bg_g)**2 + (b - bg_b)**2)

# Background color difference in JPEG compression goes up to ~42 in corners
# Threshold 48 to 70 provides clean extraction without clipping boxes (min box diff is > 100)
threshold_low = 46.0
threshold_high = 68.0

alpha = np.clip((diff - threshold_low) / (threshold_high - threshold_low), 0.0, 1.0) * 255.0

# Despill green: on semi-transparent transition pixels, reduce green spill towards warm golden tone
semi = (alpha > 0) & (alpha < 250)
r_clean = r.copy()
g_clean = g.copy()
b_clean = b.copy()

is_green_fringe = semi & (g > (r + b) * 0.5)
g_clean[is_green_fringe] = (r_clean[is_green_fringe] + b_clean[is_green_fringe]) * 0.5

rgba = np.zeros((h, w, 4), dtype=np.uint8)
rgba[:, :, 0] = np.clip(r_clean, 0, 255).astype(np.uint8)
rgba[:, :, 1] = np.clip(g_clean, 0, 255).astype(np.uint8)
rgba[:, :, 2] = np.clip(b_clean, 0, 255).astype(np.uint8)
rgba[:, :, 3] = alpha.astype(np.uint8)

# Find bounding box
bbox = Image.fromarray(rgba).getbbox()
print(f"Bounding box: {bbox}")
pad = 16
left = max(0, bbox[0] - pad)
top = max(0, bbox[1] - pad)
right = min(w, bbox[2] + pad)
bottom = min(h, bbox[3] + pad)

cropped = Image.fromarray(rgba).crop((left, top, right, bottom))
print(f"Cropped size: {cropped.size}")

# Save as PNG
cropped.save(dst_path, "PNG", optimize=True)
file_size_kb = os.path.getsize(dst_path) / 1024
print(f"Saved to {dst_path}. Size: {cropped.size}, File size: {file_size_kb:.1f} KB")

# Verification
check_img = Image.open(dst_path)
cw, ch = check_img.size
c_arr = np.array(check_img)
corners = [c_arr[0, 0, 3], c_arr[0, cw-1, 3], c_arr[ch-1, 0, 3], c_arr[ch-1, cw-1, 3]]
print(f"Mode: {check_img.mode}")
print(f"Corners Alpha: {corners}")
assert check_img.mode == "RGBA"
assert all(a == 0 for a in corners), "Corner alpha is not 0!"
print("GIFTS PNG VERIFICATION PASSED!")
