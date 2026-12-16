/* ==========================================================================
   GRAMMAR.JS – Phân hệ Ngữ pháp HSK 1 (39 chủ điểm từ Bài 2 đến Bài 12)
   Hỗ trợ: Phân loại theo bài, Tìm kiếm, Ẩn/Hiện Pinyin & Bản dịch câu mẫu,
   Đánh dấu Yêu thích / Hoàn thành & Bài tập áp dụng nhanh.
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  const EX_TYPE_BADGE = {
    affirmative: { label: "Khẳng định", cls: "badge-jade" },
    negative: { label: "Phủ định", cls: "badge-cinnabar" },
    question: { label: "Nghi vấn", cls: "badge-bronze" }
  };

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  /** Vẽ khung bài tập áp dụng nhanh ngay bên dưới mỗi chủ điểm ngữ pháp */
  function renderQuickPracticeHtml(ex) {
    if (!ex) return "";
    if (ex.type === "multiple_choice") {
      return `
        <div class="quick-ex-box" data-qex-id="${ex.id}" style="background:var(--bg-app); border:1px dashed var(--border-strong); border-radius:var(--radius-md); padding:1rem; margin-top:0.5rem;">
          <div style="font-size:0.8rem; font-weight:700; color:var(--accent-primary); margin-bottom:4px;">BÀI TẬP ÁP DỤNG NHANH · ${escapeHtml(ex.titleVi)}</div>
          <p style="font-size:0.9rem; margin-bottom:0.65rem;">${escapeHtml(ex.promptVi)}</p>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${ex.options
              .map(
                (opt, i) => `
              <button type="button" class="btn btn-secondary btn-sm" style="justify-content:flex-start; text-align:left;" data-qex-mc="${i}" data-ans="${ex.answerIndex}">
                <strong>${String.fromCharCode(65 + i)}.</strong>&nbsp;<span>${escapeHtml(opt)}</span>
              </button>`
              )
              .join("")}
          </div>
          <div class="qex-feedback" style="margin-top:0.5rem; font-size:0.86rem;"></div>
        </div>
      `;
    }

    if (ex.type === "fill_blank" && ex.questions && ex.questions[0]) {
      const q = ex.questions[0];
      return `
        <div class="quick-ex-box" data-qex-id="${ex.id}" style="background:var(--bg-app); border:1px dashed var(--border-strong); border-radius:var(--radius-md); padding:1rem; margin-top:0.5rem;">
          <div style="font-size:0.8rem; font-weight:700; color:var(--accent-primary); margin-bottom:4px;">BÀI TẬP ÁP DỤNG NHANH · ${escapeHtml(ex.titleVi)}</div>
          <p style="font-size:0.95rem; font-family:var(--font-serif-zh); font-weight:700; margin-bottom:0.6rem;">${escapeHtml(q.sentence)}</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${q.options
              .map(
                (opt) => `
              <button type="button" class="btn btn-secondary btn-sm" data-qex-fill="${escapeHtml(opt)}" data-ans="${escapeHtml(q.answer)}" data-note="${escapeHtml(q.meaningVi)}">
                ${escapeHtml(opt)}
              </button>`
              )
              .join("")}
          </div>
          <div class="qex-feedback" style="margin-top:0.5rem; font-size:0.86rem;"></div>
        </div>
      `;
    }

    if (ex.type === "sentence_order") {
      return `
        <div class="quick-ex-box" data-qex-id="${ex.id}" style="background:var(--bg-app); border:1px dashed var(--border-strong); border-radius:var(--radius-md); padding:1rem; margin-top:0.5rem;">
          <div style="font-size:0.8rem; font-weight:700; color:var(--accent-primary); margin-bottom:4px;">THỬ SẮP XẾP CÂU · ${escapeHtml(ex.titleVi)}</div>
          <p style="font-size:0.88rem; color:var(--text-secondary); margin-bottom:0.5rem;">Các từ cho sẵn: <strong>${ex.tokens.map(escapeHtml).join(" / ")}</strong></p>
          <button type="button" class="btn btn-bronze btn-sm" data-qex-reveal="${escapeHtml(ex.acceptedAnswers[0])} (${escapeHtml(ex.pinyin)}) — ${escapeHtml(ex.meaningVi)}">
            Xem đáp án chuẩn
          </button>
          <div class="qex-feedback" style="margin-top:0.5rem; font-size:0.88rem;"></div>
        </div>
      `;
    }

    return `
      <div style="margin-top:0.25rem;">
        <a href="#/practice?lesson=${ex.lessonId}" class="btn btn-secondary btn-sm">Làm bài tập áp dụng: ${escapeHtml(ex.titleVi)} →</a>
      </div>
    `;
  }

  function renderGrammarPage(container, query) {
    const course = HSKHub.utils.getActiveCourse();
    const totalLessons = HSKHub.state.lessons.length;
    const totalGrammar = HSKHub.state.grammar.length;
    const state = {
      search: "",
      lesson: (query && query.lesson) || "ALL",
      status: "ALL",
      showPinyin: true,
      showTranslation: true,
      openPracticeMap: {} // grammarId -> boolean
    };

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Hệ thống Ngữ pháp</span>
              <span class="module-banner-zh">语法精讲</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              ${totalGrammar} chủ điểm ngữ pháp trọng tâm kèm công thức, câu mẫu và nút ẩn/hiện Pinyin & bản dịch.
            </p>
          </div>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="gr-toggle-pinyin">Ẩn Pinyin ví dụ</button>
            <button type="button" class="btn btn-secondary btn-sm" id="gr-toggle-vi">Ẩn bản dịch ví dụ</button>
          </div>
        </div>

        <div class="book-card" style="padding: var(--space-4) var(--space-5);">
          <div class="filter-bar" style="grid-template-columns: 1.8fr 1fr 1fr;">
            <div class="search-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input type="search" id="gr-search-input" class="input-control" placeholder="Tìm cấu trúc (vd: 有一点, 比, 得, 还是, thời gian, lượng từ)..." aria-label="Tìm chủ điểm ngữ pháp" />
            </div>

            <select id="gr-lesson-select" class="select-control" aria-label="Lọc ngữ pháp theo bài">
              <option value="ALL">Tất cả ${totalLessons} bài</option>
              ${HSKHub.state.lessons
                .map(
                  (l) =>
                    `<option value="${l.id}" ${state.lesson === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                )
                .join("")}
            </select>

            <select id="gr-status-select" class="select-control" aria-label="Lọc trạng thái ngữ pháp">
              <option value="ALL">Mọi trạng thái</option>
              <option value="pending">Chưa hoàn thành</option>
              <option value="done">✓ Đã hoàn thành</option>
              <option value="fav">★ Đã yêu thích</option>
            </select>
          </div>

          <div class="lesson-quick-pills" id="gr-lesson-pills" style="margin-top:0.75rem;" aria-label="Chọn nhanh ngữ pháp theo bài">
            <button type="button" class="lesson-pill ${state.lesson === "ALL" ? "is-active" : ""}" data-gr-pill="ALL">Tất cả</button>
            ${HSKHub.state.lessons
              .map(
                (l) =>
                  `<button type="button" class="lesson-pill ${state.lesson === l.id ? "is-active" : ""}" data-gr-pill="${l.id}">Bài ${l.number}</button>`
              )
              .join("")}
          </div>
        </div>

        <div class="filter-summary-bar">
          <span id="gr-result-count">Đang tải...</span>
        </div>

        <div class="grammar-list" id="gr-cards-list"></div>
      </div>
    `;

    const searchInput = container.querySelector("#gr-search-input");
    const lessonSelect = container.querySelector("#gr-lesson-select");
    const statusSelect = container.querySelector("#gr-status-select");
    const togglePyBtn = container.querySelector("#gr-toggle-pinyin");
    const toggleViBtn = container.querySelector("#gr-toggle-vi");
    const countEl = container.querySelector("#gr-result-count");
    const listEl = container.querySelector("#gr-cards-list");

    function renderList() {
      const q = state.search.trim().toLowerCase();
      const qPlain = HSKHub.vocabulary.stripPinyinTones(q);

      const items = HSKHub.state.grammar.filter((g) => {
        if (state.lesson !== "ALL" && g.lessonId !== state.lesson) return false;
        const done = HSKHub.storage.isGrammarCompleted(g.id);
        const fav = HSKHub.storage.isFavorite("grammar", g.id);

        if (state.status === "done" && !done) return false;
        if (state.status === "pending" && done) return false;
        if (state.status === "fav" && !fav) return false;

        if (q) {
          const blob = `${g.title} ${g.formula} ${g.explanationVi} ${(g.examples || []).map((e) => e.hanzi + " " + e.meaningVi).join(" ")}`.toLowerCase();
          if (!blob.includes(q) && !HSKHub.vocabulary.stripPinyinTones(blob).includes(qPlain)) {
            return false;
          }
        }
        return true;
      });

      countEl.innerHTML = `Hiển thị <strong>${items.length}</strong> / ${HSKHub.state.grammar.length} chủ điểm ngữ pháp`;

      if (items.length === 0) {
        listEl.innerHTML = `
          <div class="book-card" style="text-align:center; padding:2.5rem;">
            <p style="font-weight:600;">Không tìm thấy chủ điểm ngữ pháp nào khớp bộ lọc.</p>
          </div>`;
        return;
      }

      listEl.innerHTML = items
        .map((g) => {
          const lesson = HSKHub.state.lessons.find((l) => l.id === g.lessonId);
          const isDone = HSKHub.storage.isGrammarCompleted(g.id);
          const isFav = HSKHub.storage.isFavorite("grammar", g.id);
          const relatedEx =
            g.relatedExerciseIds && g.relatedExerciseIds.length > 0
              ? HSKHub.state.exercises.find((e) => e.id === g.relatedExerciseIds[0])
              : null;
          const practiceOpen = Boolean(state.openPracticeMap[g.id]);

          const scaleHtml =
            g.scale && g.scale.length > 0
              ? `<div class="grammar-scale-row">
                  ${g.scale
                    .map(
                      (s) =>
                        `<span class="grammar-scale-chip"><strong>${escapeHtml(s.percent)}</strong> → <span style="font-family:var(--font-serif-zh); color:var(--accent-primary); font-weight:700;">${escapeHtml(s.word)}</span></span>`
                    )
                    .join("")}
                 </div>`
              : "";

          const notesHtml =
            (g.usageNotes && g.usageNotes.length > 0) || (g.commonMistakes && g.commonMistakes.length > 0)
              ? `<div class="grammar-notes-grid">
                  ${
                    g.usageNotes && g.usageNotes.length > 0
                      ? `<div class="grammar-note-panel grammar-note-panel--usage">
                          <strong>Lưu ý sử dụng:</strong>
                          <ul style="padding-left:1.1rem; margin-top:4px;">
                            ${g.usageNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
                          </ul>
                         </div>`
                      : ""
                  }
                  ${
                    g.commonMistakes && g.commonMistakes.length > 0
                      ? `<div class="grammar-note-panel grammar-note-panel--mistake">
                          <strong>Lỗi thường gặp:</strong>
                          <ul style="padding-left:1.1rem; margin-top:4px;">
                            ${g.commonMistakes.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}
                          </ul>
                         </div>`
                      : ""
                  }
                 </div>`
              : "";

          return `
            <article class="book-card grammar-card ${isDone ? "book-card--accent-left" : ""}" id="grammar-${g.id}">
              <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
                <div>
                  <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.35rem;">
                    <span class="seal-tag">Bài ${lesson ? lesson.number : g.lessonId} · Mục ${escapeHtml(g.code)}</span>
                    ${isDone ? `<span class="badge badge-jade">✓ Đã hoàn thành</span>` : ""}
                  </div>
                  <h3 style="font-size:1.25rem; font-weight:700;">${escapeHtml(g.title)}</h3>
                </div>

                <div style="display:flex; align-items:center; gap:0.5rem;">
                  <button type="button" class="fav-btn ${isFav ? "is-fav" : ""}" data-fav-grammar="${g.id}" aria-label="Yêu thích ngữ pháp" title="Lưu vào sổ tay yêu thích">
                    <svg viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                    </svg>
                  </button>
                  <button type="button" class="btn ${isDone ? "btn-primary" : "btn-secondary"} btn-sm" data-done-grammar="${g.id}">
                    ${isDone ? "✓ Đã nắm vững" : "Đánh dấu hoàn thành"}
                  </button>
                </div>
              </div>

              <div class="grammar-formula-box">
                Công thức: ${escapeHtml(g.formula)}
              </div>

              <p style="color:var(--text-secondary); font-size:0.95rem;">${escapeHtml(g.explanationVi)}</p>

              ${scaleHtml}

              <div class="grammar-examples-list">
                ${(g.examples || [])
                  .map((ex) => {
                    const b = EX_TYPE_BADGE[ex.type] || EX_TYPE_BADGE.affirmative;
                    const cleanSpeak = ex.hanzi.replace(/Cấp \d[^:]*:\s*/g, "").replace(/\[[^\]]+\]\s*/g, "");
                    return `
                      <div class="grammar-example-item">
                        <div>
                          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                            <span class="badge ${b.cls}">${b.label}</span>
                            <span class="grammar-ex-hanzi">${HSKHub.utils.renderInteractiveChineseHtml(ex.hanzi)}</span>
                          </div>
                          ${state.showPinyin ? `<div class="grammar-ex-pinyin">${HSKHub.utils.formatPinyinHtml(ex.pinyin)}</div>` : ""}
                          ${state.showTranslation ? `<div class="grammar-ex-vi">${escapeHtml(ex.meaningVi)}</div>` : ""}
                        </div>
                        <button type="button" class="btn btn-icon btn-sm" data-speak="${escapeHtml(cleanSpeak)}" aria-label="Nghe câu mẫu" title="Nghe phát âm câu mẫu">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                          </svg>
                        </button>
                      </div>
                    `;
                  })
                  .join("")}
              </div>

              ${notesHtml}

              ${
                relatedEx
                  ? `<div style="display:flex; align-items:center; justify-content:flex-end; gap:0.75rem; flex-wrap:wrap; padding-top:0.5rem; border-top:1px solid var(--border-subtle);">
                      <button type="button" class="btn btn-bronze btn-sm" data-toggle-qex="${g.id}">
                        ${practiceOpen ? "Thu gọn bài tập áp dụng" : "Luyện tập áp dụng ngay"}
                      </button>
                     </div>`
                  : ""
              }

              ${practiceOpen && relatedEx ? renderQuickPracticeHtml(relatedEx) : ""}
            </article>
          `;
        })
        .join("");

      // Gắn sự kiện tương tác
      listEl.querySelectorAll("[data-speak]").forEach((btn) => {
        btn.addEventListener("click", () => HSKHub.speak(btn.getAttribute("data-speak"), btn));
      });

      listEl.querySelectorAll("[data-fav-grammar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const gid = btn.getAttribute("data-fav-grammar");
          const added = HSKHub.storage.toggleFavorite("grammar", gid);
          HSKHub.utils.showToast(added ? "Đã lưu chủ điểm ngữ pháp vào Yêu thích." : "Đã bỏ khỏi Yêu thích.");
          renderList();
        });
      });

      listEl.querySelectorAll("[data-done-grammar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const gid = btn.getAttribute("data-done-grammar");
          const done = HSKHub.storage.toggleGrammarCompleted(gid);
          HSKHub.utils.refreshTopbarStreak();
          HSKHub.utils.showToast(done ? "Đã đánh dấu hoàn thành chủ điểm ngữ pháp!" : "Đã bỏ đánh dấu hoàn thành.");
          renderList();
        });
      });

      listEl.querySelectorAll("[data-toggle-qex]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const gid = btn.getAttribute("data-toggle-qex");
          state.openPracticeMap[gid] = !state.openPracticeMap[gid];
          renderList();
        });
      });

      // Chấm điểm bài tập nhanh ngay trong thẻ ngữ pháp
      listEl.querySelectorAll("[data-qex-mc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const box = btn.closest(".quick-ex-box");
          const picked = Number(btn.getAttribute("data-qex-mc"));
          const ans = Number(btn.getAttribute("data-ans"));
          const fb = box.querySelector(".qex-feedback");
          if (picked === ans) {
            fb.innerHTML = `<span style="color:var(--status-success); font-weight:700;">✓ Chính xác! Bạn đã hiểu đúng cấu trúc này.</span>`;
          } else {
            fb.innerHTML = `<span style="color:var(--accent-primary); font-weight:700;">✗ Chưa đúng, hãy thử chọn phương án khác nhé!</span>`;
          }
        });
      });

      listEl.querySelectorAll("[data-qex-fill]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const box = btn.closest(".quick-ex-box");
          const picked = btn.getAttribute("data-qex-fill");
          const ans = btn.getAttribute("data-ans");
          const note = btn.getAttribute("data-note");
          const fb = box.querySelector(".qex-feedback");
          if (picked === ans) {
            fb.innerHTML = `<span style="color:var(--status-success); font-weight:700;">✓ Chính xác (${escapeHtml(ans)})!</span> ${escapeHtml(note)}`;
          } else {
            fb.innerHTML = `<span style="color:var(--accent-primary); font-weight:700;">✗ Chưa đúng, thử lại nhé!</span>`;
          }
        });
      });

      listEl.querySelectorAll("[data-qex-reveal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const box = btn.closest(".quick-ex-box");
          const fb = box.querySelector(".qex-feedback");
          fb.innerHTML = `<strong style="color:var(--status-success);">Đáp án:</strong> ${escapeHtml(btn.getAttribute("data-qex-reveal"))}`;
        });
      });
    }

    function syncGrLessonPills() {
      container.querySelectorAll("[data-gr-pill]").forEach((p) => {
        p.classList.toggle("is-active", p.getAttribute("data-gr-pill") === state.lesson);
      });
    }

    container.querySelectorAll("[data-gr-pill]").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.lesson = pill.getAttribute("data-gr-pill");
        lessonSelect.value = state.lesson;
        HSKHub.storage.setLastActiveLesson(state.lesson, course.id);
        if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
        syncGrLessonPills();
        renderList();
      });
    });

    searchInput.addEventListener("input", () => {
      state.search = searchInput.value;
      renderList();
    });
    lessonSelect.addEventListener("change", () => {
      state.lesson = lessonSelect.value;
      HSKHub.storage.setLastActiveLesson(state.lesson, course.id);
      if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
      syncGrLessonPills();
      renderList();
    });
    statusSelect.addEventListener("change", () => {
      state.status = statusSelect.value;
      renderList();
    });
    togglePyBtn.addEventListener("click", () => {
      state.showPinyin = !state.showPinyin;
      togglePyBtn.textContent = state.showPinyin ? "Ẩn Pinyin ví dụ" : "Hiện Pinyin ví dụ";
      renderList();
    });
    toggleViBtn.addEventListener("click", () => {
      state.showTranslation = !state.showTranslation;
      toggleViBtn.textContent = state.showTranslation ? "Ẩn bản dịch ví dụ" : "Hiện bản dịch ví dụ";
      renderList();
    });

    renderList();
  }

  HSKHub.grammar = {
    renderGrammarPage
  };
})(window);
