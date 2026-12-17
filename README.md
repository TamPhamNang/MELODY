<div align="center">
  <img src="./assets/logo-melody.svg" alt="MELODY Logo" width="84" height="84" />
  <h1>MELODY · 汉语学习</h1>
  <p><strong>Nền tảng web tĩnh tự học tiếng Trung tương tác — Thiết kế theo phong cách Trung Hoa Hiện Đại</strong></p>
  <p>
    <a href="https://tamphamnang.github.io/MELODY/"><strong>🌐 Trải nghiệm trực tuyến (GitHub Pages)</strong></a>
  </p>
</div>

---

## 1. Giới thiệu Dự án

**MELODY (`汉语学习`)** là ứng dụng web một trang (**SPA – Single Page Application**) hoạt động **100% tĩnh** bằng **HTML5, CSS3, Vanilla JavaScript, HTML5 Canvas, JSON và LocalStorage**, được tối ưu để triển khai miễn phí trên **GitHub Pages** mà không cần máy chủ backend, cơ sở dữ liệu hay đăng nhập tài khoản.

Giao diện mang cảm hứng **Modern Chinese Style (Tân Trung Hoa)** với bảng màu trang nhã giảm mỏi mắt khi học lâu:
- **Đỏ son ấn chương (`#A83232`)** · **Giấy tuyên ngà ấm (`#F7F2E8`)** · **Đen mực tàu (`#262421`)** · **Vàng đồng cổ (`#B89558`)**
- Hỗ trợ chuyển đổi mượt giữa chế độ **Sáng (Giấy ngà)** và **Tối (Đêm mực tàu – Dark Mode)** đạt chuẩn tương phản hiển thị.

---

## 2. Hệ thống Dữ liệu Học tập Hiện có

| Hạng mục dữ liệu | Quy mô | Mô tả chi tiết |
| :--- | :---: | :--- |
| **Chủ đề bài học** | **11 bài** | Bao quát các tình huống giao tiếp thực tế (Chào hỏi, Gia đình, Lịch trình, Mua sắm, Ẩm thực, Trường học, Giờ giấc, Giao thông, Du lịch, Trái cây, Thuê nhà) |
| **Từ vựng chuẩn hóa** | **372 từ** | Đầy đủ Hán tự giản thể, Pinyin, từ loại, nghĩa tiếng Việt, câu ví dụ và ghi chú từ tương đương Đài Loan – Đại Lục |
| **Chủ điểm ngữ pháp** | **39 mục** | Công thức cấu trúc, giải thích tiếng Việt, thang mức độ, câu mẫu (khẳng định / phủ định / nghi vấn), lưu ý & lỗi thường gặp |
| **Hội thoại đọc hiểu** | **22 bài** | Lộ trình hiển thị Pinyin thích ứng (đầy đủ → từ mới → ẩn Pinyin) kèm bản dịch tiếng Việt và 44 câu hỏi đọc hiểu |
| **Bộ bài tập thực hành** | **33 bộ** | Trắc nghiệm, nối câu, điền từ vào chỗ trống, sắp xếp từ thành câu và dịch Việt – Trung |
| **Dữ liệu bút thuận SVG** | **433 chữ** | Đường biên vector Khải thư (`strokes`) và trục tọa độ nét viết (`medians`) phục vụ chấm bút thuận |
| **Âm thanh phát âm MP3** | **1.362 tệp** | Tệp `.mp3` tĩnh chất lượng cao phát tức thì trên mọi trình duyệt máy tính & điện thoại |

---

## 3. Tính năng Nổi bật

### 🏠 Trang chủ (`今日学习`) & Chọn bài Tự do
- Theo dõi mục tiêu số từ vựng hằng ngày (`5 / 10 / 15 / 20 từ`), chuỗi ngày học liên tiếp (**Streak**) và thống kê tổng quan.
- **Chọn bài linh hoạt:** Cho phép nhảy trực tiếp tới bất kỳ bài học nào từ thanh Topbar hoặc Trang chủ, cũng như gộp toàn bộ bài học mà không gò bó theo thứ tự cố định.

### 📚 Kho Từ vựng (`词汇库`) & Tra cứu Tức thì
- Tìm kiếm thông minh theo **Hán tự**, **nghĩa tiếng Việt** hoặc **Pinyin có dấu / không dấu** (ví dụ gõ `gaotie` hoặc `niúròu` đều khớp).
- Bộ lọc kết hợp theo bài học, nhóm từ loại, trạng thái ghi nhớ và danh sách yêu thích.
- **Tô màu 5 thanh điệu Pinyin** trực quan (có nút bật/tắt trên Topbar).
- **Tap-to-Define & Spotlight (`Ctrl + K`):** Bấm trực tiếp vào bất kỳ từ tiếng Trung nào trong câu ví dụ để mở thẻ từ điển nổi, hoặc nhấn `Ctrl + K` để tra nhanh toàn khóa từ mọi màn hình.

