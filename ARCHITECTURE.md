# KIẾN TRÚC HỆ THỐNG & LỘ TRÌNH TIẾP NỐI DỰ ÁN — MELODY (`汉语学习`)

> **[!IMPORTANT] QUY TẮC BẮT BUỘC DÀNH CHO MỌI AI AGENT (`MANDATORY AI MAINTENANCE PROTOCOL`)**
> 1. **Đọc trước khi sửa:** Mọi AI Agent khi tiếp nhận dự án này **BẮT BUỘC** phải đọc kỹ tệp `ARCHITECTURE.md` trước khi viết code, sửa giao diện hoặc thay đổi dữ liệu.
> 2. **Cập nhật đồng bộ mỗi khi Thêm / Sửa / Xóa:** Bất kỳ thao tác **thêm tệp mới, sửa logic/giao diện/schema, hoàn thành phân hệ mới hoặc xóa thành phần cũ** nào trong dự án **ĐỀU PHẢI cập nhật ngay vào tệp `ARCHITECTURE.md` này** (cập nhật Bản đồ thư mục Mục 2, Trạng thái lộ trình Mục 6, phiên bản `?v=N` và Nhật ký thay đổi Mục 8) trước khi kết thúc phiên làm việc hoặc `git commit`.
> 3. **Tuyệt đối không phá vỡ mạch dự án:** Tuân thủ nghiêm ngặt các **Ràng buộc Bất biến (Mục 1)** để không làm hỏng giao diện, không làm mất tiến độ `LocalStorage` của người học và không làm lộ tài liệu gốc riêng tư.

---

## 1. Tổng quan & Các Ràng buộc Kỹ thuật Bất biến (`Core Invariants`)

### 1.1. Bản chất kỹ thuật
- **Tên dự án:** **MELODY** (phụ đề tiếng Trung: `汉语学习`). **Tuyệt đối không** dùng lại tên cũ `"HSK 1 Learning Hub"` trên bất kỳ tiêu đề, nút bấm hay metadata hiển thị nào.
- **Kiến trúc:** Ứng dụng đơn trang (**SPA – Single Page Application**) **100% tĩnh** triển khai trên **GitHub Pages** (`https://tamphamnang.github.io/MELODY/`).
- **Công nghệ cho phép:** Chỉ sử dụng **HTML5, CSS3, Vanilla JavaScript (ES6+ IIFE gắn vào `window.HSKHub`), HTML5 Canvas, JSON tĩnh và `LocalStorage`**.
- **Công nghệ BỊ CẤM:**
  - **Không** dùng React, Vue, Angular, Svelte, Tailwind build, Webpack, Vite, npm bundler hay bất kỳ bước `build` nào (mã nguồn chạy trực tiếp trên trình duyệt và GitHub Pages).
  - **Không** dùng Backend, Database, Firebase hay bắt buộc đăng nhập.
  - **Không** dùng đường dẫn tuyệt đối bắt đầu bằng `/assets/...` hay `/data/...` (vì trên GitHub Pages trang nằm tại thư mục con `/MELODY/`, bắt buộc luôn dùng **đường dẫn tương đối `./assets/...`, `./data/...`, `./css/...`, `./js/...`**).

