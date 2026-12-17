# Hướng dẫn Bổ sung Đầu sách Mới (`data/books.json`) cho MELODY

Hệ thống **MELODY** quản lý dữ liệu học tập theo từng **Đầu sách (`Book`)** độc lập trong `data/books.json`. Bạn có thể thêm không giới hạn các đầu sách khác nhau (cùng cấp độ HSK hoặc khác cấp độ HSK) mà không cần sửa lại mã nguồn giao diện.

## 3 bước thêm một Đầu sách mới (ví dụ `B02`)

1. **Tạo thư mục dữ liệu riêng cho sách:** Tạo thư mục `data/books/b02/` chứa 5 tệp JSON chuẩn:
   - `lessons.json` (`{ "lessons": [...] }`)
   - `vocabulary.json` (`{ "items": [...] }`)
   - `grammar.json` (`{ "items": [...] }`)
   - `reading.json` (`{ "items": [...] }`)
   - `exercises.json` (`{ "items": [...] }`)

2. **Quy ước đặt `id` theo mã sách để không trùng lặp tiến độ `LocalStorage`:**
   - Bài học: `"B02_L01"`, `"B02_L02"`... (trường `"number": 1, 2...` dùng để hiển thị `第一课 · Bài 1`).
   - Từ vựng: `"B02_L01_V01"`, Ngữ pháp: `"B02_L01_G01"`, Hội thoại: `"B02_L01_R01"`, Bài tập: `"B02_L01_E01"`.

3. **Khai báo đầu sách trong `data/books.json` với `"status": "ready"`:**
   - Các đầu sách có `"status": "coming_soon"` sẽ tự động ẩn khỏi giao diện người học.
   - Ngay khi bạn đổi `"status": "ready"`, đầu sách mới sẽ tự động xuất hiện trên cả 2 chế độ bố cục (**Kệ sách đóng/mở** và **Tủ sách chuyển quyển**) cũng như trong hộp thoại Chọn bài!