### 🗂️ Flashcard & 6 Chế độ Ghi nhớ (`闪卡`)
1. **Flashcard 3D:** Lật thẻ xem mặt chữ, Pinyin, nghĩa, câu ví dụ và tự đánh giá mức độ nhớ.
2. **Nhận diện nghĩa:** Nhìn chữ Hán chọn nghĩa tiếng Việt đúng.
3. **Nhớ Hán tự:** Nhìn nghĩa tiếng Việt chọn đúng mặt chữ Hán.
4. **Chọn theo Pinyin:** Nhìn phiên âm Pinyin chọn chữ Hán tương ứng.
5. **Nghe chọn từ:** Nghe âm thanh `.mp3` và chọn đáp án chính xác.
6. **Gõ Hán tự:** Luyện gõ lại chữ Hán bằng bộ gõ tiếng Trung kèm kiểm tra tức thì.
- Hỗ trợ **chọn gộp nhiều bài bất kỳ** để ôn chung, phím tắt bàn phím (`1–4`, `Space`, `R`) và cơ chế **Lặp lại ngắt quãng (SRS)**: từ vựng phải trả lời đúng liên tiếp **tối thiểu 3 lần** mới được công nhận là *Đã thuộc*.

### 📐 Hệ thống Ngữ pháp (`语法精讲`)
- Trình bày 39 chủ điểm ngữ pháp rõ ràng với hộp công thức, ví dụ phân loại màu (Khẳng định / Phủ định / Nghi vấn), phát âm từng câu mẫu.
- Nút bật/tắt nhanh Pinyin và bản dịch tiếng Việt trên toàn bộ câu mẫu để tự rèn phản xạ đọc mặt chữ.
- Tích hợp **Bài tập áp dụng nhanh** chấm điểm trực tiếp ngay bên dưới thẻ ngữ pháp.

### ✍️ Luyện viết Hán tự trên Ô Mễ Tự Cách (`汉字 · 笔顺与默写`)
- Hỗ trợ mượt mà cả **Chuột máy tính (PC)** lẫn **Cảm ứng ngón tay / Bút cảm ứng (Điện thoại, Máy tính bảng)** với 2 kiểu bố cục: **Cả từ** (nhiều ô đặt cạnh nhau) và **1 Ô lớn**.
- **2 chế độ luyện viết chuyên biệt:**
  - **Tập viết có mẫu:** Kiểm tra đúng **thứ tự bút thuận** và **chiều đi nét** theo thời gian thực; tự động làm mượt và khớp nét viết tay vào nét chữ Khải thư chuẩn (**Auto-Snap**), kèm gợi ý mũi tên từng nét và hoạt ảnh biểu diễn bút thuận.
  - **Tự viết nhớ từ:** Ẩn mặt chữ mẫu để người học tự viết lại cả từ theo nghĩa tiếng Việt, sau đó chấm độ chuẩn xác hình dáng tổng thể của toàn bộ từ.
- Hỗ trợ đổi màu mực (Đen mực / Đỏ son) và xuất lưu ảnh bài viết cá nhân.

### 📖 Luyện đọc Hội thoại (`阅读对话`) & Luyện tập 6 Dạng Bài (`综合练习`)
- **22 bài hội thoại tương tác:** Hiển thị Pinyin mặc định thích ứng theo độ khó từng bài (`Đầy đủ` → `Từ mới` → `Ẩn Pinyin`), có nút bật/tắt Pinyin & dịch nghĩa, bấm tra từ trực tiếp (`Tap-to-Define`), phát âm từng câu hoặc **Phát liên tục toàn bài** và làm câu hỏi đọc hiểu.
- **6 dạng bài luyện tập:** Trắc nghiệm, Nối câu hai cột A–B bằng thao tác chạm, Điền từ chỗ trống, Sắp xếp từ thành câu, Dịch câu Việt–Trung (hỗ trợ cả gõ chữ lẫn bấm mảnh từ gợi ý trên điện thoại) và Nghe hiểu MP3.

### 📓 Sổ tay Cá nhân (`个人笔记`) & Thống kê Ôn tập SRS (`学习统计`)
- **5 ngăn Sổ tay:** Quản lý *Từ yêu thích*, *Ngữ pháp đã lưu*, *Câu tự đặt* (tự động ghép âm phát tiếng từ kho MP3 tĩnh), *Câu làm sai* (tự động lưu từ phần Luyện tập) và *Ghi chú riêng*.
- **Bảng thống kê & Trung tâm Ôn tập SRS:** Theo dõi tỷ lệ thuộc từ, độ chính xác bài tập, biểu đồ hoạt động 7 ngày gần nhất, tiến độ từng bài học, danh sách từ/câu sai đến hạn ôn tập và quản lý Xuất / Nhập tệp `.json` sao lưu.

