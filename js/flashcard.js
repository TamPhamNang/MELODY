/* ==========================================================================
   FLASHCARD.JS – Hệ thống Học & Ghi nhớ Từ vựng với 6 Chế độ Tương tác
   1. Flashcard (Lật thẻ)          4. Pinyin (Nhìn Pinyin chọn Hán tự)
   2. Recognition (Hán tự → Nghĩa) 5. Listening (Nghe âm chọn từ)
   3. Recall (Nghĩa → Hán tự)      6. Writing (Gõ lại Hán tự)
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  const MODES = [
    { id: "flashcard", label: "1. Flashcard", zh: "闪卡" },
    { id: "recognition", label: "2. Nhận diện nghĩa", zh: "认义" },
    { id: "recall", label: "3. Nhớ Hán tự", zh: "忆字" },
    { id: "pinyin", label: "4. Chọn theo Pinyin", zh: "拼音" },
    { id: "listening", label: "5. Nghe chọn từ", zh: "听音" },
    { id: "writing", label: "6. Gõ Hán tự", zh: "拼写" }
  ];

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /** Tạo 4 phương án trắc nghiệm (1 đúng + 3 nhiễu cùng bài/toàn khóa không trùng lặp) */
  function buildDistractorOptions(targetWord, pool) {
    const candidates = pool.filter(
      (w) => w.id !== targetWord.id && w.hanzi !== targetWord.hanzi && w.meaningVi !== targetWord.meaningVi
    );
    const sameLesson = candidates.filter((w) => w.lessonId === targetWord.lessonId);
    const others = candidates.filter((w) => w.lessonId !== targetWord.lessonId);

    const picked = shuffleArray(sameLesson).slice(0, 2);
    const needed = 3 - picked.length;
    const more = shuffleArray(others).slice(0, needed);
    return shuffleArray([targetWord, ...picked, ...more]);
  }

  function renderFlashcardPage(container, query) {
    const course = HSKHub.utils.getActiveCourse();
    const totalLessons = HSKHub.state.lessons.length;
    const totalVocab = HSKHub.state.vocabulary.length;
    const savedActive = HSKHub.storage.getSummaryStats().lastActiveLesson;
    const defaultLesson =
      (query && query.lesson) || savedActive || (HSKHub.state.lessons[0] ? HSKHub.state.lessons[0].id : "ALL");

    const session = {
      scope: defaultLesson, // lessonId, 'ALL', 'CUSTOM', 'REVIEW', 'FAV'
      posFilter: (query && query.pos) || "ALL",
      customLessons: HSKHub.state.lessons.some((l) => l.id === defaultLesson)
        ? [defaultLesson]
        : HSKHub.state.lessons.slice(0, 2).map((l) => l.id),
      mode: (query && query.mode) || "flashcard",
      deck: [],
      index: 0,
      flipped: false,
      showFrontPinyin: false,
      answered: false,
      correctCount: 0,
      wrongWords: []
    };

    const posGroups = (HSKHub.vocabulary && HSKHub.vocabulary.POS_GROUPS) || [
      { value: "ALL", shortLabel: "Tất cả loại" }
    ];

    function buildDeck() {
      const allWords = HSKHub.state.vocabulary;
      let list = [];
      if (session.scope === "ALL") {
        list = allWords.slice();
      } else if (session.scope === "CUSTOM") {
        const chosen = new Set(session.customLessons);
        list = allWords.filter((w) => (w.appearInLessons || [w.lessonId]).some((lid) => chosen.has(lid)));
      } else if (session.scope === "REVIEW") {
        list = allWords.filter((w) => {
          const st = HSKHub.storage.getVocabEntry(w.id).status;
          return st === "review" || st === "learning";
        });
      } else if (session.scope === "FAV") {
        list = allWords.filter((w) => HSKHub.storage.isFavorite("vocabulary", w.id));
      } else {
        list = allWords.filter((w) => (w.appearInLessons || [w.lessonId]).includes(session.scope));
      }

      if (session.posFilter !== "ALL" && HSKHub.vocabulary && HSKHub.vocabulary.matchesPosGroup) {
        list = list.filter((w) => HSKHub.vocabulary.matchesPosGroup(w.pos, session.posFilter));
      }

      session.deck = session.mode === "flashcard" ? list : shuffleArray(list);
      session.index = 0;
      session.flipped = false;
      session.answered = false;
      session.correctCount = 0;
      session.wrongWords = [];
    }

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Học & Ghi nhớ Từ vựng</span>
              <span class="module-banner-zh">六种记忆模式</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.9rem;">
              6 chế độ rèn luyện phản xạ từ nhận mặt chữ, nghe âm đến gõ Hán tự. Từ đạt <strong>3 lần đúng liên tiếp</strong> sẽ được đánh dấu "Đã thuộc".
            </p>
          </div>

          <div class="fc-scope-controls" style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
            <select id="fc-scope-select" class="select-control fc-scope-select" style="width:auto; min-width:220px;" aria-label="Chọn bộ từ vựng để học">
              <option value="ALL" ${session.scope === "ALL" ? "selected" : ""}>Tất cả ${totalLessons} bài</option>
              <option value="CUSTOM" ${session.scope === "CUSTOM" ? "selected" : ""}>Chọn nhiều bài...</option>
              ${HSKHub.state.lessons
                .map(
                  (l) =>
                    `<option value="${l.id}" ${session.scope === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                )
                .join("")}
              <option value="REVIEW" ${session.scope === "REVIEW" ? "selected" : ""}>Đang học & Cần ôn</option>
              <option value="FAV" ${session.scope === "FAV" ? "selected" : ""}>★ Từ vựng Yêu thích</option>
            </select>

            <button type="button" class="btn btn-secondary btn-sm" id="fc-shuffle-btn" title="Trộn ngẫu nhiên bộ thẻ">
              Trộn thẻ
            </button>
          </div>
        </div>

        <!-- THANH CHỌN GỘP NHIỀU BÀI TÙY Ý (HIỆN KHI CHỌN CUSTOM HOẶC BẤM NHANH) -->
        <div class="book-card" id="fc-custom-lessons-bar" style="padding: var(--space-3) var(--space-4); display:${session.scope === "CUSTOM" ? "block" : "none"};">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.5rem;">
            <span style="font-size:0.84rem; font-weight:700; color:var(--accent-primary);">Chọn các bài muốn ôn chung:</span>
            <span id="fc-custom-count" style="font-size:0.8rem; color:var(--text-secondary);"></span>
          </div>
          <div class="lesson-quick-pills" id="fc-custom-pills"></div>
        </div>

        <!-- DẢI NÚT CHỌN NHANH THEO TỪ LOẠI TRONG FLASHCARD -->
        <div class="lesson-quick-pills" id="fc-pos-pills" aria-label="Lọc Flashcard theo từ loại">
          ${posGroups
            .map(
              (g) =>
                `<button type="button" class="lesson-pill ${session.posFilter === g.value ? "is-active" : ""}" data-fc-pos="${g.value}">${escapeHtml(g.shortLabel)}</button>`
            )
            .join("")}
        </div>

        <!-- THANH CHỌN 6 CHẾ ĐỘ HỌC -->
        <div class="mode-tabs" role="tablist" aria-label="6 chế độ học từ vựng">
          ${MODES.map(
            (m) => `
            <button type="button" role="tab" class="mode-tab ${session.mode === m.id ? "is-active" : ""}" data-mode="${m.id}" aria-selected="${session.mode === m.id}">
              <span>${escapeHtml(m.label)}</span>
            </button>`
          ).join("")}
        </div>

        <!-- SÂN KHẤU HỌC TẬP TRUNG TÂM -->
        <div class="study-arena" id="fc-arena"></div>
      </div>
    `;

    const scopeSelect = container.querySelector("#fc-scope-select");
    const shuffleBtn = container.querySelector("#fc-shuffle-btn");
    const arenaEl = container.querySelector("#fc-arena");

    function renderArena() {
      if (session.deck.length === 0) {
        arenaEl.innerHTML = `
          <div class="book-card" style="text-align:center; padding:3rem 1.5rem;">
            <p style="font-size:1.1rem; font-weight:600;">Bộ lọc hiện tại chưa có từ vựng nào.</p>
            <p style="color:var(--text-secondary); font-size:0.9rem; margin-top:0.4rem;">
              Hãy chọn một Bài học cụ thể (Bài 2 – Bài 12) ở góc trên để bắt đầu học nhé!
            </p>
          </div>`;
        return;
      }

      // Màn hình tổng kết khi hoàn thành hết bộ từ
      if (session.index >= session.deck.length) {
        const total = session.deck.length;
        const pct = Math.round((session.correctCount / total) * 100);
        arenaEl.innerHTML = `
          <div class="book-card" style="text-align:center; padding:2.5rem 1.5rem; display:flex; flex-direction:column; align-items:center; gap:1rem;">
            <span class="seal-tag">完成练习</span>
            <h3 style="font-size:1.45rem;">Hoàn thành phiên luyện tập!</h3>
            <p style="font-size:1.05rem; color:var(--text-secondary);">
              Kết quả: <strong>${session.correctCount} / ${total}</strong> từ ghi nhớ tốt (${pct}%)
            </p>
            <div style="display:flex; gap:0.75rem; flex-wrap:wrap; justify-content:center;">
              <button type="button" class="btn btn-primary" id="fc-restart-all">Học lại bộ này</button>
              ${
                session.wrongWords.length > 0
                  ? `<button type="button" class="btn btn-bronze" id="fc-retry-wrong">Ôn riêng ${session.wrongWords.length} từ chưa thuộc</button>`
                  : ""
              }
              <a href="#/vocabulary${HSKHub.state.lessons.some((l) => l.id === session.scope) ? `?lesson=${session.scope}` : ""}" class="btn btn-secondary">Về danh sách từ</a>
            </div>
          </div>
        `;
        arenaEl.querySelector("#fc-restart-all").addEventListener("click", () => {
          session.deck = shuffleArray(session.deck);
          session.index = 0;
          session.correctCount = 0;
          session.wrongWords = [];
          renderArena();
        });
        const retryBtn = arenaEl.querySelector("#fc-retry-wrong");
        if (retryBtn) {
          retryBtn.addEventListener("click", () => {
            session.deck = shuffleArray(session.wrongWords);
            session.index = 0;
            session.correctCount = 0;
            session.wrongWords = [];
            renderArena();
          });
        }
        return;
      }

      const word = session.deck[session.index];
      const prog = HSKHub.storage.getVocabEntry(word.id);
      const pctDone = Math.round(((session.index) / session.deck.length) * 100);

      const headerProgressHtml = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.86rem; color:var(--text-secondary); margin-bottom:6px;">
            <span>Từ <strong>${session.index + 1}</strong> / ${session.deck.length} · Chuỗi đúng hiện tại: <strong>${prog.correctStreak}/3</strong></span>
            <span>Đúng trong phiên: <strong>${session.correctCount}</strong></span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pctDone}%;"></div>
          </div>
        </div>
      `;

      if (session.mode === "flashcard") {
        renderFlipCardMode(word, prog, headerProgressHtml);
      } else if (session.mode === "writing") {
        renderTypingMode(word, prog, headerProgressHtml);
      } else {
        renderMultipleChoiceMode(word, prog, headerProgressHtml);
      }
    }

    /** Chế độ 1: Lật thẻ Flashcard 3D */
    function renderFlipCardMode(word, prog, headerHtml) {
      session.flipped = false;
      arenaEl.innerHTML = `
        ${headerHtml}
        <div class="flashcard-scene" id="fc-flip-scene" tabindex="0" role="button" aria-label="Bấm để lật thẻ từ vựng">
          <div class="flashcard-inner" id="fc-flip-inner">
            <!-- MẶT TRƯỚC -->
            <div class="flashcard-face flashcard-front">
              <span class="badge badge-bronze">${escapeHtml(word.posLabelVi)}</span>
              <div class="flashcard-big-hanzi">${escapeHtml(word.hanzi)}</div>
              <div id="fc-front-py" style="font-size:1.15rem; font-weight:600; min-height:1.6rem;">
                ${session.showFrontPinyin ? HSKHub.utils.formatPinyinHtml(word.pinyin) : ""}
              </div>
              <div style="display:flex; gap:0.5rem; margin-top:0.5rem;">
                <button type="button" class="btn btn-secondary btn-sm" id="fc-speak-front">Nghe phát âm</button>
                <button type="button" class="btn btn-bronze btn-sm" id="fc-toggle-py-hint">
                  ${session.showFrontPinyin ? "Ẩn gợi ý Pinyin" : "Gợi ý Pinyin"}
                </button>
              </div>
              <p style="font-size:0.8rem; color:var(--text-muted); margin-top:0.75rem;">Bấm vào thẻ (hoặc phím Space) để lật xem nghĩa</p>
            </div>

            <!-- MẶT SAU -->
            <div class="flashcard-face flashcard-back">
              <div>
                <div style="font-family:var(--font-serif-zh); font-size:2.3rem; font-weight:700;">${escapeHtml(word.hanzi)}</div>
                <div style="font-size:1.15rem; font-weight:600;">${HSKHub.utils.formatPinyinHtml(word.pinyin)}</div>
                <div style="font-size:1.15rem; font-weight:700; margin-top:0.35rem;">${escapeHtml(word.meaningVi)}</div>
              </div>

              ${
                word.example && word.example.hanzi
                  ? `<div style="background:var(--bg-app); padding:0.75rem 1rem; border-radius:var(--radius-md); width:100%; text-align:left;">
                      <div style="font-family:var(--font-serif-zh); font-weight:700;">${HSKHub.utils.renderInteractiveChineseHtml(word.example.hanzi)}</div>
                      <div style="font-size:0.84rem;">${HSKHub.utils.formatPinyinHtml(word.example.pinyin)}</div>
                      <div style="font-size:0.84rem; color:var(--text-secondary);">${escapeHtml(word.example.meaningVi)}</div>
                     </div>`
                  : ""
              }

              <p style="font-size:0.8rem; color:var(--text-muted);">Hãy tự đánh giá mức độ nhớ của bạn bên dưới:</p>
            </div>
          </div>
        </div>

        <div class="flashcard-rating-bar">
          <button type="button" class="btn btn-secondary" id="fc-rate-hard" style="border-color:var(--accent-primary); color:var(--accent-primary);">
            Chưa nhớ (Cần ôn lại)
          </button>
          <button type="button" class="btn btn-bronze" id="fc-rate-learning">
            Nhớ mang máng (Đang học)
          </button>
          <button type="button" class="btn btn-primary" id="fc-rate-good">
            Nhớ rõ (+1 chuỗi đúng)
          </button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center;">
          <button type="button" class="btn btn-secondary btn-sm" id="fc-prev-btn" ${session.index === 0 ? "disabled" : ""}>← Từ trước</button>
          <a href="#/writing?lesson=${word.lessonId}&word=${word.id}" class="btn btn-secondary btn-sm">Luyện viết từ này</a>
          <button type="button" class="btn btn-secondary btn-sm" id="fc-skip-btn">Bỏ qua →</button>
        </div>
      `;

      const scene = arenaEl.querySelector("#fc-flip-scene");
      const inner = arenaEl.querySelector("#fc-flip-inner");

      function toggleFlip() {
        session.flipped = !session.flipped;
        inner.classList.toggle("is-flipped", session.flipped);
      }

      scene.addEventListener("click", toggleFlip);
      scene.addEventListener("keydown", (e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          toggleFlip();
        }
      });

      arenaEl.querySelector("#fc-speak-front").addEventListener("click", (e) => {
        e.stopPropagation();
        HSKHub.speak(word.hanzi);
      });

      arenaEl.querySelector("#fc-toggle-py-hint").addEventListener("click", (e) => {
        e.stopPropagation();
        session.showFrontPinyin = !session.showFrontPinyin;
        renderFlipCardMode(word, prog, headerHtml);
      });

      arenaEl.querySelector("#fc-rate-hard").addEventListener("click", () => {
        HSKHub.storage.recordVocabAnswer(word.id, false);
        HSKHub.utils.refreshTopbarStreak();
        session.wrongWords.push(word);
        session.index++;
        renderArena();
      });

      arenaEl.querySelector("#fc-rate-learning").addEventListener("click", () => {
        HSKHub.storage.setVocabManualStatus(word.id, "learning");
        HSKHub.storage.recordStudyActivity("word", 1);
        HSKHub.utils.refreshTopbarStreak();
        session.index++;
        renderArena();
      });

      arenaEl.querySelector("#fc-rate-good").addEventListener("click", () => {
        const updated = HSKHub.storage.recordVocabAnswer(word.id, true);
        HSKHub.utils.refreshTopbarStreak();
        session.correctCount++;
        if (updated.status === "mastered") {
          HSKHub.utils.showToast(`Tuyệt vời! Từ "${word.hanzi}" đã đạt 3/3 lần đúng → Đã thuộc!`);
        }
        session.index++;
        renderArena();
      });

      arenaEl.querySelector("#fc-prev-btn").addEventListener("click", () => {
        if (session.index > 0) {
          session.index--;
          renderArena();
        }
      });
      arenaEl.querySelector("#fc-skip-btn").addEventListener("click", () => {
        session.index++;
        renderArena();
      });
    }

    /** Chế độ 2, 3, 4, 5: Trắc nghiệm 4 phương án (Recognition, Recall, Pinyin, Listening) */
    function renderMultipleChoiceMode(word, prog, headerHtml) {
      const options = buildDistractorOptions(word, HSKHub.state.vocabulary);
      session.answered = false;

      let promptTitle = "";
      let promptBody = "";
      if (session.mode === "recognition") {
        promptTitle = "Nhìn chữ Hán và chọn nghĩa tiếng Việt đúng:";
        promptBody = `<div class="flashcard-big-hanzi">${escapeHtml(word.hanzi)}</div>`;
      } else if (session.mode === "recall") {
        promptTitle = "Nhìn nghĩa tiếng Việt và chọn đúng chữ Hán:";
        promptBody = `
          <span class="badge badge-bronze">${escapeHtml(word.posLabelVi)}</span>
          <div style="font-size:1.45rem; font-weight:700; margin-top:0.25rem;">${escapeHtml(word.meaningVi)}</div>`;
      } else if (session.mode === "pinyin") {
        promptTitle = "Nhìn phiên âm Pinyin và chọn đúng chữ Hán:";
        promptBody = `
          <div style="font-size:2rem; font-weight:700; color:var(--accent-primary);">${escapeHtml(word.pinyin)}</div>
          <div style="font-size:0.9rem; color:var(--text-secondary);">(${escapeHtml(word.meaningVi)})</div>`;
      } else if (session.mode === "listening") {
        promptTitle = "Nghe phát âm và chọn từ vựng tương ứng:";
        promptBody = `
          <button type="button" class="btn btn-primary" id="fc-listen-replay" style="min-height:56px; padding:0.75rem 1.5rem; font-size:1rem;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
            </svg>
            <span>Bấm để nghe phát âm</span>
          </button>`;
      }

      arenaEl.innerHTML = `
        ${headerHtml}
        <div class="book-card quiz-prompt-box">
          <div style="font-size:0.86rem; color:var(--text-muted); font-weight:600;">${promptTitle}</div>
          ${promptBody}
        </div>

        <div class="quiz-options-grid" id="fc-quiz-options">
          ${options
            .map((opt, idx) => {
              let labelHtml = "";
              if (session.mode === "recognition") {
                labelHtml = `<span>${escapeHtml(opt.meaningVi)}</span>`;
              } else if (session.mode === "listening") {
                labelHtml = `<span><strong style="font-family:var(--font-serif-zh); font-size:1.3rem;">${escapeHtml(opt.hanzi)}</strong> — ${escapeHtml(opt.meaningVi)}</span>`;
              } else {
                labelHtml = `<span style="font-family:var(--font-serif-zh); font-size:1.55rem;">${escapeHtml(opt.hanzi)}</span>`;
              }
              return `
                <button type="button" class="quiz-option-btn" data-opt-id="${opt.id}">
                  <span class="quiz-option-key">${idx + 1}</span>
                  ${labelHtml}
                </button>`;
            })
            .join("")}
        </div>

        <div id="fc-feedback-area"></div>
      `;

      if (session.mode === "listening") {
        const replayBtn = arenaEl.querySelector("#fc-listen-replay");
        if (replayBtn) replayBtn.addEventListener("click", () => HSKHub.speak(word.hanzi));
        // Tự động phát âm khi câu hỏi xuất hiện
        setTimeout(() => HSKHub.speak(word.hanzi), 120);
      }

      const optBtns = arenaEl.querySelectorAll("[data-opt-id]");
      const feedbackEl = arenaEl.querySelector("#fc-feedback-area");

      optBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (session.answered) return;
          session.answered = true;

          const pickedId = btn.getAttribute("data-opt-id");
          const isCorrect = pickedId === word.id;

          optBtns.forEach((b) => {
            b.disabled = true;
            if (b.getAttribute("data-opt-id") === word.id) {
              b.classList.add("is-correct");
            } else if (b === btn && !isCorrect) {
              b.classList.add("is-wrong");
            }
          });

          const updated = HSKHub.storage.recordVocabAnswer(word.id, isCorrect);
          HSKHub.utils.refreshTopbarStreak();
          if (isCorrect) {
            session.correctCount++;
          } else {
            session.wrongWords.push(word);
          }
          HSKHub.speak(word.hanzi);

          const statusNotice =
            updated.status === "mastered"
              ? "Đã đạt 3/3 chuỗi đúng → Đã thuộc!"
              : updated.status === "learning"
              ? `Đang học (Chuỗi đúng: ${updated.correctStreak}/3)`
              : "Đã đưa vào danh sách Cần ôn tập";

          feedbackEl.innerHTML = `
            <div class="book-card" style="padding:1rem 1.25rem; display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap; border-color:${isCorrect ? "var(--status-success)" : "var(--accent-primary)"};">
              <div>
                <div style="font-weight:700; color:${isCorrect ? "var(--status-success)" : "var(--accent-primary)"};">
                  ${isCorrect ? "Chính xác!" : "Chưa chính xác!"} · <span style="font-weight:500; font-size:0.85rem;">${statusNotice}</span>
                </div>
                <div style="margin-top:4px;">
                  <strong style="font-family:var(--font-serif-zh); font-size:1.2rem;">${escapeHtml(word.hanzi)}</strong>
                  <span style="color:var(--accent-primary); font-weight:600; margin-left:6px;">${escapeHtml(word.pinyin)}</span>
                  <span style="color:var(--text-secondary);"> — ${escapeHtml(word.meaningVi)}</span>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="fc-next-q">Câu tiếp theo →</button>
            </div>
          `;

          const nextBtn = feedbackEl.querySelector("#fc-next-q");
          nextBtn.focus();
          nextBtn.addEventListener("click", () => {
            session.index++;
            renderArena();
          });
        });
      });
    }

    /** Chế độ 6: Nhập lại Hán tự (Writing / Typing Input) */
    function renderTypingMode(word, prog, headerHtml) {
      arenaEl.innerHTML = `
        ${headerHtml}
        <div class="book-card quiz-prompt-box">
          <div style="font-size:0.86rem; color:var(--text-muted); font-weight:600;">Gõ lại chính xác chữ Hán dựa theo nghĩa và Pinyin:</div>
          <span class="badge badge-bronze">${escapeHtml(word.posLabelVi)}</span>
          <div style="font-size:1.45rem; font-weight:700;">${escapeHtml(word.meaningVi)}</div>
          <div style="font-size:1.15rem; color:var(--accent-primary); font-weight:600;">${escapeHtml(word.pinyin)}</div>

          <div style="display:flex; gap:0.5rem; margin-top:0.25rem;">
            <button type="button" class="btn btn-secondary btn-sm" id="fc-type-speak">Nghe phát âm</button>
            <button type="button" class="btn btn-bronze btn-sm" id="fc-type-hint">Gợi ý chữ đầu</button>
          </div>

          <form id="fc-typing-form" class="typing-answer-row" style="margin-top:0.75rem;">
            <input type="text" id="fc-typing-input" class="input-control typing-input-hanzi" placeholder="Nhập Hán tự..." autocomplete="off" aria-label="Nhập chữ Hán" />
            <button type="submit" class="btn btn-primary">Kiểm tra</button>
          </form>
        </div>

        <div id="fc-typing-feedback"></div>
      `;

      const inputEl = arenaEl.querySelector("#fc-typing-input");
      const formEl = arenaEl.querySelector("#fc-typing-form");
      const feedbackEl = arenaEl.querySelector("#fc-typing-feedback");
      inputEl.focus();

      arenaEl.querySelector("#fc-type-speak").addEventListener("click", () => HSKHub.speak(word.hanzi));
      arenaEl.querySelector("#fc-type-hint").addEventListener("click", () => {
        inputEl.value = word.hanzi.charAt(0);
        inputEl.focus();
      });

      formEl.addEventListener("submit", (e) => {
        e.preventDefault();
        if (session.answered) {
          session.index++;
          renderArena();
          return;
        }
        const userVal = inputEl.value.trim();
        if (!userVal) return;

        session.answered = true;
        inputEl.disabled = true;

        const accepted = [word.hanzi, ...(word.variants || []).map((v) => v.hanzi)];
        const isCorrect = accepted.includes(userVal);

        const updated = HSKHub.storage.recordVocabAnswer(word.id, isCorrect);
        HSKHub.utils.refreshTopbarStreak();
        if (isCorrect) {
          session.correctCount++;
        } else {
          session.wrongWords.push(word);
        }
        HSKHub.speak(word.hanzi);

        feedbackEl.innerHTML = `
          <div class="book-card" style="padding:1rem 1.25rem; display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap; border-color:${isCorrect ? "var(--status-success)" : "var(--accent-primary)"};">
            <div>
              <div style="font-weight:700; color:${isCorrect ? "var(--status-success)" : "var(--accent-primary)"};">
                ${isCorrect ? "Gõ chính xác!" : `Chưa đúng (bạn gõ: ${escapeHtml(userVal)})`}
              </div>
              <div style="margin-top:4px;">
                Đáp án: <strong style="font-family:var(--font-serif-zh); font-size:1.35rem;">${escapeHtml(word.hanzi)}</strong>
                (${escapeHtml(word.pinyin)}) · Chuỗi đúng: <strong>${updated.correctStreak}/3</strong>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="fc-type-next">Từ tiếp theo →</button>
          </div>
        `;
        const nextBtn = feedbackEl.querySelector("#fc-type-next");
        nextBtn.focus();
        nextBtn.addEventListener("click", () => {
          session.index++;
          renderArena();
        });
      });
    }

    const customBarEl = container.querySelector("#fc-custom-lessons-bar");
    const customPillsEl = container.querySelector("#fc-custom-pills");
    const customCountEl = container.querySelector("#fc-custom-count");

    function renderCustomLessonPills() {
      if (!customBarEl || !customPillsEl) return;
      customBarEl.style.display = session.scope === "CUSTOM" ? "block" : "none";
      if (session.scope !== "CUSTOM") return;

      if (customCountEl) {
        customCountEl.textContent = `Đã chọn ${session.customLessons.length} bài · ${session.deck.length} từ`;
      }

      customPillsEl.innerHTML = HSKHub.state.lessons
        .map((l) => {
          const picked = session.customLessons.includes(l.id);
          return `<button type="button" class="lesson-pill ${picked ? "is-active" : ""}" data-fc-custom-lid="${l.id}">
            ${picked ? "✓ " : ""}Bài ${l.number}: ${escapeHtml(l.titleZh)}
          </button>`;
        })
        .join("");

      customPillsEl.querySelectorAll("[data-fc-custom-lid]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lid = btn.getAttribute("data-fc-custom-lid");
          if (session.customLessons.includes(lid)) {
            session.customLessons = session.customLessons.filter((x) => x !== lid);
          } else {
            session.customLessons.push(lid);
          }
          buildDeck();
          renderCustomLessonPills();
          renderArena();
        });
      });
    }

    // Sự kiện đổi phạm vi bài học & chế độ học
    scopeSelect.addEventListener("change", () => {
      session.scope = scopeSelect.value;
      if (session.scope === "ALL" || HSKHub.state.lessons.some((l) => l.id === session.scope)) {
        HSKHub.storage.setLastActiveLesson(session.scope, course.id);
        if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
      }
      buildDeck();
      renderCustomLessonPills();
      renderArena();
    });

    shuffleBtn.addEventListener("click", () => {
      session.deck = shuffleArray(session.deck);
      session.index = 0;
      renderArena();
      HSKHub.utils.showToast("Đã xáo trộn ngẫu nhiên thứ tự thẻ từ.");
    });

    container.querySelectorAll(".mode-tab[data-mode]").forEach((tab) => {
      tab.addEventListener("click", () => {
        session.mode = tab.getAttribute("data-mode");
        container.querySelectorAll(".mode-tab").forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        buildDeck();
        renderArena();
      });
    });

    container.querySelectorAll("[data-fc-pos]").forEach((pill) => {
      pill.addEventListener("click", () => {
        session.posFilter = pill.getAttribute("data-fc-pos");
        container.querySelectorAll("[data-fc-pos]").forEach((p) => {
          p.classList.toggle("is-active", p === pill);
        });
        buildDeck();
        renderCustomLessonPills();
        renderArena();
      });
    });

    buildDeck();
    renderCustomLessonPills();
    renderArena();

    // Hỗ trợ phím tắt bàn phím nhanh kiểu Anki / Skritter (1-4 chọn đáp án/đánh giá, R nghe lại)
    if (!HSKHub._fcKeyBound) {
      HSKHub._fcKeyBound = true;
      window.addEventListener("keydown", (e) => {
        if (!HSKHub.router || HSKHub.router.getCurrentRoute().path !== "/flashcard") return;
        const tag = (e.target && e.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (document.querySelector(".modal-overlay.is-open")) return;

        const arena = document.getElementById("fc-arena");
        if (!arena) return;

        if (e.key.toLowerCase() === "r") {
          const speakBtn = arena.querySelector("#fc-speak-front, #fc-listen-replay, #fc-type-speak");
          if (speakBtn) speakBtn.click();
          return;
        }

        if (["1", "2", "3", "4"].includes(e.key)) {
          const optBtns = arena.querySelectorAll(".quiz-option-btn:not(:disabled)");
          const idx = Number(e.key) - 1;
          if (optBtns.length > idx) {
            optBtns[idx].click();
            return;
          }
          // Trong chế độ lật thẻ Flashcard: 1 = Chưa nhớ, 2 = Đang học, 3 = Nhớ rõ
          const rateIds = ["#fc-rate-hard", "#fc-rate-learning", "#fc-rate-good"];
          if (idx < 3) {
            const rBtn = arena.querySelector(rateIds[idx]);
            if (rBtn) rBtn.click();
          }
        }
      });
    }
  }

  HSKHub.flashcard = {
    renderFlashcardPage
  };
})(window);
