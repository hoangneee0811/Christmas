// =========================================================================
// NỘI DUNG TÙY CHỈNH (chỉ cần sửa phần này để cá nhân hóa thiệp chúc)
// 1. Sửa TEN_NGUOI_NHAN (tên người nhận) và TEN_NGUOI_GUI (để '' nếu không ký tên).
// 2. Sửa loiMoi, tieuDe, loiChuc trong từng mục của mảng GIFTS bên dưới.
// 3. Không đổi id, hop, vitri, nhanVat nếu bạn không thay ảnh trong assets/.
// Tên người nhận được dùng trong các lời chúc bên dưới.
const TEN_NGUOI_NHAN = 'bạn';
// Để trống nếu không muốn ký tên người gửi.
const TEN_NGUOI_GUI = '';

const GIFTS = [
    // 1. Gấu
    {
        id: 1, vitri: 'goc', hop: 1, nhanVat: 'gau', tenNhanVat: 'Gấu', mauThiep: '#c1403d',
        loiMoi: 'Mở tôi nhé! 🧸',
        tieuDe: 'Một cái ôm thật chặt',
        loiChuc: `Mùa đông có lạnh đến đâu, mong ${TEN_NGUOI_NHAN} vẫn luôn thấy ấm áp. Gấu gửi một cái ôm to thật to nhé!`
    },
    // 2. Thỏ
    {
        id: 2, vitri: 'goc', hop: 2, nhanVat: 'tho', tenNhanVat: 'Thỏ', mauThiep: '#e07aa0',
        loiMoi: 'Ơ kìa, mở mình đi! 🐰',
        tieuDe: 'Điều may mắn nho nhỏ',
        loiChuc: `Chúc ${TEN_NGUOI_NHAN} mỗi ngày đều gặp một điều may nhỏ, đủ để mỉm cười thật tươi.`
    },
    // 3. Mèo
    {
        id: 3, vitri: 'goc', hop: 3, nhanVat: 'meo', tenNhanVat: 'Mèo', mauThiep: '#6f8fb8',
        loiMoi: 'Meo~ mở tôi đi nào 🐾',
        tieuDe: 'Một chút bình yên',
        loiChuc: `Mong ${TEN_NGUOI_NHAN} có những buổi chiều thật chậm, chỉ cần một tách trà ấm và tiếng mưa ngoài cửa sổ.`
    },
    // 4. Cáo
    {
        id: 4, vitri: 'goc', hop: 4, nhanVat: 'cao', tenNhanVat: 'Cáo', mauThiep: '#e8833a',
        loiMoi: 'Dám mở không nè? 🦊',
        tieuDe: 'Kỷ niệm tinh nghịch',
        loiChuc: `Cáo vẫn nhớ lần chúng ta cười đến chảy nước mắt. Mong năm nay có thêm thật nhiều lần như thế.`
    },
    // 5. Cú
    {
        id: 5, vitri: 'goc', hop: 5, nhanVat: 'cu', tenNhanVat: 'Cú', mauThiep: '#5b8fd0',
        loiMoi: 'Có điều bất ngờ đấy 🦉',
        tieuDe: 'Lời cảm ơn',
        loiChuc: `Cảm ơn ${TEN_NGUOI_NHAN} vì đã luôn kiên nhẫn lắng nghe và giúp đỡ. Điều đó có ý nghĩa hơn ${TEN_NGUOI_NHAN} nghĩ.`
    },
    // 6. Cún
    {
        id: 6, vitri: 'treo', hop: 6, nhanVat: 'cun', tenNhanVat: 'Cún', mauThiep: '#d9a441',
        loiMoi: 'Gâu! Mở tôi đi 🐶',
        tieuDe: 'Luôn ở bên cạnh',
        loiChuc: `Dù chuyện gì xảy ra, cún vẫn ở đây, vẫy đuôi chờ ${TEN_NGUOI_NHAN}.`
    },
    // 7. Tuần lộc
    {
        id: 7, vitri: 'treo', hop: 7, nhanVat: 'tuanloc', tenNhanVat: 'Tuần lộc', mauThiep: '#3f8f5a',
        loiMoi: 'Ho ho! Mở nhanh nào 🦌',
        tieuDe: 'Chạy theo ước mơ',
        loiChuc: `Chúc ${TEN_NGUOI_NHAN} đủ can đảm và sức bền cho hành trình năm tới. Tuần lộc sẽ dẫn đường!`
    },
    // 8. Cánh cụt
    {
        id: 8, vitri: 'treo', hop: 8, nhanVat: 'canhcut', tenNhanVat: 'Cánh cụt', mauThiep: '#4a6fa5',
        loiMoi: 'Mở mình ra nhé ❄️',
        tieuDe: 'Một lời hứa nhỏ',
        loiChuc: `Năm sau mình sẽ cùng nhau làm thật nhiều điều vui. Giáng sinh an lành!`
    }
];


