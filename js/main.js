/* ==========================================================================
   MAIN.JS – Khởi tạo ứng dụng, Tải dữ liệu JSON, Phát âm MP3 tĩnh
   và Giao diện Dashboard 今日学习
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  /* Kho dữ liệu kiến thức nạp động theo Cấp độ (HSK 1, 2, 3, 4...) */
  HSKHub.state = {
    loaded: false,
    courses: [],
    activeCourse: null,
    lessons: [],
    vocabulary: [],
    grammar: [],
    reading: [],
    exercises: []
  };

  /** Chuyển số bài bất kỳ (1..99) sang chữ Hán chuẩn (第一课 .. 第九十九课) phục vụ mở rộng HSK 2, 3, 4 */
  function formatLessonZhNumber(num) {
    const n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return "课程";
    const digits = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
    if (n < 10) return `第${digits[n]}课`;
    if (n === 10) return "第十课";
    if (n < 20) return `第十${digits[n % 10]}课`;
    if (n < 100) {
      const tens = Math.floor(n / 10);
      const ones = n % 10;
      return `第${digits[tens]}十${ones > 0 ? digits[ones] : ""}课`;
    }
    return `第${n}课`;
  }

  /** Lấy số thứ tự bài học an toàn cho mọi định dạng ID (vd: L02, H2_L01, HSK3_L14) */
  function getLessonNumber(lessonIdOrObj) {
    if (!lessonIdOrObj) return "";
    if (typeof lessonIdOrObj === "object" && lessonIdOrObj.number != null) {
      return lessonIdOrObj.number;
    }
    const found = (HSKHub.state.lessons || []).find((l) => l.id === lessonIdOrObj);
    if (found && found.number != null) return found.number;
    const match = String(lessonIdOrObj).match(/(\d+)$/);
    return match ? parseInt(match[1], 10) : String(lessonIdOrObj);
  }

  /** Lấy thông tin cấp độ đang học hiện tại (HSK 1 / 2 / 3 / 4) */
  function getActiveCourse() {
    return (
      HSKHub.state.activeCourse || {
        id: "hsk1",
        code: "HSK 1",
        shortLabel: "HSK 1",
        titleVi: "HSK 1 · Nhập môn",
        titleZh: "入门级",
        status: "ready"
      }
    );
  }

  /* ========================================================================
     1. TIỆN ÍCH CHUNG (Escape HTML, Toast, Phát âm TTS, Giao diện Sáng/Tối)
     ======================================================================== */

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  /** Phát âm tiếng Trung thông qua bộ phát HTML5 Audio MP3 tĩnh (js/audio.js) */
  function speakChinese(text, triggerEl) {
    if (HSKHub.audio && typeof HSKHub.audio.speak === "function") {
      return HSKHub.audio.speak(text, triggerEl);
    }
  }

  /** Áp dụng chế độ Sáng (Giấy ngà) hoặc Tối (Đêm mực tàu) */
  function applyTheme(theme) {
    const mode = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", mode);
    const moon = document.getElementById("theme-icon-moon");
    const sun = document.getElementById("theme-icon-sun");
    if (moon && sun) {
      moon.style.display = mode === "dark" ? "none" : "block";
      sun.style.display = mode === "dark" ? "block" : "none";
    }
  }

  /** Nhận diện thanh điệu 1..5 của một âm tiết Pinyin có dấu */
  function detectSyllableTone(syl) {
    if (/[āēīōūǖĀĒĪŌŪǕ]/.test(syl)) return 1;
    if (/[áéíóúǘÁÉÍÓÚǗ]/.test(syl)) return 2;
    if (/[ǎěǐǒǔǚǍĚǏǑǓǙ]/.test(syl)) return 3;
    if (/[àèìòùǜÀÈÌÒÙǛ]/.test(syl)) return 4;
    return 5;
  }

  const PINYIN_VOWELS = "aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜAĀÁǍÀEĒÉĚÈIĪÍǏÌOŌÓǑÒUŪÚǓÙÜǕǗǙǛ";
  const PINYIN_SYLLABLE_RE = new RegExp(
    `(?:zh|ch|sh|Zh|Ch|Sh|[bpmfdtnlgkhjqxrzcsywBPMFDTNLGKHJQXRZCSYW])?[${PINYIN_VOWELS}]+(?:ng(?![${PINYIN_VOWELS}])|n(?![${PINYIN_VOWELS}])|r(?![${PINYIN_VOWELS}]))?`,
    "g"
  );

  /** Tô màu từng âm tiết Pinyin theo 5 thanh điệu (tách chuẩn cả từ ghép liền như niúròu, gāotiě, xiǎolóngbāo) */
  function formatPinyinHtml(pinyinStr) {
    const raw = String(pinyinStr == null ? "" : pinyinStr);
    if (!raw) return "";
    const settings = HSKHub.storage.getSettings();
    if (settings.toneColors === false) return escapeHtml(raw);

    return raw
      .split(/(\s+|[,.;?!，。；？！、/~—()'-]+)/)
      .map((tok) => {
        if (!tok || /^\s+$/.test(tok) || /^[,.;?!，。；？！、/~—()'-]+$/.test(tok)) {
          return escapeHtml(tok);
        }
        // Giữ nguyên từ viết tắt chữ in hoa như KTV, OK hoặc chữ số
        if (/^[A-Z0-9]+$/.test(tok)) {
          return escapeHtml(tok);
        }
        let result = "";
        let lastIdx = 0;
        PINYIN_SYLLABLE_RE.lastIndex = 0;
        let match;
        while ((match = PINYIN_SYLLABLE_RE.exec(tok)) !== null) {
          if (match.index > lastIdx) {
            result += escapeHtml(tok.slice(lastIdx, match.index));
          }
          const syl = match[0];
          const tone = detectSyllableTone(syl);
          result += `<span class="py-tone-${tone}">${escapeHtml(syl)}</span>`;
          lastIdx = match.index + syl.length;
        }
        if (lastIdx < tok.length) {
          result += escapeHtml(tok.slice(lastIdx));
        }
        return result || escapeHtml(tok);
      })
      .join("");
  }

  /* Bảng tra nhanh Hán tự -> Vocab Object để tách từ Tap-to-Define */
  let vocabLookupByHanzi = null;
  let maxVocabWordLen = 5;

  function buildVocabLookup() {
    vocabLookupByHanzi = new Map();
    maxVocabWordLen = 1;
    (HSKHub.state.vocabulary || []).forEach((w) => {
      vocabLookupByHanzi.set(w.hanzi, w);
      if (w.hanzi.length > maxVocabWordLen) maxVocabWordLen = w.hanzi.length;
      (w.variants || []).forEach((v) => {
        if (v.hanzi && !vocabLookupByHanzi.has(v.hanzi)) {
          vocabLookupByHanzi.set(v.hanzi, w);
          if (v.hanzi.length > maxVocabWordLen) maxVocabWordLen = v.hanzi.length;
        }
      });
    });
  }

  /** Biến câu tiếng Trung thành các từ bấm tra nghĩa trực tiếp (Tap-to-Define kiểu Du Chinese / Pleco) */
  function renderInteractiveChineseHtml(sentence) {
    const text = String(sentence == null ? "" : sentence);
    if (!text) return "";
    if (!vocabLookupByHanzi) buildVocabLookup();

    let out = "";
    let i = 0;
    while (i < text.length) {
      let matchedWord = null;
      let matchedSlice = "";
      const maxLen = Math.min(maxVocabWordLen, text.length - i);
      for (let len = maxLen; len >= 1; len--) {
        const sub = text.slice(i, i + len);
        if (/[\u4e00-\u9fff]/.test(sub) && vocabLookupByHanzi.has(sub)) {
          matchedWord = vocabLookupByHanzi.get(sub);
          matchedSlice = sub;
          break;
        }
      }
      if (matchedWord) {
        out += `<span class="tap-word" data-tap-vocab="${matchedWord.id}" title="Bấm để xem nghĩa từ ${escapeHtml(matchedSlice)}">${escapeHtml(matchedSlice)}</span>`;
        i += matchedSlice.length;
      } else {
        out += escapeHtml(text[i]);
        i++;
      }
    }
    return out;
  }

  /** Hiển thị thẻ Pop-up Từ điển nổi ngay cạnh từ vừa bấm */
  function showWordPopover(anchorEl, vocabId) {
    closeWordPopover();
    const word = HSKHub.state.vocabulary.find((v) => v.id === vocabId);
    if (!word) return;

    const pop = document.createElement("div");
    pop.className = "word-popover";
    pop.id = "active-word-popover";
    pop.innerHTML = `
      <div style="display:flex; align-items:baseline; justify-content:space-between; gap:0.5rem;">
        <div>
          <span style="font-family:var(--font-serif-zh); font-size:1.45rem; font-weight:700;">${escapeHtml(word.hanzi)}</span>
          <span style="margin-left:6px; font-size:0.95rem;">${formatPinyinHtml(word.pinyin)}</span>
        </div>
        <span class="badge badge-bronze">${escapeHtml(word.posLabelVi)}</span>
      </div>
      <div style="font-size:0.92rem; font-weight:600; color:var(--text-primary);">${escapeHtml(word.meaningVi)}</div>
      <div style="display:flex; gap:6px; margin-top:4px;">
        <button type="button" class="btn btn-primary btn-sm" id="pop-speak-btn" style="min-height:32px; padding:0.25rem 0.65rem;">Nghe</button>
        <a href="#/writing?lesson=${word.lessonId}&word=${word.id}" class="btn btn-bronze btn-sm" id="pop-write-btn" style="min-height:32px; padding:0.25rem 0.65rem;">Tập viết</a>
        <button type="button" class="btn btn-secondary btn-sm" id="pop-detail-btn" style="min-height:32px; padding:0.25rem 0.65rem;">Chi tiết</button>
      </div>
    `;
    document.body.appendChild(pop);

    const rect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 8;
    if (left + popRect.width > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popRect.width - 12);
    }
    if (top + popRect.height > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popRect.height - 8);
    }
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    pop.querySelector("#pop-speak-btn").addEventListener("click", () => speakChinese(word.hanzi));
    pop.querySelector("#pop-write-btn").addEventListener("click", closeWordPopover);
    pop.querySelector("#pop-detail-btn").addEventListener("click", () => {
      closeWordPopover();
      if (HSKHub.vocabulary && HSKHub.vocabulary.openVocabDetailModal) {
        HSKHub.vocabulary.openVocabDetailModal(word);
      }
    });
  }

  function closeWordPopover() {
    const existing = document.getElementById("active-word-popover");
    if (existing) existing.remove();
  }

  /** Cập nhật huy hiệu chuỗi ngày học (Streak) trên thanh Topbar */
  function refreshTopbarStreak() {
    const stats = HSKHub.storage.getSummaryStats();
    const el = document.getElementById("topbar-streak-text");
    if (el) {
      el.textContent = `Chuỗi ${stats.streakCurrent} ngày`;
    }
  }

  /** Cập nhật nhãn nút Chọn bài tự do trên thanh Topbar & Sidebar
   *  Lưu ý kiến trúc: Khi mới chỉ có 1 cấp độ có status === "ready" (hiện tại là HSK 1),
   *  thanh chuyển cấp độ HSK 2/3/4 sẽ tự động ẩn để giao diện gọn gàng. Khi sau này
   *  bật thêm cấp độ mới sang "ready" trong data/courses.json, thanh chọn cấp sẽ tự hiện!
   */
  function getReadyCourses() {
    return (HSKHub.state.courses || []).filter((c) => c.status === "ready");
  }

  function refreshCourseAndLessonChrome() {
    const course = getActiveCourse();
    const readyCourses = getReadyCourses();
    const hasMultipleReadyCourses = readyCourses.length > 1;
    const stats = HSKHub.storage.getSummaryStats();
    const activeLessonId = stats.lastActiveLesson;
    const lessonObj = (HSKHub.state.lessons || []).find((l) => l.id === activeLessonId);

    const pickerLabel = document.getElementById("quick-lesson-picker-label");
    if (pickerLabel) {
      const prefix = hasMultipleReadyCourses ? `${course.shortLabel || course.code} · ` : "";
      if (activeLessonId === "ALL") {
        pickerLabel.textContent = `${prefix}Tất cả bài`;
      } else if (lessonObj) {
        pickerLabel.textContent = `${prefix}Bài ${lessonObj.number}`;
      } else {
        pickerLabel.textContent = `${prefix}Chọn bài`;
      }
    }

    const footerRange = document.getElementById("sidebar-footer-range");
    const footerLevel = document.getElementById("sidebar-footer-level");
    if (footerRange) {
      const lessons = HSKHub.state.lessons || [];
      if (lessons.length > 0) {
        footerRange.textContent = `${course.titleZh} · Bài ${lessons[0].number} – ${lessons[lessons.length - 1].number}`;
      } else {
        footerRange.textContent = course.lessonRangeLabel || course.titleVi;
      }
    }
    if (footerLevel) {
      footerLevel.textContent = course.code;
    }

    const switcher = document.getElementById("sidebar-course-switcher");
    if (switcher) {
      if (!hasMultipleReadyCourses) {
        switcher.style.display = "none";
        switcher.innerHTML = "";
      } else {
        switcher.style.display = "grid";
        switcher.style.gridTemplateColumns = `repeat(${Math.min(4, readyCourses.length)}, 1fr)`;
        switcher.innerHTML = readyCourses
          .map((c) => {
            const isCurrent = c.id === course.id;
            return `<button type="button" class="level-chip ${isCurrent ? "is-active" : ""}" data-switch-course="${c.id}" title="${escapeHtml(c.titleVi)}">
              ${escapeHtml(c.shortLabel || c.code)}
            </button>`;
          })
          .join("");

        switcher.querySelectorAll("[data-switch-course]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cid = btn.getAttribute("data-switch-course");
            handleCourseSwitchRequest(cid);
          });
        });
      }
    }
  }

  HSKHub.utils = {
    escapeHtml,
    showToast,
    refreshTopbarStreak,
    refreshCourseAndLessonChrome,
    formatPinyinHtml,
    renderInteractiveChineseHtml,
    showWordPopover,
    closeWordPopover,
    formatLessonZhNumber,
    getLessonNumber,
    getActiveCourse
  };

  /* ========================================================================
     2. ĐIỀU KHIỂN SIDEBAR DI ĐỘNG
     ======================================================================== */

  function openMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const btn = document.getElementById("mobile-menu-btn");
    if (sidebar) sidebar.classList.add("is-open");
    if (backdrop) backdrop.classList.add("is-open");
    if (btn) btn.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const btn = document.getElementById("mobile-menu-btn");
    if (sidebar) sidebar.classList.remove("is-open");
    if (backdrop) backdrop.classList.remove("is-open");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  /* ========================================================================
     3. TẢI DỮ LIỆU KIẾN THỨC ĐA CẤP ĐỘ TỪ ./data/courses.json (HSK 1, 2, 3, 4)
     ======================================================================== */

  async function loadCoursesRegistry() {
    try {
      const res = await fetch("./data/courses.json");
      if (!res.ok) throw new Error("Fallback default hsk1");
      const doc = await res.json();
      HSKHub.state.courses = Array.isArray(doc.courses) ? doc.courses : [];
    } catch (_) {
      HSKHub.state.courses = [
        {
          id: "hsk1",
          code: "HSK 1",
          shortLabel: "HSK 1",
          titleVi: "HSK 1 · Nhập môn",
          titleZh: "入门级",
          status: "ready",
          dataFiles: {
            lessons: "./data/lessons.json",
            vocabulary: "./data/vocabulary.json",
            grammar: "./data/grammar.json",
            reading: "./data/reading.json",
            exercises: "./data/exercises.json",
            strokes: "./data/strokes.json"
          }
        }
      ];
    }
  }

  async function loadCourseKnowledgeData(courseId) {
    if (!HSKHub.state.courses.length) {
      await loadCoursesRegistry();
    }
    let course = HSKHub.state.courses.find((c) => c.id === courseId && c.status === "ready");
    if (!course) {
      course = HSKHub.state.courses.find((c) => c.status === "ready") || HSKHub.state.courses[0];
    }

    const files = course.dataFiles;
    const endpoints = [
      files.lessons,
      files.vocabulary,
      files.grammar,
      files.reading,
      files.exercises
    ];

    const responses = await Promise.all(
      endpoints.map((url) =>
        fetch(url).then((res) => {
          if (!res.ok) throw new Error(`Không tải được ${url} (HTTP ${res.status})`);
          return res.json();
        })
      )
    );

    HSKHub.state.activeCourse = course;
    HSKHub.state.lessons = responses[0].lessons || [];
    HSKHub.state.vocabulary = responses[1].items || [];
    HSKHub.state.grammar = responses[2].items || [];
    HSKHub.state.reading = responses[3].items || [];
    HSKHub.state.exercises = responses[4].items || [];
    HSKHub.state.loaded = true;
    vocabLookupByHanzi = null; // Tạo lại bảng tra nhanh từ điển cho cấp độ mới

    // Đảm bảo bài đang chọn hợp lệ với cấp độ hiện tại (hoặc chế độ ALL tự do)
    const savedLesson = HSKHub.storage.getActiveLessonForCourse(course.id);
    const validLesson =
      savedLesson === "ALL" || HSKHub.state.lessons.some((l) => l.id === savedLesson);
    if (!validLesson && HSKHub.state.lessons[0]) {
      HSKHub.storage.setLastActiveLesson(HSKHub.state.lessons[0].id, course.id);
    }
  }

  async function handleCourseSwitchRequest(courseId) {
    const target = HSKHub.state.courses.find((c) => c.id === courseId);
    if (!target) return;
    if (target.status !== "ready") {
      showToast(
        `${target.code} đã được dựng sẵn khung dữ liệu mở rộng (${target.dataFiles.lessons}). Chỉ cần nạp file JSON và bật status "ready" là học được ngay!`
      );
      return;
    }
    if (HSKHub.state.activeCourse && HSKHub.state.activeCourse.id === target.id) return;

    try {
      await loadCourseKnowledgeData(target.id);
      HSKHub.storage.setActiveCourseId(target.id);
      if (HSKHub.writing && typeof HSKHub.writing.resetStrokesCache === "function") {
        HSKHub.writing.resetStrokesCache();
      }
      refreshCourseAndLessonChrome();
      showToast(`Đã chuyển sang cấp độ ${target.titleVi}!`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) {
      showToast(`Chưa thể nạp dữ liệu ${target.code}: ${err.message}`);
    }
  }

  /** Nhảy tự do tới bất kỳ bài học nào (hoặc ALL = Học tự do tất cả bài) */
  function selectLessonFreely(lessonId, jumpRoute) {
    const course = getActiveCourse();
    HSKHub.storage.setLastActiveLesson(lessonId, course.id);
    refreshCourseAndLessonChrome();

    const cur = HSKHub.router.getCurrentRoute();
    const targetPath = jumpRoute || cur.path || "/dashboard";

    if (targetPath === "/dashboard") {
      if (cur.path === "/dashboard") {
        const container = document.getElementById("app-view");
        if (container) renderDashboard(container);
      } else {
        HSKHub.router.navigate("#/dashboard");
      }
      return;
    }

    const modulesSupportingLesson = ["/vocabulary", "/flashcard", "/grammar", "/writing", "/reading", "/practice"];
    if (modulesSupportingLesson.includes(targetPath)) {
      const targetHash = `#${targetPath}?lesson=${encodeURIComponent(lessonId)}`;
      if (window.location.hash === targetHash) {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      } else {
        HSKHub.router.navigate(targetHash);
      }
    } else {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }

  /* ========================================================================
     4. GIAO DIỆN DASHBOARD – TRANG CHỦ (今日学习)
     ======================================================================== */

  function getGreetingByHour() {
    const h = new Date().getHours();
    if (h < 11) return { zh: "早上好", vi: "Chào buổi sáng" };
    if (h < 13) return { zh: "中午好", vi: "Chào buổi trưa" };
    if (h < 18) return { zh: "下午好", vi: "Chào buổi chiều" };
    return { zh: "晚上好", vi: "Chào buổi tối" };
  }

  function formatCurrentDateVi() {
    const now = new Date();
    const weekdays = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const zhWeekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
    const d = now.getDate();
    const m = now.getMonth() + 1;
    const y = now.getFullYear();
    return `${weekdays[now.getDay()]}, ngày ${d} tháng ${m} năm ${y} · ${y}年${m}月${d}号 ${zhWeekdays[now.getDay()]}`;
  }

  function renderDashboard(container) {
    const stats = HSKHub.storage.getSummaryStats();
    const course = getActiveCourse();
    const greeting = getGreetingByHour();
    const totalLessons = HSKHub.state.lessons.length;
    const totalVocab = HSKHub.state.vocabulary.length;
    const totalGrammar = HSKHub.state.grammar.length;
    const totalReading = HSKHub.state.reading.length;

    const isFreeAllMode = stats.lastActiveLesson === "ALL";
    const activeLesson = isFreeAllMode
      ? null
      : HSKHub.state.lessons.find((l) => l.id === stats.lastActiveLesson) || HSKHub.state.lessons[0];

    const scopeParam = isFreeAllMode || !activeLesson ? "ALL" : activeLesson.id;
    const scopeShortLabel = isFreeAllMode || !activeLesson ? "Tất cả bài" : `Bài ${activeLesson.number}`;

    const goalPct = Math.min(100, Math.round((stats.todayWordsStudied / stats.dailyGoalWords) * 100));
    const goalOptions = [5, 10, 15, 20];

    const modules = [
      {
        route: `#/vocabulary?lesson=${scopeParam}`,
        zh: "词汇",
        title: "Từ vựng",
        desc: `${totalVocab} từ vựng chuẩn hóa, tìm kiếm Hán tự, Pinyin, nghĩa & phát âm.`,
        icon: `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>`
      },
      {
        route: `#/flashcard?lesson=${scopeParam}`,
        zh: "闪卡",
        title: "Flashcard & 6 Chế độ",
        desc: "Lật thẻ, nhận diện nghĩa, nhớ Hán tự, chọn Pinyin, nghe & gõ chữ.",
        icon: `<rect x="2" y="6" width="16" height="12" rx="2"></rect><path d="M6 2h14a2 2 0 0 1 2 2v10"></path>`
      },
      {
        route: `#/grammar?lesson=${scopeParam}`,
        zh: "语法",
        title: "Ngữ pháp",
        desc: `${totalGrammar} chủ điểm công thức, câu mẫu khẳng định/phủ định & bài tập áp dụng nhanh.`,
        icon: `<polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline>`
      },
      {
        route: `#/writing?lesson=${scopeParam}`,
        zh: "汉字",
        title: "Luyện viết Hán tự",
        desc: "Ô Mễ tự cách, chấm bút thuận tự khớp nét Khải thư & tự viết nhớ từ.",
        icon: `<path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path>`
      },
      {
        route: `#/reading?lesson=${scopeParam}`,
        zh: "阅读对话",
        title: "Luyện đọc Hội thoại",
        desc: `${totalReading} bài hội thoại theo tiến độ giáo trình kèm nút bật/tắt Pinyin & Dịch nghĩa.`,
        icon: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>`
      },
      {
        route: `#/practice?lesson=${scopeParam}`,
        zh: "综合练习",
        title: "Luyện tập củng cố",
        desc: `${HSKHub.state.exercises.length} bài tập nối câu, điền khuyết, xếp câu & dịch Việt–Trung.`,
        icon: `<path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>`
      },
      {
        route: "#/notebook",
        zh: "个人笔记",
        title: "Sổ tay cá nhân",
        desc: "Lưu từ yêu thích, mẫu câu tự đặt, ghi chú riêng & danh sách câu làm sai.",
        icon: `<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>`
      },
      {
        route: "#/statistics",
        zh: "学习统计",
        title: "Thống kê & Sao lưu",
        desc: "Theo dõi tỷ lệ thuộc từ, chuỗi ngày học và xuất/nhập file JSON tiến độ.",
        icon: `<line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line>`
      }
    ];

    container.innerHTML = `
      <div class="dashboard-stack">
        <!-- KHU VỰC NỔI BẬT: 今日学习 (HỌC TẬP HÔM NAY – TỰ CHỌN BÀI KHÔNG BẮT BUỘC THỨ TỰ) -->
        <section class="hero-today" aria-labelledby="hero-today-heading">
          <div class="hero-watermark" aria-hidden="true">学</div>

          <div class="hero-left">
            <div class="hero-greeting-meta">
              <span class="seal-tag">今日学习</span>
              <span class="hero-date">${escapeHtml(formatCurrentDateVi())}</span>
            </div>

            <h2 class="hero-heading" id="hero-today-heading">
              <span class="hero-heading-zh">${escapeHtml(greeting.zh)}！</span>
              <span>${escapeHtml(greeting.vi)}</span>
            </h2>

            <div class="hero-lesson-picker-row" style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap; margin: 0.25rem 0;">
              <label for="hero-free-lesson-select" style="font-size:0.88rem; font-weight:700; color:var(--text-secondary);">
                Bài học:
              </label>
              <select id="hero-free-lesson-select" class="select-control hero-lesson-select" style="width:auto; min-width:240px; font-weight:600;">
                <option value="ALL" ${isFreeAllMode ? "selected" : ""}>Tất cả ${totalLessons} bài</option>
                ${HSKHub.state.lessons
                  .map(
                    (l) =>
                      `<option value="${l.id}" ${!isFreeAllMode && activeLesson && activeLesson.id === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)} – ${escapeHtml(l.titleVi)}</option>`
                  )
                  .join("")}
              </select>
            </div>

            <p class="hero-desc">
              ${
                isFreeAllMode || !activeLesson
                  ? `Tổng hợp toàn bộ <strong>${totalLessons} bài học</strong> · ${totalVocab} từ vựng, ${totalGrammar} chủ điểm ngữ pháp và ${totalReading} bài hội thoại.`
                  : `<strong>${formatLessonZhNumber(activeLesson.number)} · ${escapeHtml(activeLesson.titleZh)}</strong> — ${escapeHtml(activeLesson.titleVi)}. ${escapeHtml(activeLesson.summaryVi)}`
              }
            </p>

            <div class="hero-actions">
              <a href="#/vocabulary?lesson=${scopeParam}" class="btn btn-primary">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <polygon points="5 3 19 12 5 21 5 3"></polygon>
                </svg>
                <span>Từ vựng</span>
              </a>

              <a href="#/flashcard?lesson=${scopeParam}" class="btn btn-bronze">
                <span>Flashcard</span>
              </a>

              <a href="#/writing?lesson=${scopeParam}" class="btn btn-secondary">
                <span>Luyện viết</span>
              </a>

              <a href="#/grammar?lesson=${scopeParam}" class="btn btn-secondary">
                <span>Ngữ pháp</span>
              </a>
            </div>
          </div>

          <div class="today-focus-box">
            <div class="today-focus-header">
              <span class="today-focus-title">每日目标 · Mục tiêu hôm nay</span>
              <span class="badge badge-cinnabar">Chuỗi ${stats.streakCurrent} ngày</span>
            </div>

            <div>
              <div class="goal-stats-row">
                <span>Từ vựng học trong ngày</span>
                <span><strong class="goal-number">${stats.todayWordsStudied}</strong> / ${stats.dailyGoalWords} từ (${goalPct}%)</span>
              </div>
              <div class="progress-track" role="progressbar" aria-valuenow="${goalPct}" aria-valuemin="0" aria-valuemax="100">
                <div class="progress-fill" style="width: ${goalPct}%;"></div>
              </div>
            </div>

            <div class="goal-selector-row">
              <span>Đặt định mức ngày:</span>
              <div class="goal-pills" role="group" aria-label="Chọn số từ mục tiêu mỗi ngày">
                ${goalOptions
                  .map(
                    (g) => `
                  <button type="button" class="goal-pill ${stats.dailyGoalWords === g ? "is-active" : ""}" data-set-goal="${g}">
                    ${g} từ
                  </button>`
                  )
                  .join("")}
              </div>
            </div>
          </div>
        </section>

        <!-- THỐNG KÊ TIẾN ĐỘ TỔNG QUAN -->
        <section aria-label="Thống kê tiến độ tổng quan">
          <div class="stats-grid">
            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Từ vựng đã học</span>
                <span class="stat-hanzi-badge" aria-hidden="true">词</span>
              </div>
              <div class="stat-value">${stats.learnedWords} <span class="stat-total">/ ${totalVocab}</span></div>
              <div class="stat-caption">Đã thuộc vững: <strong>${stats.masteredWords}</strong> từ</div>
            </div>

            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Chủ điểm ngữ pháp</span>
                <span class="stat-hanzi-badge" aria-hidden="true">法</span>
              </div>
              <div class="stat-value">${stats.completedGrammar} <span class="stat-total">/ ${totalGrammar}</span></div>
              <div class="stat-caption">Phân bổ từ Bài 2 đến Bài 12</div>
            </div>

            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Hội thoại đọc hiểu</span>
                <span class="stat-hanzi-badge" aria-hidden="true">读</span>
              </div>
              <div class="stat-value">${stats.completedReading} <span class="stat-total">/ ${totalReading}</span></div>
              <div class="stat-caption">2 hội thoại thực tế mỗi bài</div>
            </div>

            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Kiến thức cần ôn</span>
                <span class="stat-hanzi-badge" aria-hidden="true">温</span>
              </div>
              <div class="stat-value">${stats.reviewQueueCount}</div>
              <div class="stat-caption">Lặp lại ngắt quãng (SRS) & câu sai</div>
            </div>
          </div>
        </section>

        <!-- LỐI TẮT ĐẾN CÁC PHÂN HỆ -->
        <section aria-labelledby="shortcuts-heading">
          <div class="section-header">
            <div class="section-title-group">
              <h2 class="section-title" id="shortcuts-heading">Phân hệ học tập</h2>
              <span class="section-title-zh">学习模块</span>
            </div>
          </div>

          <div class="modules-grid">
            ${modules
              .map(
                (m) => `
              <a href="${m.route}" class="book-card book-card--interactive module-shortcut">
                <div class="module-shortcut-head">
                  <div class="module-icon-box">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${m.icon}</svg>
                  </div>
                  <span class="module-zh">${m.zh}</span>
                </div>
                <div>
                  <div class="module-title">${escapeHtml(m.title)}</div>
                  <p class="module-desc">${escapeHtml(m.desc)}</p>
                </div>
              </a>`
              )
              .join("")}
          </div>
        </section>

        <!-- ÔN TẬP HÔM NAY & BÀI LUYỆN TẬP GẦN ĐÂY -->
        <section class="two-col-grid" aria-label="Ôn tập và hoạt động gần đây">
          <div class="book-card">
            <div class="section-header">
              <div class="section-title-group">
                <h3 class="section-title">Kiến thức cần ôn tập</h3>
                <span class="section-title-zh">待复习</span>
              </div>
              <span class="badge ${stats.reviewQueueCount > 0 ? "badge-warning" : "badge-jade"}">
                ${stats.reviewQueueCount > 0 ? `${stats.reviewQueueCount} mục cần ôn` : "Đã sạch hàng đợi"}
              </span>
            </div>

            <div class="empty-state-box">
              ${
                stats.reviewQueueCount > 0
                  ? `<p>Bạn có <strong>${stats.reviewQueueCount}</strong> mục từ vựng / câu sai đang chờ ôn tập lại theo lịch SRS.</p>
                     <a href="#/flashcard" class="btn btn-primary btn-sm">Vào ôn tập ngay</a>`
                  : `<p>Hiện chưa có từ vựng hay câu trả lời sai nào đến hạn ôn tập.</p>
                     <p style="font-size: 0.82rem; color: var(--text-muted);">Khi bạn học từ mới hoặc làm bài tập, hệ thống sẽ tự động lên lịch ôn tại đây.</p>`
              }
            </div>
          </div>

          <div class="book-card">
            <div class="section-header">
              <div class="section-title-group">
                <h3 class="section-title">Bài luyện tập gần đây</h3>
                <span class="section-title-zh">最近练习</span>
              </div>
              <span class="badge badge-bronze">${stats.totalExercisesDone} lượt làm bài</span>
            </div>

            ${
              stats.recentExercises.length > 0
                ? `<div class="sample-preview-list">
                    ${stats.recentExercises
                      .map(
                        (item) => `
                      <div class="sample-item-row">
                        <span><strong>${escapeHtml(item.lessonId)}</strong> · Bài tập ${escapeHtml(item.exerciseId)}</span>
                        <span class="badge badge-jade">${item.score}/${item.total} điểm</span>
                      </div>`
                      )
                      .join("")}
                   </div>`
                : `<div class="empty-state-box">
                     <p>Bạn chưa thực hiện bài luyện tập nào.</p>
                     <a href="#/practice?lesson=${scopeParam}" class="btn btn-secondary btn-sm">Xem ${HSKHub.state.exercises.length} bài luyện tập</a>
                   </div>`
            }
          </div>
        </section>

        <!-- DANH MỤC BÀI HỌC -->
        <section aria-labelledby="lessons-roadmap-heading">
          <div class="section-header">
            <div class="section-title-group">
              <h2 class="section-title" id="lessons-roadmap-heading">Danh mục ${totalLessons} bài học</h2>
              <span class="section-title-zh">课程目录</span>
            </div>
          </div>

          <div class="lessons-grid">
            ${HSKHub.state.lessons
              .map((lesson) => {
                const isCurrent = !isFreeAllMode && activeLesson && lesson.id === activeLesson.id;
                const pinyinBadge =
                  lesson.defaultPinyinMode === "none"
                    ? "Hội thoại ẩn Pinyin"
                    : lesson.defaultPinyinMode === "partial" || lesson.defaultPinyinMode === "mixed"
                    ? "Pinyin từ mới"
                    : "Đầy đủ Pinyin";
                return `
                  <article class="book-card lesson-card ${isCurrent ? "book-card--accent-left" : ""}">
                    <div>
                      <div class="lesson-card-header">
                        <span class="lesson-num-badge">${formatLessonZhNumber(lesson.number)} · Bài ${lesson.number}</span>
                        <span class="badge ${isCurrent ? "badge-cinnabar" : "badge-bronze"}">
                          ${isCurrent ? "Đang ghim học" : pinyinBadge}
                        </span>
                      </div>

                      <h3 class="lesson-title-zh">${escapeHtml(lesson.titleZh)}</h3>
                      <div class="lesson-title-pinyin">${escapeHtml(lesson.titlePinyin)}</div>
                      <div class="lesson-title-vi">${escapeHtml(lesson.titleVi)}</div>
                      <p class="lesson-summary" style="margin-top: 0.5rem;">${escapeHtml(lesson.summaryVi)}</p>
                    </div>

                    <div>
                      <div class="lesson-counts-row">
                        <span class="lesson-count-chip"><strong>${lesson.counts.vocabulary}</strong> từ</span>
                        <span class="lesson-count-chip"><strong>${lesson.counts.grammar}</strong> ngữ pháp</span>
                        <span class="lesson-count-chip"><strong>${lesson.counts.dialogues}</strong> hội thoại</span>
                        <span class="lesson-count-chip"><strong>${lesson.counts.exercises}</strong> bài tập</span>
                      </div>

                      <div class="lesson-card-actions" style="margin-top: 0.85rem; flex-wrap:wrap;">
                        <a href="#/vocabulary?lesson=${lesson.id}" class="btn btn-primary btn-sm" data-quick-save-lesson="${lesson.id}">
                          Từ vựng
                        </a>
                        <a href="#/flashcard?lesson=${lesson.id}" class="btn btn-bronze btn-sm" data-quick-save-lesson="${lesson.id}">
                          Flashcard
                        </a>
                        <a href="#/grammar?lesson=${lesson.id}" class="btn btn-secondary btn-sm" data-quick-save-lesson="${lesson.id}">
                          Ngữ pháp
                        </a>
                        <a href="#/writing?lesson=${lesson.id}" class="btn btn-secondary btn-sm" data-quick-save-lesson="${lesson.id}">
                          Viết
                        </a>
                        <button type="button" class="btn btn-icon btn-sm" data-speak="${escapeHtml(lesson.titleZh)}" aria-label="Nghe phát âm tiêu đề ${escapeHtml(lesson.titleZh)}" title="Nghe đọc tiêu đề">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </article>`;
              })
              .join("")}
          </div>
        </section>
      </div>
    `;

    // Chọn bài tự do ngay từ hộp select trên Hero
    const heroLessonSelect = container.querySelector("#hero-free-lesson-select");
    if (heroLessonSelect) {
      heroLessonSelect.addEventListener("change", () => {
        const lid = heroLessonSelect.value;
        HSKHub.storage.setLastActiveLesson(lid, course.id);
        refreshCourseAndLessonChrome();
        if (lid === "ALL") {
          showToast(`Đã chọn tất cả ${totalLessons} bài.`);
        } else {
          const found = HSKHub.state.lessons.find((l) => l.id === lid);
          showToast(`Đã chọn Bài ${found ? found.number : lid}: ${found ? found.titleZh : ""}`);
        }
        renderDashboard(container);
      });
    }

    container.querySelectorAll("[data-quick-save-lesson]").forEach((link) => {
      link.addEventListener("click", () => {
        const lid = link.getAttribute("data-quick-save-lesson");
        HSKHub.storage.setLastActiveLesson(lid, course.id);
        refreshCourseAndLessonChrome();
      });
    });

    // Gắn sự kiện tương tác trên Dashboard
    container.querySelectorAll("[data-set-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goal = Number(btn.getAttribute("data-set-goal"));
        HSKHub.storage.updateSettings({ dailyGoalWords: goal });
        showToast(`Đã cập nhật mục tiêu hằng ngày: ${goal} từ vựng.`);
        renderDashboard(container);
      });
    });

    bindCommonActionButtons(container);
  }

  /* ========================================================================
     5. CÁC PHÂN HỆ ĐANG TRIỂN KHAI (KÈM XEM TRƯỚC DỮ LIỆU THẬT)
     ======================================================================== */

  function renderStagePreview(container, config, query) {
    const activeId = (query && query.lesson) || HSKHub.storage.getSummaryStats().lastActiveLesson || "L02";
    const lesson = HSKHub.state.lessons.find((l) => l.id === activeId) || HSKHub.state.lessons[0];

    let sampleHtml = "";
    if (config.sampleType === "vocab") {
      const words = HSKHub.state.vocabulary.filter((v) => v.appearInLessons.includes(lesson.id)).slice(0, 6);
      sampleHtml = `
        <div class="sample-preview-list">
          ${words
            .map(
              (w) => `
            <div class="sample-item-row">
              <div>
                <span class="sample-hanzi">${escapeHtml(w.hanzi)}</span>
                <span class="sample-pinyin">${escapeHtml(w.pinyin)}</span>
                <span class="badge badge-bronze" style="margin-left: 0.4rem;">${escapeHtml(w.posLabelVi)}</span>
                <div class="sample-meaning">${escapeHtml(w.meaningVi)}</div>
              </div>
              <button type="button" class="btn btn-icon btn-sm" data-speak="${escapeHtml(w.hanzi)}" aria-label="Phát âm ${escapeHtml(w.hanzi)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                </svg>
              </button>
            </div>`
            )
            .join("")}
        </div>`;
    } else if (config.sampleType === "reading") {
      const dlg = HSKHub.state.reading.find((r) => r.lessonId === lesson.id) || HSKHub.state.reading[0];
      const showPyDefault = dlg.defaultPinyinMode !== "none";
      sampleHtml = `
        <div class="sample-preview-list">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
            <span class="badge badge-cinnabar">${escapeHtml(dlg.titleZh)}</span>
            <button type="button" class="btn btn-secondary btn-sm" id="preview-toggle-py">
              ${showPyDefault ? "Hiện đầy đủ Pinyin & Dịch nghĩa" : "Hiện Pinyin & Dịch nghĩa"}
            </button>
          </div>
          ${dlg.lines
            .slice(0, 4)
            .map(
              (ln) => `
            <div class="sample-item-row" data-line-row>
              <div>
                <div><strong>${escapeHtml(ln.speakerZh)}：</strong><span class="sample-hanzi" style="font-size: 1.1rem;">${escapeHtml(ln.hanzi)}</span></div>
                <div class="sample-pinyin" data-py-default style="margin-left: 0; ${dlg.defaultPinyinMode === "none" ? "display:none;" : ""}">
                  ${escapeHtml(dlg.defaultPinyinMode === "partial" ? ln.pdfPinyin : ln.pinyin)}
                </div>
                <div class="sample-pinyin" data-py-full style="margin-left: 0; display: none;">${escapeHtml(ln.pinyin)}</div>
                <div class="sample-meaning" data-vi-full style="display: none;">${escapeHtml(ln.meaningVi)}</div>
              </div>
              <button type="button" class="btn btn-icon btn-sm" data-speak="${escapeHtml(ln.hanzi)}" aria-label="Nghe câu thoại">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                </svg>
              </button>
            </div>`
            )
            .join("")}
        </div>`;
    } else if (config.sampleType === "backup") {
      sampleHtml = `
        <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; justify-content: center; margin-top: 0.5rem;">
          <button type="button" class="btn btn-primary" id="btn-export-backup">Xuất file JSON sao lưu</button>
          <button type="button" class="btn btn-secondary" id="btn-import-backup">Nhập file JSON khôi phục</button>
        </div>`;
    }

    container.innerHTML = `
      <div class="book-card stage-placeholder">
        <div class="stage-char-circle" aria-hidden="true">${config.charZh}</div>
        <span class="badge badge-bronze">${escapeHtml(config.phaseLabel)}</span>
        <h2 style="font-size: 1.45rem;">${escapeHtml(config.titleVi)} · <span style="font-family: var(--font-serif-zh); color: var(--accent-primary);">${escapeHtml(config.titleZh)}</span></h2>
        <p style="color: var(--text-secondary); max-width: 60ch;">
          ${escapeHtml(config.description)}
        </p>
        ${sampleHtml}
        <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; justify-content: center; margin-top: 0.75rem;">
          <a href="#/dashboard" class="btn btn-secondary">Về Trang chủ 今日学习</a>
        </div>
      </div>
    `;

    const toggleBtn = container.querySelector("#preview-toggle-py");
    if (toggleBtn) {
      let revealed = false;
      toggleBtn.addEventListener("click", () => {
        revealed = !revealed;
        container.querySelectorAll("[data-py-default]").forEach((el) => {
          el.style.display = revealed ? "none" : dlgDefaultDisplay(lesson);
        });
        container.querySelectorAll("[data-py-full], [data-vi-full]").forEach((el) => {
          el.style.display = revealed ? "block" : "none";
        });
        toggleBtn.textContent = revealed ? "Trở về chế độ Pinyin mặc định" : "Hiện đầy đủ Pinyin & Dịch nghĩa";
      });
    }

    const exportBtn = container.querySelector("#btn-export-backup");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const jsonStr = HSKHub.storage.exportBackupData();
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `melody-learning-backup-${HSKHub.storage.getTodayKey()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Đã tải xuống file JSON sao lưu tiến độ cá nhân.");
      });
    }

    const importBtn = container.querySelector("#btn-import-backup");
    if (importBtn) {
      importBtn.addEventListener("click", () => {
        const fileInput = document.getElementById("import-backup-input");
        if (fileInput) fileInput.click();
      });
    }

    bindCommonActionButtons(container);
  }

  function dlgDefaultDisplay(lesson) {
    return lesson.defaultPinyinMode === "none" ? "none" : "block";
  }

  function bindCommonActionButtons(root) {
    root.querySelectorAll("[data-speak]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        speakChinese(btn.getAttribute("data-speak"), btn);
      });
    });
  }

  /* ========================================================================
     7. KHỞI CHẠY ỨNG DỤNG
     ======================================================================== */

  async function bootstrap() {
    HSKHub.storage.init();

    // Áp dụng giao diện Sáng / Tối đã lưu
    const settings = HSKHub.storage.getSettings();
    applyTheme(settings.theme);
    refreshTopbarStreak();

    // Nút chuyển chế độ Sáng / Tối
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const curr = HSKHub.storage.getSettings().theme;
        const next = curr === "dark" ? "light" : "dark";
        HSKHub.storage.updateSettings({ theme: next });
        applyTheme(next);
        showToast(next === "dark" ? "Đã bật chế độ Đêm mực tàu (Dark Mode)." : "Đã bật chế độ Giấy ngà (Light Mode).");
        if (HSKHub.router.getCurrentRoute().path === "/writing") {
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        }
      });
    }

    // Menu di động
    const menuBtn = document.getElementById("mobile-menu-btn");
    const backdrop = document.getElementById("sidebar-backdrop");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        const sidebar = document.getElementById("sidebar");
        if (sidebar && sidebar.classList.contains("is-open")) {
          closeMobileSidebar();
        } else {
          openMobileSidebar();
        }
      });
    }
    if (backdrop) backdrop.addEventListener("click", closeMobileSidebar);

    // Uỷ quyền sự kiện toàn cục cho các từ bấm tra nghĩa Tap-to-Define (.tap-word)
    document.addEventListener("click", (e) => {
      const tapEl = e.target.closest("[data-tap-vocab]");
      if (tapEl) {
        e.stopPropagation();
        showWordPopover(tapEl, tapEl.getAttribute("data-tap-vocab"));
        return;
      }
      if (!e.target.closest("#active-word-popover")) {
        closeWordPopover();
      }
    });

    // Nút đổi tốc độ giọng đọc (1.0x Chuẩn <-> 0.7x Chậm rõ âm) trên Topbar & Menu Mobile
    const speedBtn = document.getElementById("tts-speed-btn");
    const speedLabel = document.getElementById("tts-speed-label");
    const mobSpeedBtn = document.getElementById("mobile-tts-speed-btn");
    const mobSpeedLabel = document.getElementById("mobile-tts-speed-label");
    function refreshSpeedLabel() {
      const rate = HSKHub.storage.getSettings().ttsRate || 1.0;
      const isSlow = rate < 0.8;
      if (speedLabel) speedLabel.textContent = isSlow ? "0.7x 慢" : "1.0x";
      if (mobSpeedLabel) mobSpeedLabel.textContent = isSlow ? "Tốc độ: 0.7x" : "Tốc độ: 1.0x";
    }
    function toggleTtsSpeed() {
      const curr = HSKHub.storage.getSettings().ttsRate || 1.0;
      const next = curr < 0.8 ? 1.0 : 0.7;
      HSKHub.storage.updateSettings({ ttsRate: next });
      refreshSpeedLabel();
      showToast(next < 0.8 ? "Đã bật chế độ phát âm chậm rõ chữ (0.7x)." : "Đã bật tốc độ phát âm chuẩn (1.0x).");
    }
    refreshSpeedLabel();
    if (speedBtn) speedBtn.addEventListener("click", toggleTtsSpeed);
    if (mobSpeedBtn) mobSpeedBtn.addEventListener("click", toggleTtsSpeed);

    // Nút Bật / Tắt Màu Thanh điệu Pinyin trên Topbar & Menu Mobile
    const toneBtn = document.getElementById("tone-color-btn");
    const toneLabel = document.getElementById("tone-color-label");
    const mobToneBtn = document.getElementById("mobile-tone-color-btn");
    const mobToneLabel = document.getElementById("mobile-tone-color-label");
    function refreshToneLabel() {
      const on = HSKHub.storage.getSettings().toneColors !== false;
      const txt = on ? "Thanh điệu: Bật" : "Thanh điệu: Tắt";
      if (toneLabel) toneLabel.textContent = txt;
      if (mobToneLabel) mobToneLabel.textContent = txt;
    }
    function toggleToneColors() {
      const curr = HSKHub.storage.getSettings().toneColors !== false;
      HSKHub.storage.updateSettings({ toneColors: !curr });
      refreshToneLabel();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
    refreshToneLabel();
    if (toneBtn) toneBtn.addEventListener("click", toggleToneColors);
    if (mobToneBtn) mobToneBtn.addEventListener("click", toggleToneColors);

    // Hộp Tra từ Nhanh Toàn cục (Spotlight Ctrl + K kiểu Pleco)
    const spotModal = document.getElementById("spotlight-modal");
    const spotInput = document.getElementById("spotlight-input");
    const spotResults = document.getElementById("spotlight-results");
    const spotOpenBtn = document.getElementById("quick-search-btn");
    const spotCloseBtn = document.getElementById("spotlight-close");

    function openSpotlight() {
      if (!spotModal || !HSKHub.state.loaded) return;
      spotModal.classList.add("is-open");
      spotModal.setAttribute("aria-hidden", "false");
      renderSpotlightResults(spotInput ? spotInput.value : "");
      setTimeout(() => spotInput && spotInput.focus(), 40);
    }

    function closeSpotlight() {
      if (!spotModal) return;
      spotModal.classList.remove("is-open");
      spotModal.setAttribute("aria-hidden", "true");
    }

    function renderSpotlightResults(rawQuery) {
      if (!spotResults) return;
      const q = String(rawQuery || "").trim().toLowerCase();
      const qPlain = HSKHub.vocabulary ? HSKHub.vocabulary.stripPinyinTones(q) : q;

      const matchedVocab = HSKHub.state.vocabulary
        .filter((w) => {
          if (!q) return true;
          return (
            w.hanzi.toLowerCase().includes(q) ||
            w.pinyin.toLowerCase().includes(q) ||
            (HSKHub.vocabulary && HSKHub.vocabulary.stripPinyinTones(w.pinyin).replace(/\s+/g, "").includes(qPlain.replace(/\s+/g, ""))) ||
            w.meaningVi.toLowerCase().includes(q) ||
            (HSKHub.vocabulary && HSKHub.vocabulary.stripPinyinTones(w.meaningVi).includes(qPlain))
          );
        })
        .slice(0, 12);

      if (matchedVocab.length === 0) {
        spotResults.innerHTML = `<div style="padding:1.5rem; text-align:center; color:var(--text-muted);">Không tìm thấy từ khớp với "${escapeHtml(rawQuery)}".</div>`;
        return;
      }

      spotResults.innerHTML = matchedVocab
        .map((w) => {
          const lnum = getLessonNumber(w.lessonId);
          return `
            <div class="spotlight-item">
              <div>
                <div>
                  <span style="font-family:var(--font-serif-zh); font-size:1.35rem; font-weight:700;">${escapeHtml(w.hanzi)}</span>
                  <span style="margin-left:8px;">${formatPinyinHtml(w.pinyin)}</span>
                  <span class="badge badge-bronze" style="margin-left:6px;">Bài ${lnum} · ${escapeHtml(w.posLabelVi)}</span>
                </div>
                <div style="font-size:0.88rem; color:var(--text-secondary);">${escapeHtml(w.meaningVi)}</div>
              </div>
              <div style="display:flex; gap:6px; flex-shrink:0;">
                <button type="button" class="btn btn-icon btn-sm" data-spot-speak="${escapeHtml(w.hanzi)}" title="Phát âm">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  </svg>
                </button>
                <a href="#/writing?lesson=${w.lessonId}&word=${w.id}" class="btn btn-bronze btn-sm" data-spot-nav>Viết</a>
                <button type="button" class="btn btn-secondary btn-sm" data-spot-detail="${w.id}">Chi tiết</button>
              </div>
            </div>
          `;
        })
        .join("");

      spotResults.querySelectorAll("[data-spot-speak]").forEach((b) => {
        b.addEventListener("click", () => speakChinese(b.getAttribute("data-spot-speak")));
      });
      spotResults.querySelectorAll("[data-spot-nav]").forEach((a) => {
        a.addEventListener("click", closeSpotlight);
      });
      spotResults.querySelectorAll("[data-spot-detail]").forEach((b) => {
        b.addEventListener("click", () => {
          const word = HSKHub.state.vocabulary.find((v) => v.id === b.getAttribute("data-spot-detail"));
          closeSpotlight();
          if (word && HSKHub.vocabulary) HSKHub.vocabulary.openVocabDetailModal(word);
        });
      });
    }

    if (spotOpenBtn) spotOpenBtn.addEventListener("click", openSpotlight);
    if (spotCloseBtn) spotCloseBtn.addEventListener("click", closeSpotlight);
    if (spotModal) {
      spotModal.addEventListener("click", (e) => {
        if (e.target === spotModal) closeSpotlight();
      });
    }
    if (spotInput) {
      spotInput.addEventListener("input", () => renderSpotlightResults(spotInput.value));
    }

    // Hộp Chọn tự do Bài học & Cấp độ HSK (#lesson-picker-modal)
    const pickerModal = document.getElementById("lesson-picker-modal");
    const pickerBody = document.getElementById("lesson-picker-body");
    const pickerOpenBtn = document.getElementById("quick-lesson-picker-btn");
    const pickerCloseBtn = document.getElementById("lesson-picker-close");

    function closeLessonPicker() {
      if (!pickerModal) return;
      pickerModal.classList.remove("is-open");
      pickerModal.setAttribute("aria-hidden", "true");
    }

    function openLessonPicker() {
      if (!pickerModal || !pickerBody || !HSKHub.state.loaded) return;
      const course = getActiveCourse();
      const readyCourses = getReadyCourses();
      const hasMultipleReadyCourses = readyCourses.length > 1;
      const activeLid = HSKHub.storage.getSummaryStats().lastActiveLesson;

      const pickerTitleEl = document.getElementById("lesson-picker-title");
      if (pickerTitleEl) {
        pickerTitleEl.textContent = hasMultipleReadyCourses
          ? "Chọn bài học & cấp độ"
          : "Chọn bài học";
      }

      // Phần chọn cấp độ được giữ sẵn trong code nhưng tự động ẩn khi mới chỉ có 1 cấp độ ready
      const courseSectionHtml = hasMultipleReadyCourses
        ? `
        <div>
          <div style="font-size:0.8rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:0.5rem;">
            Chọn cấp độ giáo trình
          </div>
          <div class="picker-course-row">
            ${readyCourses
              .map((c) => {
                const isCurr = c.id === course.id;
                return `
                  <button type="button" class="picker-course-card ${isCurr ? "is-active" : ""}" data-pick-course="${c.id}">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:4px;">
                      <strong style="font-size:0.92rem; color:var(--text-primary); white-space:nowrap;">${escapeHtml(c.code)}</strong>
                      <span class="badge badge-jade" style="white-space:nowrap; font-size:0.68rem; padding:2px 6px;">Đang mở</span>
                    </div>
                    <div style="font-size:0.78rem; color:var(--text-secondary); margin-top:3px;">${escapeHtml(c.titleVi)}</div>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>`
        : "";

      pickerBody.innerHTML = `
        ${courseSectionHtml}

        <div>
          <div style="font-size:0.8rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:0.5rem;">
            Danh sách bài học
          </div>

          <div class="picker-lesson-grid">
            <button type="button" class="picker-lesson-btn ${activeLid === "ALL" ? "is-active" : ""}" data-pick-lesson="ALL">
              <span class="badge badge-cinnabar">Toàn bộ</span>
              <strong style="font-size:0.95rem; margin-top:2px;">Tất cả ${HSKHub.state.lessons.length} bài</strong>
              <span style="font-size:0.78rem; color:var(--text-secondary);">${HSKHub.state.vocabulary.length} từ vựng</span>
            </button>
            ${HSKHub.state.lessons
              .map((l) => {
                const isCurr = activeLid === l.id;
                return `
                  <button type="button" class="picker-lesson-btn ${isCurr ? "is-active" : ""}" data-pick-lesson="${l.id}">
                    <span style="font-size:0.75rem; font-weight:700; color:var(--accent-primary);">${formatLessonZhNumber(l.number)} · Bài ${l.number}</span>
                    <strong style="font-family:var(--font-serif-zh); font-size:1.05rem;">${escapeHtml(l.titleZh)}</strong>
                    <span style="font-size:0.8rem; color:var(--text-secondary);">${escapeHtml(l.titleVi)} · ${l.counts.vocabulary} từ</span>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>
      `;

      pickerBody.querySelectorAll("[data-pick-course]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cid = btn.getAttribute("data-pick-course");
          if (cid !== course.id) {
            await handleCourseSwitchRequest(cid);
            openLessonPicker();
          }
        });
      });

      pickerBody.querySelectorAll("[data-pick-lesson]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lid = btn.getAttribute("data-pick-lesson");
          closeLessonPicker();
          selectLessonFreely(lid);
        });
      });

      pickerModal.classList.add("is-open");
      pickerModal.setAttribute("aria-hidden", "false");
    }

    if (pickerOpenBtn) pickerOpenBtn.addEventListener("click", openLessonPicker);
    if (pickerCloseBtn) pickerCloseBtn.addEventListener("click", closeLessonPicker);
    if (pickerModal) {
      pickerModal.addEventListener("click", (e) => {
        if (e.target === pickerModal) closeLessonPicker();
      });
    }

    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSpotlight();
        return;
      }
      if (e.key === "Escape") {
        closeSpotlight();
        closeLessonPicker();
        closeWordPopover();
        closeMobileSidebar();
      }
    });

    // Sự kiện nhập file JSON sao lưu
    const fileInput = document.getElementById("import-backup-input");
    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            HSKHub.storage.importBackupData(String(reader.result));
            applyTheme(HSKHub.storage.getSettings().theme);
            refreshTopbarStreak();
            showToast("Khôi phục dữ liệu cá nhân thành công!");
            window.dispatchEvent(new HashChangeEvent("hashchange"));
          } catch (err) {
            showToast("Lỗi file sao lưu: " + err.message);
          }
          fileInput.value = "";
        };
        reader.readAsText(file, "utf-8");
      });
    }

    // Nạp danh mục cấp độ (HSK 1–4), dữ liệu cấp độ hiện tại & danh mục âm thanh MP3
    try {
      await loadCoursesRegistry();
      const savedCourseId = HSKHub.storage.getActiveCourseId();
      await Promise.all([
        loadCourseKnowledgeData(savedCourseId),
        HSKHub.audio ? HSKHub.audio.loadManifest() : Promise.resolve()
      ]);
      refreshCourseAndLessonChrome();
    } catch (err) {
      const container = document.getElementById("app-view");
      if (container) {
        const isFileProtocol = window.location.protocol === "file:";
        container.innerHTML = `
          <div class="book-card book-card--accent-left" style="max-width: 680px; margin: 2rem auto;">
            <h2 style="color: var(--accent-primary); margin-bottom: 0.5rem;">Không thể tải file dữ liệu JSON</h2>
            <p style="color: var(--text-secondary); margin-bottom: 1rem;">
              ${
                isFileProtocol
                  ? "Bạn đang mở trực tiếp bằng giao thức <code>file://</code> nên trình duyệt chặn lệnh <code>fetch('./data/*.json')</code>. Khi đưa lên <strong>GitHub Pages</strong> (HTTPS) trang sẽ chạy tự động. Để chạy thử trên máy tính, hãy mở bằng <strong>VS Code Live Server</strong> hoặc chạy lệnh: <code>python -m http.server 8000</code> rồi truy cập <code>http://localhost:8000</code>."
                  : escapeHtml(err.message)
              }
            </p>
          </div>`;
      }
      return;
    }

    // Đăng ký tất cả đường dẫn của ứng dụng
    HSKHub.router.register("/dashboard", { titleVi: "Trang chủ", titleZh: "今日学习" }, renderDashboard);

    // Giai đoạn 3: 4 phân hệ cốt lõi đã hoàn thiện
    HSKHub.router.register("/vocabulary", { titleVi: "Từ vựng", titleZh: "词汇" }, HSKHub.vocabulary.renderVocabularyPage);
    HSKHub.router.register("/flashcard", { titleVi: "Flashcard", titleZh: "闪卡" }, HSKHub.flashcard.renderFlashcardPage);
    HSKHub.router.register("/grammar", { titleVi: "Ngữ pháp", titleZh: "语法" }, HSKHub.grammar.renderGrammarPage);
    HSKHub.router.register("/writing", { titleVi: "Luyện viết", titleZh: "汉字" }, HSKHub.writing.renderWritingPage);

    HSKHub.router.register("/reading", { titleVi: "Luyện đọc", titleZh: "阅读对话" }, (el, q) =>
      renderStagePreview(
        el,
        {
          charZh: "读",
          phaseLabel: "Sẵn sàng 22 hội thoại · Triển khai đầy đủ ở Giai đoạn 4",
          titleVi: "Luyện đọc Hội thoại",
          titleZh: "阅读与对话",
          description: "Thử nghiệm cơ chế hiển thị Pinyin mặc định theo tiến độ bài học (ví dụ Bài 4 ĐH 2 chỉ hiện Pinyin từ mới; Bài 11–12 ẩn hoàn toàn Pinyin) và nút bấm xem đầy đủ bên dưới:",
          sampleType: "reading"
        },
        q
      )
    );

    HSKHub.router.register("/practice", { titleVi: "Luyện tập", titleZh: "综合练习" }, (el, q) =>
      renderStagePreview(
        el,
        {
          charZh: "练",
          phaseLabel: "Sẵn sàng 33 bộ bài tập · Triển khai ở Giai đoạn 4",
          titleVi: "Bài tập Bổ trợ Kiến thức",
          titleZh: "综合练习",
          description: "Hệ thống 6 dạng bài tập (Trắc nghiệm, Nối cột, Điền từ, Xếp câu, Dịch Việt–Trung, Nghe chọn đáp án) sẽ được triển khai ở Giai đoạn 4.",
          sampleType: "none"
        },
        q
      )
    );

    HSKHub.router.register("/notebook", { titleVi: "Sổ tay cá nhân", titleZh: "个人笔记" }, (el, q) =>
      renderStagePreview(
        el,
        {
          charZh: "记",
          phaseLabel: "Lưu trữ LocalStorage · Triển khai ở Giai đoạn 4",
          titleVi: "Sổ tay Cá nhân",
          titleZh: "个人笔记本",
          description: "Nơi lưu từ vựng yêu thích, cấu trúc ngữ pháp quan trọng, các câu tiếng Trung bạn tự đặt và nhật ký câu sai cần khắc phục.",
          sampleType: "none"
        },
        q
      )
    );

    HSKHub.router.register("/statistics", { titleVi: "Thống kê & Sao lưu", titleZh: "学习统计" }, (el, q) =>
      renderStagePreview(
        el,
        {
          charZh: "统",
          phaseLabel: "Biểu đồ thống kê chi tiết ở Giai đoạn 5 · Sao lưu JSON đã hoạt động",
          titleVi: "Thống kê Tiến độ & Sao lưu Dữ liệu",
          titleZh: "统计与备份",
          description: "Tính năng Xuất và Nhập file JSON sao lưu dữ liệu học tập cá nhân từ LocalStorage đã hoạt động ngay từ Giai đoạn 2. Bạn có thể kiểm thử bên dưới:",
          sampleType: "backup"
        },
        q
      )
    );

    HSKHub.closeMobileSidebar = closeMobileSidebar;
    HSKHub.speak = speakChinese;
    HSKHub.switchCourse = handleCourseSwitchRequest;
    HSKHub.selectLessonFreely = selectLessonFreely;

    HSKHub.router.start();
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})(window);
