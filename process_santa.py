import os
import numpy as np
from PIL import Image

src_path = r"C:\Users\dangm\.gemini\antigravity-ide\brain\ccfea9af-3cab-4671-b6b9-1ed9b4566a78\santa_sleigh_raw_1793354236415.jpg"
dst_path = r"d:\laragon\www\christmas\santa_sleigh.png"

img = Image.open(src_path).convert("RGB")
w, h = img.size
print(f"Original size: {w}x{h}")

# Sample the background color from the 4 corners
arr = np.array(img, dtype=np.float32)
corner_colors = [arr[5, 5], arr[5, w-6], arr[h-6, 5], arr[h-6, w-6]]
bg_color = np.median(corner_colors, axis=0)
print(f"Sampled background color (R,G,B): {bg_color}")

# Calculate color distance in RGB or HSV
# Since magenta has strong R and B, low G:
r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

# Magenta key distance:
# Dist to bg_color
diff = np.sqrt((r - bg_color[0])**2 + (g - bg_color[1])**2 + (b - bg_color[2])**2)
print(f"Min diff: {np.min(diff)}, Max diff: {np.max(diff)}")

# Let's inspect distribution of diff
# Clean thresholding with soft transition (feathering 1-2px)
# Background is very pure magenta, character has no pure magenta
threshold_low = 35.0
threshold_high = 65.0

alpha = np.clip((diff - threshold_low) / (threshold_high - threshold_low), 0.0, 1.0) * 255.0

# Despill: suppress magenta fringe (R & B bleeding into semi-transparent border pixels)
# For border pixels, if G is low and R, B are high, reduce magenta tint
semi = (alpha > 0) & (alpha < 250)
# Despill algorithm for magenta: clamp R and B towards G/luminance if needed
r_clean = r.copy()
g_clean = g.copy()
b_clean = b.copy()

# Simple despill for magenta: limit min(r, b) where magenta dominates
# But the Santa character has red clothes (high R, low G, low B)!
# Magenta has BOTH high R and high B, and very low G!
# Red clothes: high R, low G, low B. So (r - g) > 0 but (b - g) <= 0.
# Only border pixels of magenta have high B AND high R AND low G!
is_magenta_fringe = semi & (b > g * 1.2) & (r > g * 1.2)
# Neutralize the fringe's blue/magenta component towards yellow/gold or warm cream
b_clean[is_magenta_fringe] = np.minimum(b_clean[is_magenta_fringe], g_clean[is_magenta_fringe] * 1.0)

# Create RGBA
rgba = np.zeros((h, w, 4), dtype=np.uint8)
rgba[:, :, 0] = np.clip(r_clean, 0, 255).astype(np.uint8)
rgba[:, :, 1] = np.clip(g_clean, 0, 255).astype(np.uint8)
rgba[:, :, 2] = np.clip(b_clean, 0, 255).astype(np.uint8)
rgba[:, :, 3] = alpha.astype(np.uint8)

# Now let's crop bounding box of visible character to remove excessive empty margins
# but leave some comfortable padding
bbox = Image.fromarray(rgba).getbbox()
print(f"Bounding box: {bbox}")
# Add a small padding of 15px around bbox
pad = 16
left = max(0, bbox[0] - pad)
top = max(0, bbox[1] - pad)
right = min(w, bbox[2] + pad)
bottom = min(h, bbox[3] + pad)

cropped = Image.fromarray(rgba).crop((left, top, right, bottom))
print(f"Cropped size: {cropped.size}")

# Resize if needed: target width ~1536px, aspect ratio around 8:3 (~2.66)
crop_w, crop_h = cropped.size
aspect = crop_w / crop_h
print(f"Cropped aspect ratio: {aspect:.2f}")

# Target width ~1536
target_w = 1536
target_h = int(round(target_w / aspect))
final_img = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

# Save as PNG
final_img.save(dst_path, "PNG", optimize=True)
file_size_kb = os.path.getsize(dst_path) / 1024
print(f"Saved to {dst_path}. Size: {final_img.size}, File size: {file_size_kb:.1f} KB")

# Verification
check_img = Image.open(dst_path)
cw, ch = check_img.size
c_arr = np.array(check_img)
corners = [c_arr[0, 0, 3], c_arr[0, cw-1, 3], c_arr[ch-1, 0, 3], c_arr[ch-1, cw-1, 3]]
print(f"Mode: {check_img.mode}")
print(f"Corners Alpha (should be all 0): {corners}")
assert check_img.mode == "RGBA"
assert all(a == 0 for a in corners), "Corner alpha is not 0!"
print("VERIFICATION PASSED!")