### 1.2. Bảo mật Tài liệu PDF Gốc (`CRITICAL PRIVACY RULE`)
- Thư mục cục bộ `D:\ZHONGGUO\Tài liệu\` chứa 11 tệp bài giảng PDF gốc của chủ sở hữu dự án.
- **CẤM TUYỆT ĐỐI:**
  1. Không bao giờ xóa, đổi tên hoặc ghi đè các tệp trong `Tài liệu/`.
  2. Không bao giờ bỏ `Tài liệu/` hoặc `*.pdf` khỏi `.gitignore`, không bao giờ `git add` bất kỳ tệp `.pdf` nào lên GitHub công khai.
  3. Không bao giờ tạo nút *"Xem PDF gốc"*, *"Bài giảng PDF"* hay trình nhúng `<iframe>` xem PDF trên giao diện web (toàn bộ liên kết PDF trên web đã được chủ dự án yêu cầu gỡ bỏ vĩnh viễn).

### 1.3. Quy chuẩn Thẩm mỹ & Ngôn ngữ Giao diện (`UI/UX Guardrails`)
- **Phong cách:** **Modern Chinese Style (Tân Trung Hoa)** — trang nhã như trang sách giấy tuyên ngà, điểm nhấn đỏ son ấn chương và vàng đồng cổ, không lòe loẹt.
- **Nhãn giao diện tối giản, tự nhiên:** **KHÔNG** chèn các cụm giải thích thừa trong ngoặc đơn lên nút bấm, tiêu đề hay `<option>` kiểu như ~~`(không cần theo thứ tự)`~~, ~~`(Tất cả bài)`~~, ~~`(Bài 9)`~~, ~~`(372 từ)`~~, ~~`(HSK 1)`~~, ~~`(Bút thuận & Tự khớp)`~~. Giữ nhãn ngắn gọn, dứt khoát (`Từ vựng`, `Flashcard`, `Tập viết có mẫu`, `Tất cả 11 bài`).
- **Biểu tượng (Icons):** Chỉ sử dụng **inline SVG vector** đồng bộ nét mảnh (`stroke-width="1.8"` – `"2"`), không dùng Emoji làm icon nút bấm điều hướng.
- **Chống cache trình duyệt (`Cache-Busting`):** Mỗi khi sửa tệp `.css` hoặc `.js`, **bắt buộc tăng tham số `?v=N`** đồng bộ trên toàn bộ thẻ `<link rel="stylesheet">` và `<script src="...">` trong `index.html` (hiện tại đang là **`?v=17`**).

---

## 2. Bản đồ Cấu trúc Thư mục & Trách nhiệm Từng Tệp

```text
D:\ZHONGGUO\
├── index.html                      # Khung SPA duy nhất: Sidebar, Topbar, Mobile Bottom Nav, Modals (#book-picker-modal, #lesson-picker-modal), nạp CSS/JS (?v=17)
├── ARCHITECTURE.md                 # [TỆP NÀY] Bản thiết kế kiến trúc & lộ trình bàn giao AI (phải cập nhật khi thêm/sửa/xóa)
├── AGENTS.md                       # Quy tắc tự động nạp cho mọi AI Agent (bắt buộc đọc & đồng bộ ARCHITECTURE.md)
├── README.md                       # Tài liệu giới thiệu dự án công khai trên GitHub
├── .gitignore                      # Chặn tuyệt đối Tài liệu/, documents/, *.pdf và tệp rác hệ thống
├── .nojekyll                       # Tắt Jekyll để GitHub Pages phục vụ tài nguyên tĩnh nguyên bản
├── .github/
│   └── workflows/
│       └── deploy-pages.yml        # GitHub Actions tự động xuất bản nhánh main lên GitHub Pages
│
├── Tài liệu/                       # [CHỈ LƯU CỤC BỘ - GIT IGNORED] 11 tệp PDF nguồn (Bài 2 – Bài 12). KHÔNG ĐỤNG CHẠM!
│
├── assets/
│   ├── logo-melody.svg             # Logo chính thức & Favicon: Nốt nhạc móc đơn kết hợp khuôn mặt mèo trên ấn đỏ son
│   └── audio/                      # 1.362 tệp âm thanh phát âm tiếng Trung tĩnh (tts_<sha1_12>.mp3, ~23.57 MB)
│
├── css/
│   ├── variables.css               # Design Tokens: Bảng màu Sáng/Tối, 5 màu thanh điệu (--tone-1..5), Font, Spacing
│   ├── layout.css                  # Khung App Shell: Sidebar trái, Logo MELODY, Topbar, Mobile Tools & Bottom Nav base
│   ├── components.css              # Thành phần dùng chung: .book-card, .btn, .badge, .seal-tag, .progress-track, .modal-overlay, .toast
│   ├── main.css                    # Trang chủ 今日学习 (.hero-today, .stats-grid, .modules-grid, .lessons-grid)
│   ├── modules.css                 # Giao diện Từ vựng, Flashcard 3D, Ngữ pháp, Ô viết Mễ tự cách, Tap-to-Define, Spotlight, Lesson Picker
│   └── responsive.css              # Hệ thống Responsive đa màn hình & Mobile App UX (Bottom Tab Bar, Bottom-Sheet Modal, minmax(0,1fr))
│
├── data/
│   ├── books.json                  # Danh mục Đa Đầu Sách (B01: "Tiếng Trung Nhập Môn – Quyển 1" [tên tạm thời, nhớ hỏi lại], B02: "coming_soon")
│   ├── courses.json                # Danh mục đa cấp độ tương thích ngược (hsk1: "ready"; hsk2..hsk4: "coming_soon")
│   ├── SCHEMA_EXPANSION.md         # Hướng dẫn 3 bước nạp thêm đầu sách mới (data/books/<bookId>/) không cần sửa code
│   ├── lessons.json                # Metadata 11 bài học (L02 – L12: tiêu đề, tóm tắt, thống kê số lượng, defaultPinyinMode)
│   ├── vocabulary.json             # 372 mục từ vựng chuẩn hóa (0 trùng ID/Hán tự, có appearInLessons, variants, example, audio)
│   ├── grammar.json                # 39 chủ điểm ngữ pháp (công thức, giải thích Việt, scale, examples, usageNotes, commonMistakes)
│   ├── reading.json                # 22 bài hội thoại (L02_R01 – L12_R02: defaultPinyinMode, pdfPinyin, pinyin, meaningVi, 44 câu hỏi)
│   ├── exercises.json              # 33 bộ bài tập (matching, fill_blank, sentence_order, translation, multiple_choice)
│   ├── strokes.json                # Dữ liệu vector SVG Khải thư (strokes) & trục nét (medians) của 433 chữ Hán đơn
│   └── audio-manifest.json         # Từ điển ánh xạ 1.362 chuỗi tiếng Trung đã chuẩn hóa -> đường dẫn ./assets/audio/tts_*.mp3
│
└── js/
    ├── storage.js                  # Quản lý LocalStorage (hsk1_hub_*), SRS (>=3 lần đúng liên tiếp), Streak, Đa cấp độ, Sao lưu JSON
    ├── audio.js                    # Bộ phát MP3 tĩnh qua Blob URL cache, tốc độ 1.0x / 0.7x (preservesPitch), ghép âm câu tự đặt
    ├── router.js                   # Bộ điều hướng Hash (#/route?param=val), đồng bộ active trên Sidebar + Mobile Bottom Nav
    ├── pronunciation.js            # Bộ Luyện nói, thu âm đối chiếu (Shadowing) & chấm phát âm Pinyin/đồng âm qua Mic
    ├── vocabulary.js               # Phân hệ #/vocabulary: Lưới 372 từ, dải nút & chia nhóm Từ loại, tìm Pinyin không dấu, Modal chi tiết
    ├── flashcard.js                # Phân hệ #/flashcard: 6 chế độ học, lọc Từ loại, chọn gộp nhiều bài (CUSTOM), phím tắt 1-4 / R
    ├── grammar.js                  # Phân hệ #/grammar: 39 thẻ ngữ pháp, bật/tắt Pinyin & dịch nghĩa, bài tập áp dụng nhanh tại chỗ
    ├── writing.js                  # Phân hệ #/writing: Canvas Mễ tự cách (Chuột + Cảm ứng), 2 bố cục & 2 chế độ (Bút thuận Auto-Snap + Tự viết)
    ├── reading.js                  # Phân hệ #/reading: 22 hội thoại (defaultPinyinMode), phát cả bài, luyện nói từng câu, câu hỏi đọc hiểu
    ├── practice.js                 # Phân hệ #/practice: 6 dạng bài tập (Trắc nghiệm, Nối câu, Điền từ, Xếp câu, Dịch câu, Nghe hiểu MP3)
    ├── game.js                     # Phân hệ #/game: Đại dương Từ vựng (cảnh biển chuyển động đa tầng, ẩn 100% Pinyin, tự bung Fullscreen 100dvh trên Mobile)
    ├── notebook.js                 # Phân hệ #/notebook: 5 ngăn Sổ tay (Từ yêu thích, Ngữ pháp đã lưu, Câu tự đặt ghép âm, Câu làm sai, Ghi chú)
    ├── statistics.js               # Phân hệ #/statistics: KPI tổng quan, Trung tâm Ôn tập SRS, Biểu đồ 7 ngày, Tiến độ 11 bài, Sao lưu & Đặt lại
    └── main.js                     # Bootstrapper: Nạp courses.json + data, Dashboard 今日学习, Chọn bài tự do, Tap-to-Define, Spotlight Ctrl+K
