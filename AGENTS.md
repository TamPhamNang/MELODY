---
description: Quy tắc bắt buộc đọc và cập nhật đồng bộ ARCHITECTURE.md cho mọi AI Agent làm việc trên dự án MELODY.
---

# Quy tắc Bàn giao & Bảo trì Kiến trúc Dự án MELODY (`汉语学习`)

Mọi AI Agent (Antigravity, Cursor, Claude Code, Codex, Copilot, v.v.) khi làm việc trong thư mục dự án này **BẮT BUỘC** tuân thủ nghiêm ngặt các quy định sau:

1. **Đọc `ARCHITECTURE.md` đầu tiên:**
   - Trước khi lập kế hoạch, thêm tính năng, sửa giao diện hay chỉnh sửa dữ liệu, **phải đọc tệp `./ARCHITECTURE.md`** ở thư mục gốc để nắm rõ kiến trúc SPA tĩnh, không gian tên `window.HSKHub`, cấu trúc `LocalStorage`, hệ tọa độ Canvas và lộ trình các phân hệ.

2. **Cập nhật `ARCHITECTURE.md` mỗi khi Thêm / Sửa / Xóa (BẮT BUỘC):**
   - Bất kỳ khi nào bạn **thêm tệp mới, sửa đổi chức năng/schema/giao diện hoặc xóa tệp/thành phần** trong dự án, bạn **PHẢI cập nhật ngay tệp `./ARCHITECTURE.md`** trong cùng lượt thực hiện (cập nhật Bản đồ thư mục, danh sách API `window.HSKHub`, trạng thái Roadmap, số phiên bản cache-busting `?v=N` và bảng Nhật ký thay đổi kiến trúc ở cuối tệp).

3. **Các Ràng buộc Bất biến Không Được Phá Vỡ:**
   - **100% Web tĩnh không bước build:** Chỉ dùng HTML5, CSS3, Vanilla JS, Canvas, JSON, `LocalStorage` với đường dẫn tương đối `./` cho GitHub Pages.
   - **Bảo mật tuyệt đối tệp gốc:** Không bao giờ chạm vào, xóa hay đẩy thư mục `Tài liệu/` hoặc bất kỳ tệp `*.pdf` nào lên Git; không bao giờ tạo nút xem PDF gốc trên giao diện web.
   - **Bảo toàn dữ liệu người học:** Giữ nguyên tiền tố `LocalStorage` là `hsk1_hub_`; giữ nguyên quy tắc SRS yêu cầu đúng liên tiếp `>= 3` lần mới đánh dấu từ là `"mastered"`.
   - **Thương hiệu & Giao diện sạch:** Tên web là **MELODY** (không dùng lại `"HSK 1 Learning Hub"`). Nhãn nút bấm, tiêu đề, menu phải ngắn gọn, không chèn các chú thích giải thích thừa trong ngoặc đơn; không dùng emoji làm icon điều hướng; luôn tăng `?v=N` trong `index.html` khi sửa CSS/JS và kiểm tra không tràn ngang trên màn hình điện thoại `375px`.

4. **Ghi nhớ Bắt buộc Cần Hỏi Lại Chủ Dự Án (`PENDING USER DECISIONS`):**
   - **Tên chính thức của Đầu sách số 1 (`B01` trong `data/books.json`):** Hiện đang để tạm là **`Tiếng Trung Nhập Môn – Quyển 1`** (`中文入门 · 第一册`) theo yêu cầu tạm thời của chủ dự án (`"tạm thời để là 2, sau này nhớ hỏi lại"`). **Khi chủ dự án bổ sung đầu sách mới hoặc chốt phát hành chính thức, AI Agent BẮT BUỘC phải nhắc và hỏi lại chủ dự án tên chính thức của đầu sách này.**
   - **Quy chuẩn Cửa sổ Chọn Đầu Sách đã chốt (`#book-picker-modal`):** Chỉ dùng mô hình chọn từng quyển (đã bỏ Mẫu 1); dưới logo `MELODY` không đặt nút chọn sách; chân Sidebar hiển thị tên bộ sách đang chọn (không có tag `[HSK 1]`), bấm vào mở cửa sổ lưới `.book-product-grid` **chỉ hiển thị đúng Số thứ tự + Tên đầu sách**, không thêm thông tin nào khác.
