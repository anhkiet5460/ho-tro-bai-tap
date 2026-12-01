# Chuyên Tin AI — Trợ lý Chuẩn hóa VNOJ, Sinh Test & Chấm bài (GitHub Pages)

Ứng dụng web tĩnh (100% Static Web App) thiết kế tối giản, tinh gọn, chạy trực tiếp trên **GitHub Pages** — không cần máy chủ backend.

## Chức năng chính

1. **Tạo bài tập chuẩn VNOJ & Sinh bộ Test thật (4 bước)**
   - **Bước 1 — Nhập đề**: Dán văn bản / ý tưởng hoặc kéo thả tệp **Word (`.docx`)**, `.txt`, `.md`, **Ảnh chụp**, **PDF** → AI nhận diện & chuẩn hóa chuẩn **VNOJ** (kèm lời giải mẫu C++17 & Python 3).
   - **Bước 2 — Duyệt chuẩn VNOJ**: Chỉnh sửa theo 3 ngăn gọn (*Nội dung đề*, *Subtask & Ví dụ*, *Lời giải mẫu*), xem trước trực tiếp công thức toán **KaTeX** và chạy kiểm thử Ví dụ ngay trên trình duyệt bằng **Python (Pyodide WebAssembly)**.
   - **Bước 3 — Bảng kế hoạch Test Case**: AI đề xuất bảng test theo Subtask (Sample, Biên, Đặc biệt/Tràn số, Chống tham lam, Ngẫu nhiên, Max). Giáo viên chỉnh sửa trực tiếp từng dòng rồi chọn xuất chuẩn **Themis**, **VNOJ (DMOJ)**, hoặc **Cả hai**.
   - **Bước 4 — Tạo bộ Test thật**: Chạy Python ngay trong trình duyệt (Pyodide) để sinh toàn bộ Input & Output thật và tải ngay **`<CODE>_Themis.zip`** (`CODE/Test01/CODE.INP & .OUT`) và/hoặc **`<CODE>_VNOJ.zip`** (`init.yml` + `*.in/*.out` + `statement.md`). Kèm nút tải tệp `make_tests.py` độc lập để chạy trên máy nếu bộ test quá lớn.

2. **Chấm & Nhận xét bài làm hàng loạt**
   - Tải nhiều tệp mã nguồn (`.cpp`, `.py`, `.pas`, `.c`, `.java`) hoặc tệp `.zip` Themis; phát hiện trùng lặp cấu trúc mã nguồn kèm đối chiếu 2 bài song song.
   - Phân tích AI hàng loạt, cho phép sửa tay điểm/nhận xét, tổng hợp lớp và xuất **PDF A4 / Word (`.docx`) bản đẹp gửi học sinh** (Phiếu riêng từng học sinh 1 HS/trang hoặc Báo cáo tổng hợp cả lớp + bảng điểm Excel).

3. **Kho lưu trữ & Cài đặt riêng tư**
   - API Key (Gemini / OpenAI / Custom) và dữ liệu bài tập, lịch sử chấm được lưu riêng ngay trên trình duyệt của người dùng (`IndexedDB` / `localStorage`), hỗ trợ xuất/nhập tệp sao lưu `.json`.

---

## Cách đưa lên GitHub Pages (3 bước — miễn phí vĩnh viễn)

1. Tạo một repository mới trên GitHub (ví dụ: `chuyen-tin-ai`) và tải toàn bộ các tệp trong thư mục dự án này lên nhánh `main` (bao gồm `index.html`, `.nojekyll`, `css/`, `js/`).
2. Vào **Settings → Pages → Build and deployment**:
   - **Source**: chọn `Deploy from a branch`
   - **Branch**: chọn `main` và thư mục `/ (root)` → nhấn **Save**.
3. Sau khoảng 1 phút, mở trang web tại:
   `https://<ten-tai-khoan-github>.github.io/<ten-repository>/`
