/* ==========================================================================
   NOTEBOOK.JS – Phân hệ Sổ tay Cá nhân (#/notebook)
   5 ngăn quản lý kiến thức riêng lưu bền vững trên LocalStorage:
   1. Từ yêu thích (favorites.vocabulary)
   2. Ngữ pháp đã lưu (favorites.grammar)
   3. Câu tự đặt (notebook.customSentences – hỗ trợ ghép âm MP3 tĩnh!)
   4. Câu làm sai (notebook.wrongAnswers – tự đồng bộ từ Luyện tập)
   5. Ghi chú riêng (notebook.notes)
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  const TABS = [
    { id: "vocab", label: "Từ yêu thích" },
    { id: "grammar", label: "Ngữ pháp đã lưu" },
    { id: "sentences", label: "Câu tự đặt" },
    { id: "wrong", label: "Câu làm sai" },
    { id: "notes", label: "Ghi chú riêng" }
  ];

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  function formatShortTime(ts) {
    if (!ts) return "";
    try {
      return new Date(ts).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      });
    } catch (_) {
      return "";
    }
  }

  function renderNotebookPage(container, query) {
    const state = {
      tab: (query && query.tab) || "vocab",
      search: "",
      editingSentenceId: null,
      editingNoteId: null
    };
    if (!TABS.some((t) => t.id === state.tab)) state.tab = "vocab";

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Sổ tay Cá nhân</span>
              <span class="module-banner-zh">个人笔记</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              Lưu giữ từ vựng và ngữ pháp trọng tâm, tự đặt câu tiếng Trung có phát âm, theo dõi câu làm sai và viết mẹo nhớ riêng.
            </p>
          </div>

          <div class="search-input-wrap" style="min-width:240px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="search" id="nb-search-input" class="input-control" placeholder="Tìm trong sổ tay..." aria-label="Tìm kiếm trong sổ tay" />
          </div>
        </div>

        <!-- 5 NGĂN SỔ TAY -->
        <div class="mode-tabs" id="nb-tabs" role="tablist" aria-label="Các mục sổ tay cá nhân"></div>

        <!-- NỘI DUNG NGĂN ĐANG CHỌN -->
        <div id="nb-content" class="module-page" style="gap: var(--space-4);"></div>
      </div>
    `;

    const searchInput = container.querySelector("#nb-search-input");
    const tabsEl = container.querySelector("#nb-tabs");
    const contentEl = container.querySelector("#nb-content");

    function getCounts() {
      const favs = HSKHub.storage.readKey("favorites") || {};
      const nb = HSKHub.storage.getNotebook() || {};
      return {
        vocab: (favs.vocabulary || []).length,
        grammar: (favs.grammar || []).length,
        sentences: (nb.customSentences || []).length,
        wrong: (nb.wrongAnswers || []).length,
        notes: (nb.notes || []).length
      };
    }

    function renderTabs() {
      const counts = getCounts();
      tabsEl.innerHTML = TABS.map((t) => {
        const active = state.tab === t.id;
        return `
          <button type="button" role="tab" class="mode-tab ${active ? "is-active" : ""}" data-nb-tab="${t.id}" aria-selected="${active}">
            <span>${escapeHtml(t.label)}</span>
            <span class="badge ${active ? "badge-bronze" : "badge-cinnabar"}" style="padding:1px 6px; font-size:0.7rem;">${counts[t.id] || 0}</span>
          </button>
        `;
      }).join("");

      tabsEl.querySelectorAll("[data-nb-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.tab = btn.getAttribute("data-nb-tab");
          state.editingSentenceId = null;
          state.editingNoteId = null;
          renderTabs();
          renderActiveTabContent();
        });
      });
    }

    function matchesSearch(textBlob) {
      const q = state.search.trim().toLowerCase();
      if (!q) return true;
      const plainQ = HSKHub.vocabulary.stripPinyinTones(q);
      const low = String(textBlob || "").toLowerCase();
      return low.includes(q) || HSKHub.vocabulary.stripPinyinTones(low).includes(plainQ);
    }

    function renderActiveTabContent() {
      if (state.tab === "vocab") {
        renderFavVocabTab();
      } else if (state.tab === "grammar") {
        renderFavGrammarTab();
      } else if (state.tab === "sentences") {
        renderCustomSentencesTab();
      } else if (state.tab === "wrong") {
        renderWrongAnswersTab();
      } else {
        renderPersonalNotesTab();
      }
    }

    /* 1. NGĂN TỪ VỰNG YÊU THÍCH */
    function renderFavVocabTab() {
      const favIds = (HSKHub.storage.readKey("favorites") || {}).vocabulary || [];
      const words = (HSKHub.state.vocabulary || []).filter(
        (w) => favIds.includes(w.id) && matchesSearch(`${w.hanzi} ${w.pinyin} ${w.meaningVi}`)
      );

      if (favIds.length === 0) {
        contentEl.innerHTML = `
          <div class="book-card empty-state-box" style="padding:2.5rem 1.5rem;">
            <p style="font-weight:600; font-size:1rem;">Chưa có từ vựng yêu thích nào.</p>
            <p style="font-size:0.86rem; color:var(--text-muted);">Bấm biểu tượng ngôi sao ★ trên thẻ từ ở kho Từ vựng để lưu vào đây.</p>
            <a href="#/vocabulary" class="btn btn-primary btn-sm" style="margin-top:0.5rem;">Mở kho Từ vựng</a>
          </div>`;
        return;
      }

      contentEl.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
          <span style="font-size:0.88rem; color:var(--text-secondary);">Đã lưu <strong>${words.length}</strong> từ vựng</span>
          <a href="#/flashcard?lesson=FAV" class="btn btn-primary btn-sm">Ôn Flashcard bộ từ này</a>
        </div>

        <div class="vocab-grid">
          ${words
            .map((w) => {
              const lnum = HSKHub.utils.getLessonNumber(w.lessonId);
              return `
                <article class="book-card vocab-card" data-nb-open-vocab="${w.id}" style="cursor:pointer;">
                  <div>
                    <div class="vocab-card-top">
                      <span class="seal-tag">Bài ${lnum}</span>
                      <span class="badge badge-bronze">${escapeHtml(w.posLabelVi)}</span>
                    </div>
                    <div style="margin-top:0.45rem;">
                      <div class="vocab-hanzi">${escapeHtml(w.hanzi)}</div>
                      <div class="vocab-pinyin">${HSKHub.utils.formatPinyinHtml(w.pinyin)}</div>
                    </div>
                    <div class="vocab-meaning" style="margin-top:0.35rem;">${escapeHtml(w.meaningVi)}</div>
                  </div>

                  <div class="vocab-card-actions">
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-icon btn-sm" data-nb-speak="${escapeHtml(w.hanzi)}" title="Phát âm">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                        </svg>
                      </button>
                      <a href="#/writing?lesson=${w.lessonId}&word=${w.id}" class="btn btn-secondary btn-sm" data-nb-stop>Tập viết</a>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" data-nb-unfav-vocab="${w.id}">Bỏ lưu</button>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `;

      contentEl.querySelectorAll("[data-nb-speak]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          HSKHub.speak(btn.getAttribute("data-nb-speak"), btn);
        });
      });

      contentEl.querySelectorAll("[data-nb-stop]").forEach((a) => {
        a.addEventListener("click", (e) => e.stopPropagation());
      });

      contentEl.querySelectorAll("[data-nb-unfav-vocab]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          HSKHub.storage.toggleFavorite("vocabulary", btn.getAttribute("data-nb-unfav-vocab"));
          renderTabs();
          renderFavVocabTab();
        });
      });

      contentEl.querySelectorAll("[data-nb-open-vocab]").forEach((card) => {
        card.addEventListener("click", () => {
          const word = HSKHub.state.vocabulary.find((v) => v.id === card.getAttribute("data-nb-open-vocab"));
          if (word && HSKHub.vocabulary) {
            HSKHub.vocabulary.openVocabDetailModal(word, () => {
              renderTabs();
              renderFavVocabTab();
            });
          }
        });
      });
    }

    /* 2. NGĂN NGỮ PHÁP ĐÃ LƯU */
    function renderFavGrammarTab() {
      const favIds = (HSKHub.storage.readKey("favorites") || {}).grammar || [];
      const items = (HSKHub.state.grammar || []).filter(
        (g) => favIds.includes(g.id) && matchesSearch(`${g.title} ${g.formula} ${g.explanationVi}`)
      );

      if (favIds.length === 0) {
        contentEl.innerHTML = `
          <div class="book-card empty-state-box" style="padding:2.5rem 1.5rem;">
            <p style="font-weight:600; font-size:1rem;">Chưa có chủ điểm ngữ pháp nào được đánh dấu sao.</p>
            <p style="font-size:0.86rem; color:var(--text-muted);">Bấm biểu tượng ★ ở góc phải mỗi thẻ Ngữ pháp để lưu công thức quan trọng.</p>
            <a href="#/grammar" class="btn btn-primary btn-sm" style="margin-top:0.5rem;">Mở hệ thống Ngữ pháp</a>
          </div>`;
        return;
      }

      contentEl.innerHTML = `
        <div class="grammar-list">
          ${items
            .map((g) => {
              const lnum = HSKHub.utils.getLessonNumber(g.lessonId);
              const firstEx = g.examples && g.examples[0];
              return `
                <article class="book-card grammar-card">
                  <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; flex-wrap:wrap;">
                    <div>
                      <span class="seal-tag">Bài ${lnum} · Mục ${escapeHtml(g.code)}</span>
                      <h3 style="font-size:1.15rem; font-weight:700; margin-top:0.35rem;">${escapeHtml(g.title)}</h3>
                    </div>
                    <div style="display:flex; gap:0.5rem;">
                      <a href="#/grammar?lesson=${g.lessonId}" class="btn btn-secondary btn-sm">Xem đầy đủ</a>
                      <button type="button" class="btn btn-secondary btn-sm" data-nb-unfav-gr="${g.id}">Bỏ lưu</button>
                    </div>
                  </div>

                  <div class="grammar-formula-box">Công thức: ${escapeHtml(g.formula)}</div>
                  <p style="font-size:0.92rem; color:var(--text-secondary);">${escapeHtml(g.explanationVi)}</p>

                  ${
                    firstEx
                      ? `<div class="grammar-example-item">
                          <div>
                            <div class="grammar-ex-hanzi">${HSKHub.utils.renderInteractiveChineseHtml(firstEx.hanzi)}</div>
                            <div class="grammar-ex-pinyin">${HSKHub.utils.formatPinyinHtml(firstEx.pinyin)}</div>
                            <div class="grammar-ex-vi">${escapeHtml(firstEx.meaningVi)}</div>
                          </div>
                          <button type="button" class="btn btn-icon btn-sm" data-nb-speak="${escapeHtml(firstEx.hanzi)}" title="Nghe ví dụ">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                            </svg>
                          </button>
                         </div>`
                      : ""
                  }
                </article>
              `;
            })
            .join("")}
        </div>
      `;

      contentEl.querySelectorAll("[data-nb-speak]").forEach((btn) => {
        btn.addEventListener("click", () => HSKHub.speak(btn.getAttribute("data-nb-speak"), btn));
      });

      contentEl.querySelectorAll("[data-nb-unfav-gr]").forEach((btn) => {
        btn.addEventListener("click", () => {
          HSKHub.storage.toggleFavorite("grammar", btn.getAttribute("data-nb-unfav-gr"));
          renderTabs();
          renderFavGrammarTab();
        });
      });
    }

    /* 3. NGĂN CÂU TIẾNG TRUNG TỰ ĐẶT */
    function renderCustomSentencesTab() {
      const nb = HSKHub.storage.getNotebook() || {};
      const allSentences = nb.customSentences || [];
      const editingObj = state.editingSentenceId
        ? allSentences.find((s) => s.id === state.editingSentenceId)
        : null;

      const filtered = allSentences.filter((s) =>
        matchesSearch(`${s.hanzi} ${s.pinyin} ${s.meaningVi}`)
      );

      contentEl.innerHTML = `
        <form class="book-card" id="nb-sentence-form" style="display:flex; flex-direction:column; gap:var(--space-3);">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
            <strong style="font-size:1rem;">${editingObj ? "Chỉnh sửa mẫu câu" : "Thêm mẫu câu tiếng Trung tự đặt"}</strong>
            ${editingObj ? `<button type="button" class="btn btn-secondary btn-sm" id="nb-cancel-edit-s">Hủy sửa</button>` : ""}
          </div>

          <div class="notebook-form-grid">
            <div>
              <label for="nb-s-hanzi" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Câu chữ Hán *</label>
              <input type="text" id="nb-s-hanzi" class="input-control" required value="${escapeHtml(editingObj ? editingObj.hanzi : "")}" placeholder="Ví dụ: 周末我常和家人一起喝茶。" style="font-family:var(--font-serif-zh); font-size:1.05rem;" />
            </div>

            <div>
              <label for="nb-s-lesson" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Thuộc bài</label>
              <select id="nb-s-lesson" class="select-control">
                ${HSKHub.state.lessons
                  .map(
                    (l) =>
                      `<option value="${l.id}" ${editingObj && editingObj.lessonId === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                  )
                  .join("")}
              </select>
            </div>
          </div>

          <div class="notebook-form-grid">
            <div>
              <label for="nb-s-pinyin" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Pinyin</label>
              <input type="text" id="nb-s-pinyin" class="input-control" value="${escapeHtml(editingObj ? editingObj.pinyin : "")}" placeholder="Tuỳ chọn ghi Pinyin..." />
            </div>

            <div>
              <label for="nb-s-vi" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Nghĩa tiếng Việt</label>
              <input type="text" id="nb-s-vi" class="input-control" value="${escapeHtml(editingObj ? editingObj.meaningVi : "")}" placeholder="Ví dụ: Cuối tuần tôi thường uống trà cùng gia đình." />
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">${editingObj ? "Lưu thay đổi" : "+ Lưu mẫu câu"}</button>
          </div>
        </form>

        ${
          filtered.length === 0
            ? `<div class="book-card empty-state-box">
                <p>Chưa có mẫu câu tự đặt nào. Hãy thử tự đặt 1 câu bằng từ vựng đã học và bấm nút Loa để nghe ghép âm nhé!</p>
               </div>`
            : `<div style="display:flex; flex-direction:column; gap:var(--space-3);">
                ${filtered
                  .map((s) => {
                    const lnum = HSKHub.utils.getLessonNumber(s.lessonId);
                    return `
                      <article class="book-card" style="padding:var(--space-4) var(--space-5); display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
                        <div style="flex:1; min-width:220px;">
                          <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:4px;">
                            <span class="seal-tag">Bài ${lnum}</span>
                            <span style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(formatShortTime(s.updatedAt))}</span>
                          </div>
                          <div style="font-family:var(--font-serif-zh); font-size:1.25rem; font-weight:700;">
                            ${HSKHub.utils.renderInteractiveChineseHtml(s.hanzi)}
                          </div>
                          ${s.pinyin ? `<div style="font-size:0.9rem; margin-top:2px;">${HSKHub.utils.formatPinyinHtml(s.pinyin)}</div>` : ""}
                          ${s.meaningVi ? `<div style="font-size:0.9rem; color:var(--text-secondary); margin-top:2px;">${escapeHtml(s.meaningVi)}</div>` : ""}
                        </div>

                        <div style="display:flex; gap:6px; align-items:center;">
                          <button type="button" class="btn btn-bronze btn-sm" data-nb-speak="${escapeHtml(s.hanzi)}">Nghe</button>
                          <button type="button" class="btn btn-secondary btn-sm" data-nb-edit-s="${s.id}">Sửa</button>
                          <button type="button" class="btn btn-secondary btn-sm" data-nb-del-s="${s.id}">Xóa</button>
                        </div>
                      </article>
                    `;
                  })
                  .join("")}
               </div>`
        }
      `;

      const form = contentEl.querySelector("#nb-sentence-form");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const hanzi = contentEl.querySelector("#nb-s-hanzi").value.trim();
        if (!hanzi) return;
        HSKHub.storage.saveCustomSentence({
          id: state.editingSentenceId,
          lessonId: contentEl.querySelector("#nb-s-lesson").value,
          hanzi,
          pinyin: contentEl.querySelector("#nb-s-pinyin").value,
          meaningVi: contentEl.querySelector("#nb-s-vi").value
        });
        const wasEdit = Boolean(state.editingSentenceId);
        state.editingSentenceId = null;
        HSKHub.utils.showToast(wasEdit ? "Đã cập nhật mẫu câu!" : "Đã lưu mẫu câu mới vào Sổ tay!");
        renderTabs();
        renderCustomSentencesTab();
      });

      const cancelBtn = contentEl.querySelector("#nb-cancel-edit-s");
      if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
          state.editingSentenceId = null;
          renderCustomSentencesTab();
        });
      }

      contentEl.querySelectorAll("[data-nb-speak]").forEach((btn) => {
        btn.addEventListener("click", () => HSKHub.speak(btn.getAttribute("data-nb-speak"), btn));
      });

      contentEl.querySelectorAll("[data-nb-edit-s]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.editingSentenceId = btn.getAttribute("data-nb-edit-s");
          renderCustomSentencesTab();
        });
      });

      contentEl.querySelectorAll("[data-nb-del-s]").forEach((btn) => {
        btn.addEventListener("click", () => {
          HSKHub.storage.deleteCustomSentence(btn.getAttribute("data-nb-del-s"));
          renderTabs();
          renderCustomSentencesTab();
        });
      });
    }

    /* 4. NGĂN CÂU LÀM SAI CẦN KHẮC PHỤC */
    function renderWrongAnswersTab() {
      const nb = HSKHub.storage.getNotebook() || {};
      const list = (nb.wrongAnswers || []).filter((w) =>
        matchesSearch(`${w.titleVi} ${w.prompt} ${w.correctAnswer} ${w.explanationVi}`)
      );

      if ((nb.wrongAnswers || []).length === 0) {
        contentEl.innerHTML = `
          <div class="book-card empty-state-box" style="padding:2.5rem 1.5rem;">
            <p style="font-weight:600; font-size:1rem;">Tuyệt vời! Hiện không có câu trả lời sai nào tồn đọng.</p>
            <p style="font-size:0.86rem; color:var(--text-muted);">Khi bạn làm bài trong phần Luyện tập, những câu nhầm lẫn sẽ tự động ghi lại tại đây để tiện ôn lại.</p>
            <a href="#/practice" class="btn btn-primary btn-sm" style="margin-top:0.5rem;">Sang trang Luyện tập</a>
          </div>`;
        return;
      }

      contentEl.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:var(--space-3);">
          ${list
            .map((item) => {
              const lnum = HSKHub.utils.getLessonNumber(item.lessonId);
              return `
                <article class="book-card book-card--accent-left" style="padding:var(--space-4) var(--space-5); display:flex; flex-direction:column; gap:0.5rem;">
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                      <span class="seal-tag">Bài ${lnum}</span>
                      <strong>${escapeHtml(item.titleVi)}</strong>
                      ${item.wrongCount > 1 ? `<span class="badge badge-cinnabar">Sai ${item.wrongCount} lần</span>` : ""}
                    </div>

                    <div style="display:flex; gap:6px;">
                      ${
                        item.exerciseId
                          ? `<a href="#/practice?lesson=${item.lessonId}&ex=${item.exerciseId}" class="btn btn-bronze btn-sm">Làm lại bài</a>`
                          : ""
                      }
                      <button type="button" class="btn btn-secondary btn-sm" data-nb-resolve-wrong="${item.id}">✓ Đã nắm vững</button>
                    </div>
                  </div>

                  <div style="font-size:0.95rem; font-weight:600;">Đề bài: ${escapeHtml(item.prompt)}</div>
                  <div style="font-size:0.9rem;">
                    <span>Bạn đã chọn: <del style="color:var(--accent-primary);">${escapeHtml(item.userAnswer)}</del></span>
                    &nbsp;→&nbsp;
                    <span>Đáp án đúng: <strong style="color:var(--status-success); font-family:var(--font-serif-zh); font-size:1.05rem;">${escapeHtml(item.correctAnswer)}</strong></span>
                  </div>
                  ${
                    item.explanationVi
                      ? `<div style="font-size:0.85rem; color:var(--text-secondary); background:var(--bg-app); padding:0.45rem 0.75rem; border-radius:var(--radius-sm);">${escapeHtml(item.explanationVi)}</div>`
                      : ""
                  }
                </article>
              `;
            })
            .join("")}
        </div>
      `;

      contentEl.querySelectorAll("[data-nb-resolve-wrong]").forEach((btn) => {
        btn.addEventListener("click", () => {
          HSKHub.storage.removeWrongAnswerLog(btn.getAttribute("data-nb-resolve-wrong"));
          HSKHub.utils.showToast("Đã đánh dấu khắc phục xong câu sai!");
          renderTabs();
          renderWrongAnswersTab();
        });
      });
    }

    /* 5. NGĂN GHI CHÚ RIÊNG */
    function renderPersonalNotesTab() {
      const nb = HSKHub.storage.getNotebook() || {};
      const allNotes = nb.notes || [];
      const editingNote = state.editingNoteId
        ? allNotes.find((n) => n.id === state.editingNoteId)
        : null;

      const filtered = allNotes.filter((n) => matchesSearch(`${n.title} ${n.content}`));

      contentEl.innerHTML = `
        <form class="book-card" id="nb-note-form" style="display:flex; flex-direction:column; gap:var(--space-3);">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
            <strong style="font-size:1rem;">${editingNote ? "Chỉnh sửa ghi chú" : "Tạo ghi chú học tập mới"}</strong>
            ${editingNote ? `<button type="button" class="btn btn-secondary btn-sm" id="nb-cancel-edit-n">Hủy sửa</button>` : ""}
          </div>

          <div class="notebook-form-grid">
            <div>
              <label for="nb-n-title" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Tiêu đề ghi chú *</label>
              <input type="text" id="nb-n-title" class="input-control" required value="${escapeHtml(editingNote ? editingNote.title : "")}" placeholder="Ví dụ: Mẹo phân biệt 会 và 知道..." />
            </div>

            <div>
              <label for="nb-n-lesson" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Gắn với bài học</label>
              <select id="nb-n-lesson" class="select-control">
                <option value="ALL">Chung toàn khóa</option>
                ${HSKHub.state.lessons
                  .map(
                    (l) =>
                      `<option value="${l.id}" ${editingNote && editingNote.lessonId === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                  )
                  .join("")}
              </select>
            </div>
          </div>

          <div>
            <label for="nb-n-content" style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">Nội dung ghi chú *</label>
            <textarea id="nb-n-content" class="input-control" rows="3" required placeholder="Ghi lại mẹo nhớ chữ Hán, lưu ý thanh điệu hoặc từ vựng mở rộng..." style="resize:vertical;">${escapeHtml(editingNote ? editingNote.content : "")}</textarea>
          </div>

          <div style="display:flex; justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">${editingNote ? "Lưu cập nhật" : "+ Lưu ghi chú"}</button>
          </div>
        </form>

        ${
          filtered.length === 0
            ? `<div class="book-card empty-state-box">
                <p>Chưa có ghi chú cá nhân nào.</p>
               </div>`
            : `<div style="display:flex; flex-direction:column; gap:var(--space-3);">
                ${filtered
                  .map((n) => {
                    const lLabel =
                      n.lessonId && n.lessonId !== "ALL"
                        ? `Bài ${HSKHub.utils.getLessonNumber(n.lessonId)}`
                        : "Chung";
                    return `
                      <article class="book-card" style="padding:var(--space-4) var(--space-5); display:flex; flex-direction:column; gap:0.45rem;">
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
                          <div style="display:flex; align-items:center; gap:0.5rem;">
                            <span class="seal-tag">${escapeHtml(lLabel)}</span>
                            <strong style="font-size:1.05rem;">${escapeHtml(n.title)}</strong>
                          </div>
                          <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(formatShortTime(n.updatedAt))}</span>
                            <button type="button" class="btn btn-secondary btn-sm" data-nb-edit-n="${n.id}">Sửa</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-nb-del-n="${n.id}">Xóa</button>
                          </div>
                        </div>
                        <p style="font-size:0.92rem; color:var(--text-secondary); white-space:pre-wrap;">${escapeHtml(n.content)}</p>
                      </article>
                    `;
                  })
                  .join("")}
               </div>`
        }
      `;

      const form = contentEl.querySelector("#nb-note-form");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = contentEl.querySelector("#nb-n-title").value.trim();
        const content = contentEl.querySelector("#nb-n-content").value.trim();
        if (!title || !content) return;
        HSKHub.storage.savePersonalNote({
          id: state.editingNoteId,
          lessonId: contentEl.querySelector("#nb-n-lesson").value,
          title,
          content
        });
        const wasEdit = Boolean(state.editingNoteId);
        state.editingNoteId = null;
        HSKHub.utils.showToast(wasEdit ? "Đã cập nhật ghi chú!" : "Đã lưu ghi chú mới!");
        renderTabs();
        renderPersonalNotesTab();
      });

      const cancelBtn = contentEl.querySelector("#nb-cancel-edit-n");
      if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
          state.editingNoteId = null;
          renderPersonalNotesTab();
        });
      }

      contentEl.querySelectorAll("[data-nb-edit-n]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.editingNoteId = btn.getAttribute("data-nb-edit-n");
          renderPersonalNotesTab();
        });
      });

      contentEl.querySelectorAll("[data-nb-del-n]").forEach((btn) => {
        btn.addEventListener("click", () => {
          HSKHub.storage.deletePersonalNote(btn.getAttribute("data-nb-del-n"));
          renderTabs();
          renderPersonalNotesTab();
        });
      });
    }

    searchInput.addEventListener("input", () => {
      state.search = searchInput.value;
      renderActiveTabContent();
    });

    renderTabs();
    renderActiveTabContent();
  }

  HSKHub.notebook = {
    renderNotebookPage
  };
})(window);
