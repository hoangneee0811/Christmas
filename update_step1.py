import re

file_path = r"d:\laragon\www\christmas\caythongv2.html"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# 1. Update CSS
target_css = """        #preview-container.minimized #toggle-preview-btn {
            top: 0;
            right: 0;
            width: 100%;
            height: 100%;
            border: none;
            background: transparent;
        }
    </style>"""

replacement_css = """        #preview-container.minimized #toggle-preview-btn {
            top: 0;
            right: 0;
            width: 100%;
            height: 100%;
            border: none;
            background: transparent;
        }

        /* Bảng Debug Santa & FPS (Phần D) */
        #debug-panel {
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0, 10, 20, 0.85);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 215, 0, 0.4);
            border-radius: 12px;
            padding: 14px 18px;
            color: #fff3d6;
            font-family: monospace;
            font-size: 12px;
            line-height: 1.6;
            z-index: 1000;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
            display: none; /* Mặc định TẮT, bấm phím D để bật/tắt */
            min-width: 220px;
            pointer-events: none;
        }
        #debug-panel .debug-title {
            color: #ffd166;
            font-weight: bold;
            font-size: 13px;
            margin-bottom: 6px;
            border-bottom: 1px solid rgba(255, 215, 0, 0.25);
            padding-bottom: 4px;
            text-align: center;
        }
        #debug-panel .val {
            color: #00ff88;
            font-weight: bold;
        }
    </style>"""

assert target_css in content, "CSS target not found"
content = content.replace(target_css, replacement_css, 1)

# 2. Update HTML
target_html = """    <!-- Khung preview camera đối chiếu góc dưới bên phải -->
    <div id="preview-container">
        <button id="toggle-preview-btn" title="Bật/Tắt preview">👁️</button>
        <canvas id="preview-canvas" width="640" height="480"></canvas>
        <div id="preview-zoom">Zoom: 1.00</div>
    </div>"""

replacement_html = """    <!-- Khung preview camera đối chiếu góc dưới bên phải -->
    <div id="preview-container">
        <button id="toggle-preview-btn" title="Bật/Tắt preview">👁️</button>
        <canvas id="preview-canvas" width="640" height="480"></canvas>
        <div id="preview-zoom">Zoom: 1.00</div>
    </div>

    <!-- Bảng Debug thông số Santa (Phần D: Phím D để bật/tắt) -->
    <div id="debug-panel">
        <div class="debug-title">🛠️ SANTA DEBUG (Phím D)</div>
        <div>FPS: <span id="dbg-fps" class="val">60</span></div>
        <div>Trạng thái: <span id="dbg-state" class="val">waiting</span></div>
        <div>Hướng bay: <span id="dbg-dir" class="val">Trái ➔ Phải</span></div>
        <div>Tiến độ bay: <span id="dbg-prog" class="val">0%</span></div>
        <div>Quà hoạt động: <span id="dbg-gifts" class="val">0 / 15</span></div>
        <div>Hạt hoạt động: <span id="dbg-particles" class="val">0 / 300</span></div>
        <div>Nguồn texture: <span id="dbg-source" class="val">PNG (santa_sleigh.png)</span></div>
    </div>"""

assert target_html in content, "HTML target not found"
content = content.replace(target_html, replacement_html, 1)

with open(file_path, "w", encoding="utf-8") as f:
    f.write(content)

print("Updated CSS and HTML successfully!")