```

---

## 3. Kiến trúc Không gian Tên JavaScript (`window.HSKHub`)

Toàn bộ các tệp JS viết theo mẫu IIFE `(function(window) { "use strict"; ... })(window);` và giao tiếp qua đối tượng toàn cục duy nhất `window.HSKHub` (thứ tự nạp thẻ `<script>` trong `index.html` là **bắt buộc** để đảm bảo phụ thuộc):

1. **`HSKHub.storage`** (`js/storage.js`):
   - `init()`, `readKey(k)`, `writeKey(k, v)`, `getSettings()`, `updateSettings(partial)`
   - `getMeta()`, `getActiveCourseId()`, `setActiveCourseId(cid)`, `getActiveBookId()`, `setActiveBookId(bid)`, `getActiveLessonForCourse(cid)`, `setLastActiveLesson(lid, cid)`
   - `recordStudyActivity(type, amount)`, `getSummaryStats()`, `getTodayKey()`
   - `getVocabEntry(vocabId)`, `recordVocabAnswer(vocabId, isCorrect)`, `setVocabManualStatus(vocabId, status)`
   - `isFavorite(category, id)`, `toggleFavorite(category, id)` (`category`: `"vocabulary"` | `"grammar"`)
   - `isGrammarCompleted(grammarId)`, `toggleGrammarCompleted(grammarId)`
   - `getReadingEntry(readingId)`, `setReadingCompleted(readingId, completed, quizScore, quizTotal)`
   - `recordExerciseAttempt(attempt)`, `addWrongAnswerLog(item)`, `removeWrongAnswerLog(logId)`
   - `getNotebook()`, `saveCustomSentence(data)`, `deleteCustomSentence(id)`, `savePersonalNote(data)`, `deletePersonalNote(id)`
   - `getDueReviewVocabIds()`, `exportBackupData()`, `importBackupData(jsonText)`, `resetAllProgress()`
2. **`HSKHub.audio`** (`js/audio.js`):
   - `loadManifest()`, `speak(text, triggerEl)`, `stop()`, `cleanForChineseSpeech(raw)`, `getClipCount()`
3. **`HSKHub.router`** (`js/router.js`):
   - `register(path, { titleVi, titleZh }, renderFn)`, `navigate(hash)`, `start()`, `getCurrentRoute()`
4. **Các phân hệ giao diện & tiện ích tương tác (đủ 10 đường dẫn SPA):**
   - `HSKHub.pronunciation` (`openCoachModal`, `gradePronunciation`, `cleanupActiveCapture`)
   - `HSKHub.vocabulary` (`renderVocabularyPage`, `openVocabDetailModal`, `stripPinyinTones`, `POS_GROUPS`, `matchesPosGroup`)
   - `HSKHub.flashcard` (`renderFlashcardPage`)
   - `HSKHub.grammar` (`renderGrammarPage`)
   - `HSKHub.writing` (`renderWritingPage`, `ensureStrokesLoaded`, `resetStrokesCache`)
   - `HSKHub.reading` (`renderReadingPage`, `stopSequentialPlayback`)
   - `HSKHub.practice` (`renderPracticePage`)
   - `HSKHub.game` (`renderGamePage`, `stopActiveGame`, `cleanMeaningForClue`)
   - `HSKHub.notebook` (`renderNotebookPage`)
   - `HSKHub.statistics` (`renderStatisticsPage`)
5. **`HSKHub.state` & `HSKHub.utils`** (`js/main.js`):
   - `HSKHub.state`: `{ loaded, courses, activeCourse, books, loadedBooks, activeBook, lessons, vocabulary, grammar, reading, exercises }`
   - `HSKHub.utils`: `{ escapeHtml, showToast, refreshTopbarStreak, refreshCourseAndLessonChrome, formatPinyinHtml, renderInteractiveChineseHtml, showWordPopover, closeWordPopover, formatLessonZhNumber, getLessonNumber, getActiveCourse, getVisibleBooks, getActiveBook, switchActiveBook, matchesLessonScope, describeLessonScope, renderLessonSelectOptionsHtml, renderLessonPillsHtml }`
   - Hàm toàn cục: `HSKHub.speak(text, btn)`, `HSKHub.switchCourse(courseId)`, `HSKHub.switchBook(bookId, rerender)`, `HSKHub.openBookPicker()`, `HSKHub.selectLessonFreely(lessonId, jumpRoute)`, `HSKHub.closeMobileSidebar()`

---

## 4. Hệ thống Thiết kế Giao diện & Chuẩn Di động (`Design System & Mobile UX`)

### 4.1. Bảng màu & Typography (`css/variables.css`)
- **Light Mode (`[data-theme="light"]`):**
  - Nền trang `--bg-app: #F7F2E8` (Giấy tuyên ngà) · Nền thẻ `--bg-surface: #FFFDF9` · Sidebar `--bg-sidebar: #EFE9DC`
  - Chữ chính `--text-primary: #262421` (Đen mực tàu) · Chữ phụ `--text-secondary: #5C564E`
  - Điểm nhấn chính `--accent-primary: #A83232` (Đỏ son ấn chương) · Điểm nhấn phụ `--accent-secondary: #B89558` (Vàng đồng)