// =========================================================================
// CẤU HÌNH: tham số URL và nhận diện tay
// =========================================================================
const _urlParams = new URLSearchParams(window.location.search);
function getParam(name) {
    return _urlParams.get(name);
}
// Chỉ bật công cụ debug (H, D, P, S) khi chạy local hoặc có tham số ?debug=1
const DEBUG_ENABLED = (getParam('debug') === '1') || ['localhost', '127.0.0.1'].includes(location.hostname);

// Tham số URL (?hands=off, ?pr=1, ?q=high|medium|low, ?hl=worker|gpu|cpu|legacy, ?rate=N)
// Bật HandLandmarker và chuỗi dự phòng.
const USE_HAND_LANDMARKER = true;
// Phiên bản tasks-vision đã ghim.
const HAND_LANDMARKER_VERSION = '0.10.14';
// Mô hình bàn tay dùng chung cho các chế độ.
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const _paramHands = getParam('hands');
const _paramPr = getParam('pr');
const _paramQ = getParam('q');
const _paramHl = getParam('hl');
const _paramRate = getParam('rate');
const isHandsDisabledByUrl = (_paramHands === 'off');
const activeUrlParamsList = [];
if (_paramHands !== null) activeUrlParamsList.push(`hands=${_paramHands}`);
if (_paramPr !== null) activeUrlParamsList.push(`pr=${_paramPr}`);
if (_paramQ !== null) activeUrlParamsList.push(`q=${_paramQ}`);
if (_paramHl !== null) activeUrlParamsList.push(`hl=${_paramHl}`);
if (_paramRate !== null) activeUrlParamsList.push(`rate=${_paramRate}`);
const activeUrlParamsText = activeUrlParamsList.length > 0 ? activeUrlParamsList.join(', ') : 'none';

// Hằng số tối ưu hiệu năng renderer, kích thước hạt theo zoom và làm mượt theo thời gian
// Giới hạn mật độ điểm ảnh mặc định.
const RENDER_PR_MAX = 1.5;
let RENDER_PR = Math.min(window.devicePixelRatio || 1, RENDER_PR_MAX);
if (_paramPr !== null) {
    const parsedPr = parseFloat(_paramPr);
    if (Number.isFinite(parsedPr)) {
        RENDER_PR = Math.max(0.5, Math.min(2.0, parsedPr));
    }
}
const QUALITY_AUTO = true;        // Chọn chất lượng một lần sau khi tải trang (false -> luôn 'high')
const POINTER_IDLE_MS = 1200;     // Chuột đứng yên quá 1.2s coi là không còn live
const HAND_LOST_GRACE_MS = 300;   // Giữ nguyên mục tiêu xoay/zoom trong 300ms đầu khi mất tay
const HAND_DEADZONE = 0.05;       // Vùng chết quanh tâm lòng bàn tay khi xoay
let HAND_RATE_HZ = 24;            // Tốc độ gửi khung MediaPipe cố định (Hz)
if (_paramRate !== null) {
    const parsedRate = parseFloat(_paramRate);
    if (Number.isFinite(parsedRate)) {
        HAND_RATE_HZ = Math.max(4, Math.min(30, Math.round(parsedRate)));
    }
}
const MAX_DUTY = 0.3;             // Giới hạn tỉ lệ chiếm dụng luồng chính tối đa 30%
// Thời gian làm mượt góc xoay.
const SMOOTH_TAU_ROT = 0.12;
// Thời gian làm mượt zoom.
const SMOOTH_TAU_SCALE = 0.045;
// Thời gian lọc nhiễu tín hiệu tay.
const EMA_TAU = 0.06;
// Đặt false để quay lại bộ lọc EMA.
const USE_ONE_EURO = true;
// Lọc vị trí lòng bàn tay theo tốc độ di chuyển.
const ONE_EURO_PALM = { minCutoff: 1.2, beta: 4.0 };
// Tăng độ nhạy khi thay đổi khoảng cách chụm.
const ONE_EURO_DIST = { minCutoff: 1.5, beta: 28.0 };
// Trần gửi khung cho worker khi không ghi đè bằng rate.
const HAND_RATE_HZ_WORKER = 60;
// Chiều rộng ảnh đưa vào worker.
const HAND_INPUT_W = getParam('hin') === '192' ? 192 : 256;
// Giữ tỉ lệ 4:3 của camera.
const HAND_INPUT_H = HAND_INPUT_W * 3 / 4;
// Đánh giá tải GPU một lần trong vòng đời trang.
const TRACKING_GPU_RELIEF = true;
// Thời gian làm mượt vị trí bong bóng.
const BUBBLE_TAU = 0.04;
// Độ phức tạp của mô hình legacy.
const HANDS_MODEL_COMPLEXITY = 0;


