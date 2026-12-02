# Chuyên Tin — Trợ lý Chuẩn hóa Đề VNOJ, Sinh Test & Chấm bài (GitHub Pages)

Ứng dụng web tĩnh (100% Static Web App) theo phong cách **Minimalist Web Design** (tối giản, nhiều khoảng trắng, bảng màu đơn sắc và kiểu chữ rõ ràng), chạy trực tiếp trên **GitHub Pages**.

## Chức năng chính

1. **Tạo bài tập & Bộ Test chuẩn VNOJ / Themis (3 bước)**
   - **Bước 1 — Chuẩn hóa đề**: Liệt kê đúng 4 mục có nút sao chép trực tiếp sang VNOJ:
     - **Mã bài**: bắt đầu bằng `thptdd_` (ví dụ: `thptdd_tramsac`)
     - **Tên bài toán**
     - **Dạng bài tập**: ngăn cách bởi dấu `|` (ví dụ: `Tìm kiếm nhị phân | Tham lam`)
     - **Nội dung bài toán**: ô soạn thảo Markdown & LaTeX ký hiệu `~...~` theo mẫu chuẩn (`## Input`, `## Output`, `## Sample Input`, `## Sample Output`, `## Subtask`, `## Note`) kèm chế độ xem trước trực tiếp.
   - **Bước 2 — Tạo mô tả Test Case**: Bảng mô tả các nhóm test (~10 test mặc định chia theo % Subtask), cho phép giáo viên thêm mới hoặc điều chỉnh số lượng test.
   - **Bước 3 — Xuất Test Case (`.zip`)**: Chạy Python trên trình duyệt (Pyodide) và nén `.zip`:
     - **Chuẩn Themis (`.zip`)**: tự động bỏ tiền tố `thptdd_` và viết hoa tên tệp (ví dụ: `TRAMSAC/Test01/TRAMSAC.INP & TRAMSAC.OUT`).
     - **Chuẩn VNOJ (`.zip`)**: giữ nguyên mã `thptdd_...`, kèm `init.yml`, `statement.md` và các cặp tệp `.in` / `.out`.

2. **Chấm & Nhận xét bài làm hàng loạt**
   - Tải nhiều tệp mã nguồn hoặc tệp `.zip` Themis, kiểm tra bài giống nhau, nhận xét chi tiết bằng AI và xuất **PDF A4 / Word (`.docx`) bản đẹp gửi học sinh**.

## Đưa lên GitHub Pages
1. Đẩy toàn bộ các tệp (`index.html`, `.nojekyll`, `css/`, `js/`, `README.md`) lên nhánh `main` của repository GitHub.
2. Vào **Settings → Pages**, chọn Branch `main` / `/ (root)` và nhấn **Save**.
