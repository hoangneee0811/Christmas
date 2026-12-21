# Báo cáo kiểm tra — 21/12/2026

Đã xử lý 5 phần. Các kiểm tra tự động và Chrome dưới đây đạt; chưa triển khai Vercel thật và chưa kiểm tra bàn tay/camera vật lý. Không sửa, xóa hay di chuyển `test.py`, `thuattoan.py`.

## Commit

Các commit mới trước báo cáo này:

```text
b58b25e phan4-vercel
4f29f44 phan3-tach-file
0b858b4 phan2-don-dep
65a6598 phan1-hand-tracking
```

Báo cáo và điều chỉnh kiểm thử được chốt bằng commit `phan5-kiem-tra`; chạy `git log -5 --oneline` để xem cả mã commit đó. Khi bắt đầu đã có `965d297 phan2-don-dep`, `c2908f0 phan1-hand-tracking` và bản tách chưa commit. Hai commit bổ sung Phần 1/2 hoàn thiện những mục còn thiếu, không viết lại lịch sử Git. Mỗi phần đều được kiểm tra trước khi commit.

## Công việc từng phần

1. Giữ import động, bộ điều tiết trung vị bỏ 3 mẫu đầu, tối đa 400 ms. Thêm một biến thể classic đã xác minh từ gói 0.10.14 sau lỗi module/importScripts; cả hai worker thất bại trên máy thử thì chuyển GPU và ghi đủ lý do. Sửa tuổi mẫu bảng P để cập nhật cả khi không thấy tay, không đổi EMA/deadzone/ân hạn.
2. Gom nội dung thiệp và cấu hình vào đầu mã; bỏ shader cũ, nhánh thử nghiệm không dùng, log debug và biến chết. Chỉ chèn bảng debug vào DOM khi được bật. 24 ảnh đã nén đúng yêu cầu từ trước, không nén lại. Các bản cũ và ảnh gốc nằm trong `_trash/`.
3. Tách thành HTML/CSS/JS cổ điển, chỉ di chuyển mã. `check_refactor.py` xác nhận JS/CSS giống nguyên văn bản Phần 2 được sao lưu. Thêm kiểm tra đường dẫn, cú pháp, trùng khai báo, HTTP và trình duyệt.
4. Entry `index.html`, metadata, favicon SVG, ảnh OG 1200×630 không chữ, cấu hình Vercel không build/không CSP, ignore và README tiếng Việt.
5. Kiểm tra tổng, ghi kết quả và giới hạn bên dưới.

## Kết quả script

```text
PASS: 41 đường dẫn local tồn tại, đúng chữ hoa/thường; assets không thừa.
PASS: 312 khai báo mức cao nhất, không trùng; worker có phạm vi riêng.
PASS: node --check cho 11 file JS; biên dịch chung các script cổ điển.
PASS: HTTP 200 cho index.html và 40 tài nguyên local, gồm worker và ảnh động.
PASS: toàn bộ JS và CSS giống nguyên văn bản Phần 2; chỉ tách file.
PASS: 3 mẫu khởi động, trung vị 8 mẫu, duty 30%, interval <= 400 ms, dừng camera chậm.
PASS: kiểm tra đường dẫn từ chối assets/CHAR_gau.png và assets/missing.png.
PASS: git diff --check; không có thay đổi đối với hai bài tập Python so với lúc bắt đầu.
```

Lệnh tái chạy:

```powershell
python -m http.server 8080
# Trong terminal khác:
python scripts/check_project.py --http http://localhost:8080
python scripts/check_refactor.py
node scripts/check_tracking.cjs
```

`check_refactor.py` cần bản sao cục bộ trong `_trash/`; bản sao không được đẩy Git. Bộ kiểm tra JS dùng Acorn tích hợp của Node 23 qua `--expose-internals`, không cài thêm thư viện. Nếu Node không cung cấp bộ phân tích này, script báo lỗi và không bỏ qua kiểm tra.

## Chrome và nhận diện tay