// --- Cây thông và ngôi sao ---
// Cường độ sáng của hạt thân cây.
const TREE_INTENSITY = 0.55;
// Cường độ sáng của ngôi sao.
const STAR_INTENSITY = 0.9;
// Số hạt cây tối đa.
const particleCount = 120000;
// Bán kính viền ngoài ngôi sao.
const STAR_RADIUS = 3.4;
// Bán kính lõm của viền ngoài.
const STAR_INNER = 0.41 * STAR_RADIUS;
// Bán kính viền trong.
const STAR_INNER_RADIUS = 0.5 * STAR_RADIUS;
// Bán kính lõm của viền trong.
const STAR_INNER_INNER = 0.41 * STAR_INNER_RADIUS;
// Độ cao sao để hai chân chạm chóp cây.
const STAR_POS_Y = 19.6 + STAR_RADIUS * 0.81;
// Thời gian một tia lóe sáng.
const FLARE_DURATION = 0.4;

// --- Tuyết ---
// Số hạt tuyết tròn.
const snowCount = 3000;
// Số bông tuyết có hình.
const snowflakeCount = 600;

// --- Santa và quà rơi ---
// Dùng ảnh Santa; tắt để dùng canvas dự phòng.
const USE_PNG_SLEIGH = true;
// Vị trí đuôi xe theo tỉ lệ chiều rộng.
const TAIL_OFFSET = 0.48;
// Vị trí túi quà theo tỉ lệ chiều rộng.
const GIFT_DROP_OFFSET = 0.28;
// Độ sâu Santa phía sau cây.
const SANTA_Z = -25;
// Thời gian mỗi lượt bay.
const FLIGHT_DURATION = 6.0;
// Thứ tự khung hình chân tuần lộc dự phòng.
const FRAME_SEQ = [0, 1, 2, 1];
// Số quà rơi tối đa trong pool.
const MAX_GIFTS = 15;
// Số hạt đuôi và tia sáng tối đa.
const TRAIL_COUNT = 300;

// --- Hộp quà và thiệp ---
const USE_GIFTS = true;             // Bật/tắt hệ thống 8 hộp quà & thiệp chúc
const GIFT_SIZE_MULT = 1.5;         // Hệ số phóng to hộp quà (mục tiêu cho ngón tay)
const GIFT_MIN_SCALE = 0.7;         // Ngưỡng scale cây tối thiểu để chọn hộp quà
const USE_GIFT_BUBBLES = true;      // Bật/tắt bong bóng gợi ý trên hộp quà
// Dừng xoay khi con trỏ gần quà.
const PAUSE_ON_HOVER = true;
// Số hạt lóe khi mở quà.
const SPARK_COUNT = 45;

// --- Điều khiển và chất lượng ---
// Số giây mất tay trước khi đưa zoom về 1.
const SCALE_RESET_DELAY = 3.0;
// Thời gian làm mượt zoom trở về mặc định.
const SCALE_RESET_TAU = 0.5;
// Số hạt cây theo từng mức chất lượng.
const QUALITY_MAP = { high: 120000, medium: 90000, low: 60000 };
// Thông báo khi trình duyệt vẽ bằng CPU.
const SOFTWARE_RENDER_MSG = "Trình duyệt đang vẽ bằng CPU nên hình sẽ bị giật. Hãy bật tăng tốc đồ họa: mở Chrome, vào Cài đặt, chọn Hệ thống, bật 'Dùng tăng tốc đồ họa khi có sẵn', rồi khởi động lại Chrome.";
// Thông báo khi nhận diện tay chậm.
const SLOW_HAND_MSG = "Máy hơi chậm nên cử chỉ tay có thể bị trễ. Bạn có thể bấm nút 📷 để tắt camera và dùng chuột hoặc chạm.";

// --- Ảnh trang trí ---
// Nguồn ảnh trang trí imageUrls.
const imageUrls = [
    'https://picsum.photos/400/600?random=1', // Thêm tham số ?random= để lấy ảnh khác nhau
    'https://picsum.photos/400/600?random=2',
    'https://picsum.photos/400/600?random=3',
    'https://picsum.photos/400/600?random=4',
    'https://picsum.photos/400/600?random=5'
];
// Nguồn ảnh trang trí bellUrl.
const bellUrl = 'https://cdn-icons-png.flaticon.com/512/2454/2454263.png';
// Nguồn ảnh trang trí santaUrl.
const santaUrl = 'https://cdn-icons-png.flaticon.com/512/2361/2361814.png';