- **Dark Mode (`[data-theme="dark"]`):**
  - Nền trang `#171614` · Nền thẻ `#22201D` · Đỏ son dịu `#D45B5B` · Vàng đồng sáng `#D1AE6C` (tất cả đạt độ tương phản WCAG AA `>= 4.5:1`).
- **Màu 5 thanh điệu Pinyin (`formatPinyinHtml` tách từng âm tiết kể cả từ ghép liền như `niúròu`, `gāotiě`):**
  - `--tone-1` (Đỏ son), `--tone-2` (Cam đồng), `--tone-3` (Xanh ngọc bích), `--tone-4` (Xanh chàm), `--tone-5` (Xám trung tính).
- **Font chữ:** `Be Vietnam Pro` (giao diện tiếng Việt), `Noto Sans SC` (văn bản tiếng Trung), `Noto Serif SC` (tiêu đề Hán tự lớn, con dấu, chữ mẫu ô luyện viết).

### 4.2. Kiến trúc Responsive & Ứng dụng Di động (`css/responsive.css`)
- **`<= 980px`:** Sidebar trái thu vào ngăn kéo trượt (`drawer`), bật `.sidebar-mobile-tools` chứa nút chỉnh **Tốc độ đọc (`1.0x / 0.7x`)** và **Màu thanh điệu**.
- **`<= 768px` (Trải nghiệm Mobile App):**
  - Hiển thị **Thanh điều hướng đáy cố định (`#mobile-bottom-nav`)** gồm 5 tab cốt lõi; `.main-content` có `padding-bottom: calc(84px + env(safe-area-inset-bottom))` để không bị che nội dung.
  - Mọi `.input-control` và `.select-control` bắt buộc giữ `font-size: 16px` để chặn lỗi Safari iOS tự phóng to khung nhìn khi gõ.
  - **Quy tắc chống vỡ/tràn ngang bắt buộc:** Mọi bố cục CSS Grid chứa dải cuộn ngang (`overflow-x: auto; flex-wrap: nowrap` như `.lesson-quick-pills`, `.mode-tabs`, `.writing-word-list`) **PHẢI** khai báo `grid-template-columns: minmax(0, 1fr)` (không dùng `1fr` trần) kèm `min-width: 0; max-width: 100%` trên thẻ cha.