Chrome headless trên Windows, GPU thực Intel UHD Graphics 630. Dùng camera/video giả lập của Chrome; số đo không đại diện cho cử chỉ bàn tay thật hay mọi kích thước màn hình.

| Tình huống | Chế độ chọn được | FPS mẫu | Infer mẫu | Kết quả |
| --- | --- | ---: | ---: | --- |
| Không tham số | HandLandmarker GPU, luồng chính | 47 | 36,8 ms | Đạt |
| Cố tình làm constructor Worker lỗi | HandLandmarker GPU | 52 | 38,8 ms | Đạt |
| `?hl=gpu&rate=30` | HandLandmarker GPU | 53 | 42,0 ms | Đạt, interval khoảng 135 ms |
| Chặn tải tasks-vision trên luồng chính | legacy | 19 | 48,4 ms | Đạt, tự chọn quality low |
| `?hands=off` | off | 60 | Không nhận diện | Đạt |
| Hostname chạy thật, `?hands=off` | off, debug tắt | 56 | Không nhận diện | Đạt |
| Hostname chạy thật, `?hands=off&debug=1` | off, debug bật | 60 | Không nhận diện | Đạt |

Dòng dự phòng mặc định thực tế:

```text
Fallback: worker module: Failed to execute 'importScripts' on 'WorkerGlobalScope': Module scripts don't support importScripts().
-> worker: Uncaught NetworkError: Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.cjs' failed to load.
```

Đã đọc [package.json 0.10.14](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/package.json), [vision_bundle.cjs](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.cjs) và bộ nạp WASM: bản CommonJS xuất `HandLandmarker`/`FilesetResolver` qua `exports`. Chỉ thử một biến thể classic, không thay phiên bản, không thêm thư viện khác. Không kết luận nguyên nhân sâu hơn của NetworkError khi chưa có bằng chứng.

Trong các lượt đạt, không có ngoại lệ JavaScript không được xử lý. Cảnh báo worker thất bại là dự kiến và vẫn được giữ để chẩn đoán. Lượt ép legacy có lỗi mạng cố tình tạo ra, không phải lỗi tải tài nguyên local.

Đã kiểm tra cây xoay, tuyết và ngôi sao cập nhật theo frame; bong bóng xuất hiện; bấm quà qua hit-test mở đúng thiệp; đóng thiệp; phản ứng nhân vật; đóng băng zoom lúc mở thiệp; phím H/D/S khi debug bật; H/D/P/S không bật bảng trên hostname chạy thật; bật/tắt camera giả lập khiến mọi track kết thúc và có thể khởi động lại. Santa, ảnh quà và 87 đối tượng trang trí được tải.

Lượt kiểm thử legacy đầu tiên bấm trượt do tọa độ được lấy ở lệnh CDP trước rồi cây tiếp tục xoay. Đã sửa **script kiểm thử** để tính tọa độ và gửi PointerEvent trong cùng lượt JS, vẫn đi qua listener/hit-test thật. Không sửa logic chọn quà của ứng dụng. Các lượt trước đã kiểm tra thao tác chuột CDP trực tiếp.

Ảnh chụp và log JSON nằm trong `_trash/checks/`, không triển khai và không commit.

## Dung lượng triển khai

Theo `.vercelignore`: **44 file, 2.337.795 byte (2,23 MiB)**. Đây là dung lượng local, chưa gồm thư viện/model/ảnh lấy từ CDN. Ảnh `og-image.jpg` là **1200×630, 101.625 byte**.

| File | Byte |
| --- | ---: |
| santa_sleigh.png | 924.555 |
| gifts.png | 435.254 |
| og-image.jpg | 101.625 |
| js/gifts.js | 64.281 |
| assets/char_cun.png | 38.232 |
| assets/char_cao.png | 37.140 |
| js/santa.js | 35.573 |
| assets/gift_open_1.png | 33.893 |
| assets/char_meo.png | 33.335 |
| assets/char_tuanloc.png | 31.764 |

## Cây thư mục cuối cùng

