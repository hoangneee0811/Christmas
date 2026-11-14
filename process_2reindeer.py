import os
import numpy as np
from PIL import Image

src_path = r"C:\Users\dangm\.gemini\antigravity-ide\brain\ccfea9af-3cab-4671-b6b9-1ed9b4566a78\santa_sleigh_2reindeer_1793372415223.jpg"
dst_path = r"d:\laragon\www\christmas\santa_sleigh.png"

img = Image.open(src_path).convert("RGB")
w, h = img.size
print(f"Original size: {w}x{h}")

arr = np.array(img, dtype=np.float32)
corner_colors = [arr[5, 5], arr[5, w-6], arr[h-6, 5], arr[h-6, w-6]]
bg_color = np.median(corner_colors, axis=0)
print(f"Sampled background color (R,G,B): {bg_color}")

r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
diff = np.sqrt((r - bg_color[0])**2 + (g - bg_color[1])**2 + (b - bg_color[2])**2)

threshold_low = 35.0
threshold_high = 65.0
alpha = np.clip((diff - threshold_low) / (threshold_high - threshold_low), 0.0, 1.0) * 255.0

semi = (alpha > 0) & (alpha < 250)
r_clean = r.copy()
g_clean = g.copy()
b_clean = b.copy()

is_magenta_fringe = semi & (b > g * 1.2) & (r > g * 1.2)
b_clean[is_magenta_fringe] = np.minimum(b_clean[is_magenta_fringe], g_clean[is_magenta_fringe] * 1.0)

rgba = np.zeros((h, w, 4), dtype=np.uint8)
rgba[:, :, 0] = np.clip(r_clean, 0, 255).astype(np.uint8)
rgba[:, :, 1] = np.clip(g_clean, 0, 255).astype(np.uint8)
rgba[:, :, 2] = np.clip(b_clean, 0, 255).astype(np.uint8)
rgba[:, :, 3] = alpha.astype(np.uint8)

bbox = Image.fromarray(rgba).getbbox()
print(f"Bounding box: {bbox}")
pad = 16
left = max(0, bbox[0] - pad)
top = max(0, bbox[1] - pad)
right = min(w, bbox[2] + pad)
bottom = min(h, bbox[3] + pad)

cropped = Image.fromarray(rgba).crop((left, top, right, bottom))
print(f"Cropped size: {cropped.size}")

crop_w, crop_h = cropped.size
aspect = crop_w / crop_h
print(f"Cropped aspect ratio: {aspect:.2f}")

# Target width ~1400 - 1500px
target_w = 1440
target_h = int(round(target_w / aspect))
final_img = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

final_img.save(dst_path, "PNG", optimize=True)
file_size_kb = os.path.getsize(dst_path) / 1024
print(f"Saved to {dst_path}. Size: {final_img.size}, File size: {file_size_kb:.1f} KB")

# Verification
check_img = Image.open(dst_path)
cw, ch = check_img.size
c_arr = np.array(check_img)
corners = [c_arr[0, 0, 3], c_arr[0, cw-1, 3], c_arr[ch-1, 0, 3], c_arr[ch-1, cw-1, 3]]
print(f"Mode: {check_img.mode}")
print(f"Corners Alpha: {corners}")
assert check_img.mode == "RGBA"
assert all(a == 0 for a in corners), "Corner alpha is not 0!"
print("2-REINDEER SANTA VERIFICATION PASSED!")

# Calculate offsets
alpha_mat = c_arr[:, :, 3]
x_indices = np.where(alpha_mat > 20)[1]
min_x, max_x = np.min(x_indices), np.max(x_indices)
print(f"X bounds: {min_x} to {max_x} (center={cw/2})")
print(f"Tail offset from center: {(cw/2 - min_x)/cw:.3f}")
# Find gift sack center in left half
col_density = np.sum(alpha_mat[:, :int(cw*0.4)] > 50, axis=0)
gift_sack_x = np.argmax(col_density)
print(f"Gift sack peak at x={gift_sack_x}, offset: {(cw/2 - gift_sack_x)/cw:.3f}")