- **`<= 640px`:** Tất cả Modal (`.spotlight-dialog`, `.detail-dialog`, `#lesson-picker-modal`) hiển thị dạng **Bottom-Sheet** trồi từ cạnh dưới lên (`border-radius: 20px 20px 0 0; max-height: 88dvh`).

---

## 5. Đặc tả Schema Dữ liệu, Hệ Tọa Độ Bút Thuận & `LocalStorage`

### 5.1. Kiến trúc Đa Đầu Sách (`data/books.json`), Chân Sidebar & Cửa sổ Lưới Chọn Đầu Sách
- **Tổ chức theo Từng Đầu sách (`Single-Active-Book Architecture` – Đã chốt với chủ dự án):**
  - Mọi bài học, từ vựng, ngữ pháp, hội thoại và bài tập đều được nạp từ `data/books.json` theo đầu sách đang được chọn (`activeBookId`). Khi chọn một đầu sách, toàn bộ bài học, số liệu thống kê và bộ lọc trên 10 phân hệ của web gói gọn riêng trong đầu sách đó.
  - Chỉ những đầu sách có `"status": "ready"` mới hiển thị (tự động ẩn các mục `"coming_soon"` để giao diện không có khung chờ rác).
  - **GHI NHỚ QUAN TRỌNG CẦN HỎI LẠI CHỦ DỰ ÁN:** Tên đầu sách `B01` hiện đặt tạm là **`"Tiếng Trung Nhập Môn – Quyển 1"`** (`中文入门 · 第一册`) theo chỉ định tạm thời của chủ dự án (`"tạm thời để là 2, sau này nhớ hỏi lại"`). **Khi thêm đầu sách mới hoặc chốt bản chính thức, AI Agent BẮT BUỘC phải hỏi lại chủ dự án để xác nhận tên chính thức của đầu sách số 1.**
- **Quy chuẩn Giao diện Chọn Đầu Sách (Phương án A – Bất biến từ chủ dự án):**
  1. **Dưới logo `MELODY` trên Sidebar:** Tuyệt đối **không** đặt danh sách nút đầu sách dưới logo để không làm vỡ bố cục khi số lượng sách tăng lên nhiều.
  2. **Chân Sidebar (`.sidebar-footer` -> `#sidebar-book-picker-btn`):** Không đặt tag `[HSK 1]` / `[Quyển 1]` cũ; chỉ hiển thị **tên bộ sách đang được chọn** và khi bấm vào sẽ mở cửa sổ `#book-picker-modal`.
  3. **Cửa sổ Lưới Chọn Đầu Sách (`#book-picker-modal` -> `.book-product-grid`):** Chia ở dạng lưới CSS Grid như trang trưng bày sản phẩm (`auto-fill` trên Desktop, `2 cột` trên Mobile), mỗi thẻ (`.book-product-card`) **CHỈ hiển thị đúng Số thứ tự (`1`, `2`, `3`...) + Tên đầu sách**, tuyệt đối không nhồi thêm chữ Hán, số từ, số bài, thanh tiến độ hay huy hiệu phụ.
