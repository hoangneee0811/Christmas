# Grand Galaxy Tree

Trang Noel tĩnh dùng Three.js và MediaPipe, không cần npm, bundler hay bước build.

## Chạy trên máy

Dùng Live Server, hoặc chạy `python -m http.server 8080` tại thư mục dự án rồi mở [http://localhost:8080](http://localhost:8080). Cần mạng để tải thư viện, mô hình và ảnh trang trí từ CDN.

## Sửa thiệp

Mở `js/config.js`: sửa `TEN_NGUOI_NHAN`, `TEN_NGUOI_GUI` và `loiMoi`, `tieuDe`, `loiChuc` trong mảng `GIFTS`. Giữ `id`, `hop`, `vitri`, `nhanVat` nếu không thay bộ ảnh. Các cấu hình nằm ngay sau nội dung thiệp.

## Tham số URL

| Tham số | Chức năng |
| --- | --- |
| `?debug=1` | Bật H/D/P/S trên bản chạy thật; localhost tự bật |
| `?q=high\|medium\|low` | Chọn 120.000 / 90.000 / 60.000 hạt |
| `?hl=worker\|gpu\|cpu\|legacy` | Chọn cách nhận diện tay |
| `?rate=N` | Tần số mục tiêu, kẹp 4–30 Hz; luồng chính còn chịu giới hạn tải |
| `?hands=off` | Tắt camera, dùng chuột/chạm mở quà |
| `?pr=N` | Mật độ điểm ảnh, kẹp 0,5–2 |

Ghép nhiều tham số bằng `&`, ví dụ `?debug=1&hl=gpu&rate=24`.

Mặc định thử worker module, thử một worker classic nếu lỗi module/importScripts, rồi GPU luồng chính, cuối cùng legacy. Bảng P hiện chế độ, độ trễ và lý do dự phòng. Bundle/model dùng bản tasks-vision 0.10.14. Trên Chrome/Intel UHD 630 đã thử, hai worker đều thất bại và GPU luồng chính hoạt động. Đây là dự phòng có chủ đích; xem chi tiết trong `scripts/REPORT.md` sau kiểm tra tổng.

## Đưa lên Vercel

Đẩy repo lên GitHub. Trong Vercel chọn **Add New → Project**, import repo, chọn **Framework Preset: Other**, để trống **Build Command** và **Output Directory**, rồi bấm **Deploy**.

Camera cần HTTPS (Vercel có sẵn) hoặc localhost. Mở bằng Chrome/Safari, tránh trình duyệt trong Zalo/Messenger/Facebook và cho phép quyền camera.

## Kiểm tra khi sửa mã

Chạy `python scripts/check_project.py --http http://localhost:8080` khi server đang chạy. Script kiểm tra đường dẫn phân biệt hoa/thường, cả ảnh trong template JS, trùng khai báo, cú pháp, HTTP 200 và dung lượng theo `.vercelignore`. Cần Node để kiểm tra JS; dùng Acorn tích hợp của Node qua `--expose-internals`, không cài gói ngoài (đã thử Node 23).

`node scripts/check_tracking.cjs` kiểm tra bộ điều tiết bằng camera/đồng hồ giả. `python scripts/check_refactor.py` đối chiếu với bản sao cục bộ `_trash/pre-refactor/index-single-file.html` (bản sao không nằm trên Git).

Script cổ điển nạp theo thứ tự config → scene → snow → santa → gifts → ui → hand-tracker → hand-control → main. Giữ ui trước hand-control vì chứa trạng thái và phần tử preview dùng lúc nạp; `main.js` khởi động nhận diện sau cùng. `fitFrame` vẫn nằm cùng hệ thống quà để giữ ranh giới ít rủi ro.

`_trash/` giữ các bản cũ và ảnh gốc; không triển khai. `test.py`, `thuattoan.py` là bài tập cá nhân, được giữ nguyên và loại khỏi triển khai.
