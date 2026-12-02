# 👾 CHUYÊN TIN 8-BIT (Pixel Edition v5) — Chuẩn hóa Đề VNOJ, Sinh Test & Chấm bài

Ứng dụng web tĩnh (**GitHub Pages**, không cần máy chủ backend) thiết kế theo phong cách **Pixel Art (8-bit)** trực quan, hỗ trợ giáo viên Tin học:

1. **Tạo bài tập & Sinh Test Case 3 bước chuẩn VNOJ / Themis**:
   - **Bước 1 — Chuẩn hóa đề VNOJ**: Nhận diện đề gốc từ văn bản, tệp Word (`.docx`), ảnh chụp (`.png/.jpg`) hoặc `.pdf` và chuẩn hóa vào **4 mục sao chép trực tiếp**:
     - `Mã bài`: bắt đầu bằng `thptdd_`
     - `Tên bài toán`
     - `Dạng bài tập`: phân tách nhiều dạng bằng dấu `|`
     - `Nội dung bài toán`: chung trong **1 ô soạn thảo Markdown + LaTeX `~...~`** chuẩn VNOJ (`## Input`, `## Output`, `## Sample Input`, `## Sample Output`, `## Subtask`, `## Note`) kèm chế độ xem trước công thức trực tiếp.
   - **Bước 2 — Mô tả Test Case**: Bảng kế hoạch test (~10 test chia theo tỉ lệ `%` Subtask), cho phép thêm mới, xóa hoặc chỉnh số lượng từng nhóm.
   - **Bước 3 — Xuất Test Case `.zip`**: Chạy Python trực tiếp trên trình duyệt (Pyodide WebAssembly, hỗ trợ cả `stdin/stdout` và tệp `.INP/.OUT`) để xuất gói **Themis (`.zip`)** hoặc **VNOJ (`.zip`)**.
2. **Chấm & Nhận xét bài làm hàng loạt**:
   - Tải nhiều tệp `.cpp/.py/.pas/.c/.java` hoặc gói `.zip` Themis, kiểm tra độ tương đồng mã nguồn (đối chiếu song song), chấm song song kèm tự động thử lại, chỉnh sửa điểm/lời phê và xuất **PDF A4 / Word (`.docx`) bản đẹp** (phiếu riêng từng học sinh hoặc báo cáo cả lớp) cùng bảng điểm **Excel (`.xlsx`)**.

## 🚀 Cách tải lên GitHub Pages (Siêu gọn — Chỉ 3 tệp gốc, không cần thư mục con!)

Toàn bộ hệ thống đã được gộp phẳng ngay tại thư mục gốc (và bản sao trong `v4_pixel/`) để **không bao giờ bị thiếu CSS hay kẹt bộ nhớ đệm khi kéo thả lên GitHub**:

1. Mở kho lưu trữ GitHub của bạn (ví dụ `ho-tro-bai-tap`) → bấm **Add file → Upload files**.
2. Kéo thả **4 tệp** ngay ở thư mục gốc vào:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `.nojekyll`
3. Bấm **Commit changes**, đợi ~30–60 giây rồi nhấn **`Ctrl + F5`** trên trang GitHub Pages để làm mới trình duyệt.