### 🎤 Luyện nói, Đối chiếu Giọng & Chấm Phát âm qua Mic (`发音练习`)
- Tích hợp nút Micro luyện nói trực tiếp trên từng thẻ Từ vựng, thẻ tra từ nổi (`Tap-to-Define`) và từng câu trong 22 bài Hội thoại.
- **Thu âm đối chiếu tại chỗ (`Shadowing`):** Ghi lại giọng đọc thực tế bằng `MediaRecorder` ngay trên trình duyệt để người học bấm **Đối chiếu Mẫu → Bạn** nghe nối tiếp với âm thanh `.mp3` chuẩn.
- **Chấm độ khớp âm thông minh:** Đối sánh âm tiết Pinyin & chữ đồng âm (không chấm oan các chữ đồng âm như `他 / 她 / 它`), tô màu từng chữ **Đúng chuẩn (Xanh)** / **Gần đúng (Vàng)** / **Lệch âm (Đỏ)** kèm mẹo chỉnh khẩu hình tiếng Việt cụ thể cho âm bật hơi, âm quặt lưỡi `zh/ch/sh` và âm tròn môi.

### 🦈 Trò chơi "Đại dương Từ vựng" – Gõ chữ đẩy lùi cá mập (`词汇海洋`)
- Sân khấu đại dương tương tác thời gian thực: gõ nhanh Pinyin không dấu để thắp sáng từng ô chữ cái, đẩy lùi đàn cá mập bảo vệ Mèo Thợ Lặn MELODY và tự động phát âm từ vừa gõ xong.
- Lọc linh hoạt theo **Bài học**, **Từ loại**, **3 mức gợi ý** (*Hán tự + Nghĩa*, *Chỉ Hán tự*, *Chỉ Nghĩa Việt*) và **3 mức tốc độ bơi**; tích hợp sẵn **bàn phím cảm ứng QWERTY** để chơi mượt ngay trên điện thoại.

### 🔊 Bộ phát Âm thanh Tĩnh & Giao diện Di động Chuẩn App
- Phát âm thanh từ kho `1.362` tệp `.mp3` nội bộ qua bộ đệm `Blob URL`, hỗ trợ chuyển đổi tốc độ đọc **Chuẩn (`1.0x`)** và **Chậm rõ âm (`0.7x 慢`)** giữ nguyên cao độ giọng.
- Tối ưu trải nghiệm điện thoại (`360px – 430px`) với thanh điều hướng đáy 5 mục cố định, hộp thoại Bottom-Sheet và dải thẻ vuốt ngang mượt mà.

---

## 4. Trạng thái Tính năng & Mở rộng

- [x] Khung giao diện SPA, Hash Router, Giao diện Điện thoại chuẩn App, Chế độ Sáng/Tối, Spotlight `Ctrl + K` & `Tap-to-Define`
- [x] Hệ thống Âm thanh tĩnh (`1.362` tệp MP3) & Lưu trữ tiến độ `LocalStorage` + Sao lưu / Khôi phục JSON
- [x] Phân hệ Trang chủ (`今日学习`), Kho Từ vựng (`372 từ` + chia nhóm **Từ loại**), Flashcard (`6 chế độ + lọc Từ loại + SRS`), Ngữ pháp (`39 chủ điểm`)
- [x] Phân hệ Luyện viết Hán tự Canvas (`Bút thuận + Tự khớp nét` & `Tự viết nhớ từ` cho `433 chữ`)
- [x] Phân hệ **Luyện đọc 22 hội thoại**, **Luyện nói & Chấm phát âm qua Mic**, **Luyện tập 6 dạng bài**, **Trò chơi Gõ từ đẩy cá mập**, **Sổ tay cá nhân 5 ngăn** và **Thống kê & Ôn tập SRS**
- [x] Kiến trúc **Đa Đầu Sách (`data/books.json` & `data/SCHEMA_EXPANSION.md`)** với cửa sổ lưới chọn giáo trình tối giản từ chân Sidebar

---

## 5. Cấu trúc Thư mục