```text
christmas/
├── index.html
├── favicon.svg
├── og-image.jpg
├── santa_sleigh.png
├── gifts.png
├── vercel.json
├── .vercelignore
├── .gitignore
├── README.md
├── test.py                         (giữ nguyên, không triển khai)
├── thuattoan.py                    (giữ nguyên, không triển khai)
├── assets/
│   ├── char_canhcut.png
│   ├── char_cao.png
│   ├── char_cu.png
│   ├── char_cun.png
│   ├── char_gau.png
│   ├── char_meo.png
│   ├── char_tho.png
│   ├── char_tuanloc.png
│   ├── gift_closed_1.png … gift_closed_8.png
│   └── gift_open_1.png … gift_open_8.png
├── css/
│   └── style.css
├── js/
│   ├── config.js
│   ├── scene.js
│   ├── snow.js
│   ├── santa.js
│   ├── gifts.js
│   ├── ui.js
│   ├── hand-tracker.js
│   ├── hand-worker.js
│   ├── hand-worker-classic.js
│   ├── hand-control.js
│   └── main.js
├── scripts/                       (không triển khai)
│   ├── check_project.py
│   ├── inspect_js.cjs
│   ├── check_refactor.py
│   ├── check_tracking.cjs
│   ├── browser_check.mjs
│   ├── create_og.py
│   └── REPORT.md
└── _trash/                        (bỏ khỏi Git và triển khai)
    ├── pre-refactor/index-single-file.html
    ├── pre-refactor/caythongv2-part2.html
    ├── session-start/             (bản đầu phiên, kể cả file chưa commit)
    ├── assets_original/          (24 ảnh gốc)
    ├── checks/                   (log và ảnh kiểm tra)
    └── các script/ảnh cũ và file tạm phục vụ kiểm tra
```

## Chưa chắc hoặc chưa kiểm tra được

- Worker GPU chưa hoạt động trên máy thử: module lỗi importScripts; classic lỗi nạp bundle. Đường GPU luồng chính và legacy đã kiểm tra thành công.
- Chưa kiểm tra camera vật lý, đèn phần cứng và cử chỉ bàn tay thật. Chỉ xác nhận các MediaStreamTrack giả lập chuyển `ended` và video tháo stream khi tắt.
- Chưa thử Safari/iPad, điện thoại thật, trình duyệt trong ứng dụng, quyền camera bị từ chối hoặc tải chậm trên mạng di động.
- Chưa deploy Vercel, chưa xác nhận header/cache trên máy chủ thật hoặc ảnh preview khi chia sẻ lên mạng xã hội.
- Số FPS/infer thay đổi theo tải máy, khung hình và thời điểm; không xem mẫu đo là cam kết hiệu năng.
- CDN ngoài vẫn là phụ thuộc cần mạng. Các thư viện legacy giữ nguyên URL theo yêu cầu; chỉ tasks-vision được ghim 0.10.14.

## Những điểm khác bản mô tả

- Giữ `ui.js` trước `hand-tracker.js`/`hand-control.js`, vì ui khai báo trạng thái và DOM preview dùng ngay lúc nạp. Đây là thứ tự đã kiểm tra; mọi khởi động camera vẫn ở `main.js`.
- Giữ `fitFrame` trong `gifts.js` cùng dữ liệu khung quà, resize trong `main.js`, theo quyền gộp ranh giới ít rủi ro.
- Giữ `santa_sleigh.png` và `gifts.png` tại gốc vì mã đang tham chiếu, không chuyển tài nguyên còn sử dụng vào `_trash/`.
- Thêm `js/hand-worker-classic.js` để thực hiện đúng một lần thử classic đã xác minh. Mặc định trên máy thử vẫn là GPU luồng chính sau dự phòng, không báo worker thành công.
- `.vercelignore` thêm `node_modules`, `__pycache__`, `.DS_Store`, `*.log` ngoài danh sách yêu cầu để không đưa file tạm lên site.
- Dùng Chrome headless qua DevTools Protocol vì phiên này không có công cụ trình duyệt tích hợp. Không cài Playwright/Puppeteer hay thư viện mới.