- **Chọn bài tự do (Non-linear Study):** Trong phạm vi đầu sách đang chọn, người học có thể chọn `"ALL"` (tất cả bài trong quyển) hoặc nhảy tới bất kỳ `lessonId` nào (`L02`..`L12`) ở mọi nơi; trong Flashcard có thêm chế độ `"CUSTOM"` cho phép gộp nhiều bài không liền nhau.
- **Lấy số thứ tự bài:** Luôn gọi `HSKHub.utils.getLessonNumber(lessonId)` và `HSKHub.utils.formatLessonZhNumber(num)` (hỗ trợ `1..99`: `第一课`..`第九十九课`). **CẤM** viết `parseInt(id.replace("L", ""))` vì sẽ lỗi `NaN` khi mở rộng sang ID dạng `B02_L01`.

### 5.2. Quy tắc Hiển thị Pinyin Mặc định trong `data/reading.json` (Bất biến từ chủ dự án)
Mỗi bài đọc trong `data/reading.json` có trường `defaultPinyinMode`:
- `"full"` (`L02`, `L03`, `L04_R01`, `L05`): Mặc định hiện đầy đủ `line.pinyin`.
- `"partial"` (`L04_R02`, `L06` – `L10`): Mặc định **chỉ hiện Pinyin của từ mới** lưu trong `line.pdfPinyin` (chuỗi rỗng nếu câu không có từ mới cần chú thích).
- `"none"` (`L11`, `L12`): Mặc định **ẩn hoàn toàn Pinyin** để rèn đọc chữ Hán thuần.
- Bản dịch tiếng Việt (`line.meaningVi`) mặc định **ẩn** ở tất cả các bài, đi kèm nút bấm để người học chủ động bật/tắt toàn bộ `line.pinyin` và `line.meaningVi`.

### 5.3. Hệ Tọa Độ Vector Bút Thuận trong `data/strokes.json` (`js/writing.js`)
- Dữ liệu `strokes` (SVG path) và `medians` (mảng tọa độ trục nét) dùng hệ trục OpenType của *Make Me a Hanzi* (`1024 × 1024`, trục `Y` hướng lên từ đường cơ sở `900`):
  - Chuẩn hóa điểm `[x, y]` về không gian Canvas `[0..1] × [0..1]`:
    `x_norm = x / 1024` và `y_norm = (900 - y) / 1024`
  - Biến đổi hệ trục `CanvasRenderingContext2D` có kích thước `size`:
    `ctx.translate(0, size * (900 / 1024)); ctx.scale(size / 1024, -size / 1024);`
- **2 chế độ của `js/writing.js` (đã chốt với chủ dự án, không thay đổi cơ chế):**
  1. **`trace` (`Tập viết có mẫu`):** Tích hợp 100% kiểm tra đúng thứ tự nét & chiều kéo bút (`evaluateGuidedStroke`) + hiệu ứng nội suy mượt tự khớp vào nét chữ Khải thư chuẩn (`Path2D` Auto-Snap).
  2. **`recall` (`Tự viết nhớ từ`):** Ẩn mặt chữ, cho phép viết tự do mọi nét không chặn giữa chừng; khi bấm `✓ Kiểm tra từ` mới chạy thuật toán đối sánh đám mây điểm 2D đẳng hướng không phụ thuộc thứ tự nét (`evaluateFreehandWholeChar`) trên toàn bộ các chữ của từ.

### 5.4. Bảo toàn Khóa `LocalStorage` (`js/storage.js`)
- **Tiền tố khóa cố định:** `PREFIX = "hsk1_hub_"` (gồm `meta`, `vocabularyProgress`, `grammarProgress`, `readingProgress`, `exerciseHistory`, `reviewList`, `favorites`, `notebook`, `settings`, cùng `hsk1_hub_saved_writings` ở `writing.js` và `hsk1_hub_shark_game` ở `game.js`).
- **CẤM ĐỔI TÊN `PREFIX`** sang chuỗi khác dù web đã đổi tên thành `MELODY`, để không bao giờ làm mất dữ liệu học tập đã lưu trên trình duyệt của người dùng.
- **Quy tắc SRS bắt buộc:** Trong `recordVocabAnswer(vocabId, isCorrect)`, một từ **KHÔNG BAO GIỜ** được chuyển sang `"mastered"` chỉ sau 1 lần trả lời đúng — bắt buộc `correctStreak >= 3` mới đạt `"mastered"`; trả lời sai sẽ reset `correctStreak = 0`, tăng `wrongCount` và chuyển về `"review"`.

---