```text
MELODY/
├── index.html                  # Khung ứng dụng đơn trang (SPA Shell)
├── ARCHITECTURE.md             # Tài liệu kiến trúc hệ thống & quy chuẩn bảo trì
├── AGENTS.md                   # Quy tắc đồng bộ kiến trúc tự động cho AI Agent
├── .nojekyll                   # Tắt xử lý Jekyll khi triển khai trên GitHub Pages
├── .github/workflows/
│   └── deploy-pages.yml        # GitHub Actions tự động triển khai GitHub Pages
├── assets/
│   ├── logo-melody.svg         # Logo vector MELODY (Nốt nhạc kết hợp mặt mèo)
│   └── audio/                  # 1.362 tệp âm thanh phát âm tiếng Trung (.mp3)
├── css/
│   ├── variables.css           # Hệ thống Design Tokens, bảng màu Sáng/Tối & 5 thanh điệu
│   ├── layout.css              # Khung bố cục Sidebar, Topbar & khu vực hiển thị chính
│   ├── components.css          # Nút bấm, thẻ sách, huy hiệu, hộp thoại Modal, Toast
│   ├── main.css                # Giao diện Trang chủ 今日学习 & danh mục bài học
│   ├── modules.css             # Giao diện Từ vựng, Flashcard 3D, Ngữ pháp, Ô viết Mễ tự cách
│   └── responsive.css          # Tối ưu hiển thị đa thiết bị (Mobile, Tablet, Desktop)
├── data/
│   ├── courses.json            # Cấu hình danh mục cấp độ (hỗ trợ mở rộng HSK 1 – HSK 4)
│   ├── SCHEMA_EXPANSION.md     # Tài liệu hướng dẫn nạp thêm cấp độ mới bằng JSON
│   ├── lessons.json            # Thông tin tổng quan 11 bài học
│   ├── vocabulary.json         # 372 mục từ vựng chuẩn hóa
│   ├── grammar.json            # 39 chủ điểm ngữ pháp & câu mẫu
│   ├── reading.json            # 22 bài hội thoại & câu hỏi đọc hiểu
│   ├── exercises.json          # 33 bộ bài tập thực hành
│   ├── strokes.json            # Dữ liệu vector nét chữ & bút thuận của 433 Hán tự
│   └── audio-manifest.json     # Bảng ánh xạ văn bản tiếng Trung sang tệp âm thanh .mp3
└── js/
    ├── storage.js              # Quản lý LocalStorage, SRS, Streak & Xuất/Nhập JSON sao lưu
    ├── audio.js                # Bộ phát âm thanh MP3 tĩnh đa tốc độ (1.0x / 0.7x)
    ├── router.js               # Bộ điều hướng Hash Router (#/dashboard, #/vocabulary...)
    ├── pronunciation.js        # Bộ Luyện nói, thu âm đối chiếu & chấm phát âm qua Mic
    ├── vocabulary.js           # Phân hệ tra cứu, lọc & chia nhóm Từ vựng theo Từ loại
    ├── flashcard.js            # Phân hệ 6 chế độ ghi nhớ & ôn tập từ vựng
    ├── grammar.js              # Phân hệ học Ngữ pháp & bài tập áp dụng nhanh
    ├── writing.js              # Phân hệ Canvas Luyện viết bút thuận & tự viết nhớ từ
    ├── reading.js              # Phân hệ Luyện đọc 22 hội thoại & câu hỏi đọc hiểu
    ├── practice.js             # Phân hệ Luyện tập 6 dạng bài tương tác
    ├── game.js                 # Trò chơi Đại dương Từ vựng gõ Pinyin đẩy lùi cá mập
    ├── notebook.js             # Phân hệ Sổ tay cá nhân 5 ngăn
    ├── statistics.js           # Phân hệ Thống kê tiến độ, Ôn tập SRS & Sao lưu
    └── main.js                 # Khởi tạo ứng dụng, tải dữ liệu đa cấp, Spotlight & Trang chủ
```

---

## 6. Hướng dẫn Chạy Thử trên Máy Cá nhân & Triển khai

### Chạy cục bộ (Localhost)
Do ứng dụng tải dữ liệu qua `fetch('./data/*.json')`, cần mở qua một máy chủ HTTP tĩnh thay vì mở trực tiếp giao thức `file://`:

```bash
# Cách 1: Dùng Python có sẵn
python -m http.server 8123
# Mở trình duyệt truy cập: http://localhost:8123
```
*(Hoặc mở thư mục bằng tiện ích **Live Server** trên VS Code).*

### Triển khai GitHub Pages
1. Đẩy mã nguồn lên nhánh `main` của repository trên GitHub.
2. Vào **Settings → Pages** của repository:
   - Tại mục **Build and deployment → Source**, chọn **GitHub Actions** (đã cấu hình sẵn tại `.github/workflows/deploy-pages.yml`) hoặc chọn **Deploy from a branch (`main` / `/ (root)`)**.
3. Sau khoảng 30–60 giây, trang web sẽ hoạt động tại `https://<username>.github.io/MELODY/`.
