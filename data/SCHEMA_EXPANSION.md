# Hướng dẫn Mở rộng Cấp độ Mới (HSK 2, HSK 3, HSK 4...) cho MELODY

Hệ thống **MELODY** đã được thiết kế theo kiến trúc **Đa cấp độ (Multi-Course Curriculum)** hoàn toàn bằng dữ liệu JSON tĩnh, không cần sửa lại mã nguồn giao diện (`HTML/CSS/JS`) khi thêm cấp độ mới.

## Các bước thêm cấp độ mới (ví dụ `HSK 2`)

1. **Tạo thư mục dữ liệu:** Tạo thư mục `data/hsk2/` gồm 5 tệp JSON theo đúng cấu trúc của `HSK 1`:
   - `data/hsk2/lessons.json` (`{ "lessons": [...] }`)
   - `data/hsk2/vocabulary.json` (`{ "items": [...] }`)
   - `data/hsk2/grammar.json` (`{ "items": [...] }`)
   - `data/hsk2/reading.json` (`{ "items": [...] }`)
   - `data/hsk2/exercises.json` (`{ "items": [...] }`)

2. **Quy ước đặt `id` không trùng lặp giữa các cấp:**
   - Đặt tiền tố cấp độ cho `id` bài học và mục kiến thức, ví dụ:
     - Bài học: `"H2_L01"`, `"H2_L02"`... (trường `"number": 1, 2...` dùng để hiển thị số bài tự động `第一课`, `Bài 1`...).
     - Từ vựng: `"H2_L01_V01"` (nhờ `id` riêng biệt, tiến độ `LocalStorage` của HSK 1, 2, 3, 4 sẽ cùng tồn tại độc lập, không bao giờ ghi đè lên nhau).
     - Ngữ pháp: `"H2_L01_G01"`, Hội thoại: `"H2_L01_R01"`, Bài tập: `"H2_L01_E01"`.

3. **Bật trạng thái hoạt động trong `data/courses.json`:**
   - Mở `data/courses.json`, tìm mục `"id": "hsk2"` (hoặc `"hsk3"`, `"hsk4"`), kiểm tra đường dẫn `dataFiles` và đổi:
     ```json
     "status": "ready"
     ```
   - **Cơ chế tự động ẩn/hiện:** Khi chỉ mới có 1 cấp độ `"ready"` (hiện tại là `hsk1`), toàn bộ thanh chọn cấp độ `HSK 2, 3, 4` sẽ tự động ẩn khỏi giao diện để trang gọn gàng. Ngay khi bạn chuyển thêm bất kỳ cấp độ mới nào sang `"status": "ready"`, thanh chọn cấp độ trên Sidebar và trong hộp thoại Chọn bài sẽ tự động xuất hiện!