## 6. Trạng thái Hiện tại & Hướng Mở rộng Tương lai (`Roadmap`)

### 6.1. Toàn bộ 6 Giai đoạn Cốt lõi ĐÃ HOÀN THÀNH (`v1.0` – `?v=9`)
- [x] **Giai đoạn 1 (Dữ liệu & Âm thanh):** Trích xuất, rà lỗi chính tả và chuẩn hóa 100% JSON (`lessons`, `vocabulary` 372 từ, `grammar` 39 mục, `reading` 22 hội thoại, `exercises` 33 bộ, `strokes` 433 chữ) + tạo sẵn `1.362` tệp âm thanh `.mp3` tĩnh + `audio-manifest.json`.
- [x] **Giai đoạn 2 (Khung SPA & Trang chủ):** Thương hiệu **MELODY** + logo mèo nốt nhạc SVG, Hash Router, Light/Dark Mode, Trang chủ `今日学习`, Chọn bài học tự do, Spotlight `Ctrl + K`, Tap-to-Define Popover, tô màu 5 thanh điệu.
- [x] **Giai đoạn 3 (4 Phân hệ học tập nền tảng):**
  - `js/vocabulary.js` (`#/vocabulary`)
  - `js/flashcard.js` (`#/flashcard` – đủ 6 chế độ + chọn gộp nhiều bài + SRS)
  - `js/grammar.js` (`#/grammar` – 39 chủ điểm + bài tập nhanh tại chỗ)
  - `js/writing.js` (`#/writing` – 2 bố cục + 2 chế độ Bút thuận Auto-Snap & Tự viết nhớ từ)
- [x] **Giai đoạn 4 (3 Phân hệ thực hành & cá nhân hóa):**
  - `js/reading.js` (`#/reading` – 22 bài hội thoại tuân thủ `defaultPinyinMode` `full`/`partial`/`none`, phát liên tục toàn bài có tô sáng câu đang đọc, Tap-to-Define và 44 câu hỏi đọc hiểu)
  - `js/practice.js` (`#/practice` – đủ 6 dạng bài tập: `multiple_choice`, `matching`, `fill_blank`, `sentence_order`, `translation` kèm mảnh từ ghép hỗ trợ mobile, và `listening` sinh động từ kho MP3; tự lưu lịch sử & đẩy câu sai vào Sổ tay)
  - `js/notebook.js` (`#/notebook` – 5 ngăn: Từ yêu thích, Ngữ pháp đã lưu, Câu tự đặt có phát âm ghép MP3, Câu làm sai, Ghi chú riêng)
- [x] **Giai đoạn 5 & 6 (Thống kê, SRS, Mobile App UX & Kiểm thử đa thiết bị):**
  - `js/statistics.js` (`#/statistics` – 4 thẻ KPI, Trung tâm Ôn tập SRS, Biểu đồ hoạt động 7 ngày, Tiến độ 11 bài học, Lịch sử làm bài, Sao lưu/Khôi phục JSON và Đặt lại tiến độ có xác nhận kép)
  - Đã kiểm thử hoàn chỉnh trên cả Desktop `1280×800` và Điện thoại `375×812` (`0` lỗi Console, `0` lỗi mạng, `0` tràn ngang).

### 6.2. Hướng Mở rộng Tiếp theo (Khi có thêm tài liệu hoặc yêu cầu mới)
1. **Bổ sung các Đầu sách mới (`Quyển 2`, `Quyển 3`...) & Xác nhận lại tên `Quyển 1`:** Thực hiện theo 3 bước trong `data/SCHEMA_EXPANSION.md` (thêm JSON vào `data/books/b02/`... và đổi `"status": "ready"` trong `data/books.json`; bổ sung `.mp3` mới vào `assets/audio/` + `data/audio-manifest.json` và nét chữ mới vào `data/strokes.json`). **Lưu ý bắt buộc:** Nhớ hỏi lại chủ dự án tên chính thức của đầu sách `B01` (đang để tạm là `"Tiếng Trung Nhập Môn – Quyển 1"`).
2. **Mở rộng đề thi thử tổng hợp (Mock Test):** Có thể tạo phân hệ thi bấm giờ tổng hợp Nghe – Đọc dựa trên kho dữ liệu theo từng đầu sách hoặc gộp nhiều đầu sách.

---

## 7. Quy trình Kiểm thử & Checklist Bắt buộc Trước Khi Commit

Trước mỗi lần hoàn thành tính năng hoặc chạy `git commit`, AI Agent phải kiểm tra đủ 6 bước sau:

1. **Kiểm tra Bảo mật PDF:** Chạy `git status` / `git diff --cached --name-only` — đảm bảo **0 tệp `.pdf`** và **0 tệp trong `Tài liệu/`** xuất hiện trong staging.
2. **Tăng phiên bản Cache-Busting:** Đã tăng đồng bộ `?v=N` cho tất cả thẻ `<link>` CSS và `<script>` JS trong `index.html`.
3. **Kiểm tra Console & Mạng:** Mở trang trên máy chủ tĩnh (`python -m http.server 8123`), xác nhận `0` lỗi JavaScript Console và `0` lỗi HTTP `404`.
4. **Kiểm tra Responsive Điện thoại (`375×812` & `390×844`) và Desktop (`1280×800`):**
   - Không có thanh cuộn ngang toàn trang (`document.documentElement.scrollWidth <= window.innerWidth`).
   - Kiểm tra cả chế độ Sáng (Giấy ngà) và Tối (Đêm mực tàu).
5. **Kiểm tra Quy chuẩn Nhãn Giao diện:** Không sinh ra các chú thích ngoặc đơn thừa trên nút bấm/menu; không dùng emoji làm icon điều hướng; giao tiếp với người dùng 100% bằng **Tiếng Việt** rõ ràng, tự nhiên.
6. **Cập nhật `ARCHITECTURE.md` (và `README.md` nếu tính năng lớn ra mắt):** Đánh dấu `[x]` hạng mục vừa hoàn thành ở Mục 6, bổ sung tệp mới vào Mục 2 & Mục 3, cập nhật số `?v=N` hiện hành và ghi thêm 1 dòng vào Mục 8 bên dưới.

---

## 8. Nhật ký Thay đổi Kiến trúc (`Architecture Changelog`)

| Thời điểm / Phiên bản | Mã Commit | Tóm tắt thay đổi kiến trúc |
| :--- | :---: | :--- |
| **Giai đoạn 1 – 3 & `beta`** | `3a8204c` | Xây dựng kho dữ liệu JSON (11 bài, 372 từ, 39 ngữ pháp, 22 bài đọc, 33 bài tập, 433 chữ bút thuận) + 1.362 tệp MP3 tĩnh. Hoàn thành khung SPA **MELODY**, logo mèo nốt nhạc SVG, ẩn vĩnh viễn mọi trình xem PDF gốc, thiết lập chọn bài tự do & khung đa cấp độ `courses.json` (tự ẩn HSK 2–4 khi chưa có dữ liệu), hoàn thiện 4 phân hệ Từ vựng, Flashcard 6 chế độ, Ngữ pháp, Luyện viết Canvas. |
| **Bản `beta 1.1` (Mobile UI)** | `603d810` | Thiết lập giao diện chuẩn ứng dụng di động (`?v=8`): thêm `#mobile-bottom-nav` 5 tab cố định đáy, `.sidebar-mobile-tools` chỉnh tốc độ âm thanh & thanh điệu trên mobile, Modal dạng Bottom-Sheet, dải từ luyện viết vuốt ngang, khóa `minmax(0, 1fr)` triệt tiêu tràn ngang ở màn hình `375px`. |
| **Bản `beta 1.2` (`?v=12`)** | `e94114b` | Hoàn thiện toàn bộ 10 phân hệ SPA (`js/reading.js`, `js/practice.js`, `js/notebook.js`, `js/statistics.js`, `js/pronunciation.js`, `js/game.js`); thiết lập `ARCHITECTURE.md` + `AGENTS.md`; bổ sung dải nút lọc & chia nhóm Từ loại; tích hợp Luyện nói & chấm phát âm qua Mic; ra mắt trò chơi Đại dương Từ vựng ẩn 100% Pinyin gợi ý (chỉ hiện ô trống `_` để tự nhớ & gõ Pinyin đẩy lùi cá mập trên cả PC lẫn bàn phím ảo Mobile). |
| **Bản `beta 1.2.1` (`?v=17`)** | `beta 1.2.1` | Tái cấu trúc danh mục bài học theo từng **Đầu sách (`data/books.json`, tên tạm `B01`: `"Tiếng Trung Nhập Môn – Quyển 1"`)**; bỏ dải nút dưới logo `MELODY` & thay chân Sidebar bằng nút tên bộ sách đang chọn mở cửa sổ lưới **`#book-picker-modal`** (`.book-product-grid` tối giản chỉ hiện **Số thứ tự + Tên đầu sách**); nâng cấp đồ họa cảnh biển chuyển động đa tầng, lọc sạch chú thích ngoặc trong gợi ý cá mập và tự động bung **Toàn màn hình (`100vw × 100dvh`)** kèm bàn phím cảm ứng lớn cho Trò chơi Đại dương Từ vựng trên điện thoại. |
