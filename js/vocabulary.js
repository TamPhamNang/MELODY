/* ==========================================================================
   VOCABULARY.JS – Phân hệ Quản lý & Tra cứu Từ vựng HSK 1 (372 từ Bài 2–12)
   Hỗ trợ: Tìm kiếm Hán tự / Pinyin (có hoặc không dấu) / Nghĩa tiếng Việt,
   Lọc theo bài học, từ loại, trạng thái học, yêu thích, phát âm & xem chi tiết.
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  const STATUS_META = {
    new: { label: "Chưa học", badgeClass: "badge-bronze" },
    learning: { label: "Đang học", badgeClass: "badge-warning" },
    mastered: { label: "Đã thuộc", badgeClass: "badge-jade" },
    review: { label: "Cần ôn tập", badgeClass: "badge-cinnabar" }
  };

  /** Bỏ dấu thanh điệu Pinyin & dấu tiếng Việt cơ bản để tìm kiếm linh hoạt */
  function stripPinyinTones(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ü/g, "v")
      .trim();
  }

  const POS_GROUPS = [
    { value: "ALL", label: "Tất cả từ loại", shortLabel: "Tất cả loại" },
    { value: "N", label: "Danh từ", shortLabel: "Danh từ" },
    { value: "V", label: "Động từ", shortLabel: "Động từ" },
    { value: "Adj", label: "Tính từ", shortLabel: "Tính từ" },
    { value: "Adv", label: "Phó từ", shortLabel: "Phó từ" },
    { value: "Pron", label: "Đại từ / Từ hỏi", shortLabel: "Đại từ" },
    { value: "M", label: "Lượng từ", shortLabel: "Lượng từ" },
    { value: "Num", label: "Số từ", shortLabel: "Số từ" },
    { value: "PrepConj", label: "Giới từ / Liên từ", shortLabel: "Giới / Liên từ" },
    { value: "PropN", label: "Tên riêng / Địa danh", shortLabel: "Tên riêng" }
  ];

  function matchesPosGroup(wordPos, group) {
    if (!group || group === "ALL") return true;
    const raw = String(wordPos || "");
    if (group === "PrepConj") {
      return raw === "Prep" || raw === "Conj" || raw === "Part" || raw === "Intj";
    }
    return raw.split("/").includes(group);
  }

  function getPrimaryPosGroupKey(wordPos) {
    const raw = String(wordPos || "");
    for (let i = 1; i < POS_GROUPS.length; i++) {
      if (matchesPosGroup(raw, POS_GROUPS[i].value)) return POS_GROUPS[i].value;
    }
    return "N";
  }

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  /** Hiển thị Modal Chi tiết Từ vựng */
  function openVocabDetailModal(word, onUpdateCallback) {
    let overlay = document.getElementById("vocab-detail-modal");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "vocab-detail-modal";
      overlay.className = "modal-overlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      document.body.appendChild(overlay);

      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeDetail();
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && overlay.classList.contains("is-open")) closeDetail();
      });
    }

    function closeDetail() {
      overlay.classList.remove("is-open");
    }

    function renderModalContent() {
      const prog = HSKHub.storage.getVocabEntry(word.id);
      const isFav = HSKHub.storage.isFavorite("vocabulary", word.id);
      const statusInfo = STATUS_META[prog.status] || STATUS_META.new;
      const lesson = HSKHub.state.lessons.find((l) => l.id === word.lessonId);

      const variantsHtml =
        word.variants && word.variants.length > 0
          ? `<div style="display:flex; flex-direction:column; gap:4px;">
              ${word.variants
                .map(
                  (v) =>
                    `<div class="vocab-variant-note">Biến thể / Từ tương đương: <strong>${escapeHtml(v.hanzi)}</strong> (${escapeHtml(v.pinyin)}) — ${escapeHtml(v.note)}</div>`
                )
                .join("")}
             </div>`
          : "";

      overlay.innerHTML = `
        <div class="detail-dialog">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem;">
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span class="seal-tag">Bài ${lesson ? lesson.number : word.lessonId}</span>
              <span class="badge ${statusInfo.badgeClass}">${statusInfo.label}${prog.status === "learning" ? ` (${prog.correctStreak}/3)` : ""}</span>
              <span class="badge badge-bronze">${escapeHtml(word.posLabelVi)}</span>
            </div>
            <button type="button" class="btn btn-icon btn-sm" id="close-vocab-detail" aria-label="Đóng chi tiết từ vựng">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
            <div>
              <div class="detail-hanzi-hero">${escapeHtml(word.hanzi)}</div>
              <div style="font-size:1.25rem; font-weight:600;">${HSKHub.utils.formatPinyinHtml(word.pinyin)}</div>
            </div>
            <div style="display:flex; gap:0.5rem;">
              <button type="button" class="btn btn-primary btn-sm" id="detail-speak-word">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                </svg>
                <span>Phát âm</span>
              </button>
              <button type="button" class="fav-btn ${isFav ? "is-fav" : ""}" id="detail-fav-btn" aria-label="Đánh dấu yêu thích" title="Yêu thích">
                <svg viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
              </button>
            </div>
          </div>

          <div>
            <div style="font-size:0.8rem; color:var(--text-muted); text-transform:uppercase; font-weight:600;">Nghĩa tiếng Việt</div>
            <div style="font-size:1.12rem; font-weight:600; margin-top:2px;">${escapeHtml(word.meaningVi)}</div>
            ${variantsHtml}
          </div>

          ${
            word.example && word.example.hanzi
              ? `<div class="detail-example-box">
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
                    <span style="font-size:0.78rem; font-weight:700; color:var(--accent-secondary-text);">VÍ DỤ TRONG BÀI</span>
                    <button type="button" class="btn btn-secondary btn-sm" id="detail-speak-ex" style="min-height:30px; padding:0.2rem 0.6rem;">
                      Nghe câu ví dụ
                    </button>
                  </div>
                  <div style="font-family:var(--font-serif-zh); font-size:1.2rem; font-weight:700;">${HSKHub.utils.renderInteractiveChineseHtml(word.example.hanzi)}</div>
                  <div style="font-size:0.9rem;">${HSKHub.utils.formatPinyinHtml(word.example.pinyin)}</div>
                  <div style="font-size:0.9rem; color:var(--text-secondary);">${escapeHtml(word.example.meaningVi)}</div>
                </div>`
              : ""
          }

          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap; padding-top:0.5rem; border-top:1px solid var(--border-subtle);">
            <span style="font-size:0.84rem; color:var(--text-secondary);">Đặt trạng thái học:</span>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${Object.keys(STATUS_META)
                .map(
                  (st) =>
                    `<button type="button" class="goal-pill ${prog.status === st ? "is-active" : ""}" data-set-status="${st}">
                      ${STATUS_META[st].label}
                    </button>`
                )
                .join("")}
            </div>
          </div>

          <div style="display:flex; gap:0.6rem; flex-wrap:wrap; justify-content:flex-end;">
            <button type="button" class="btn btn-secondary btn-sm" id="detail-practice-pronun">
              Luyện phát âm
            </button>
            <a href="#/writing?lesson=${word.lessonId}&word=${word.id}" class="btn btn-bronze btn-sm" id="detail-go-writing">
              Luyện viết từ này
            </a>
            <a href="#/flashcard?lesson=${word.lessonId}" class="btn btn-primary btn-sm" id="detail-go-flashcard">
              Ôn Flashcard Bài ${lesson ? lesson.number : ""}
            </a>
          </div>
        </div>
      `;

      overlay.querySelector("#close-vocab-detail").addEventListener("click", closeDetail);
      overlay.querySelector("#detail-speak-word").addEventListener("click", () => HSKHub.speak(word.hanzi));
      const exBtn = overlay.querySelector("#detail-speak-ex");
      if (exBtn) exBtn.addEventListener("click", () => HSKHub.speak(word.example.hanzi));

      const pronBtn = overlay.querySelector("#detail-practice-pronun");
      if (pronBtn) {
        pronBtn.addEventListener("click", () => {
          closeDetail();
          if (HSKHub.pronunciation && HSKHub.pronunciation.openCoachModal) {
            HSKHub.pronunciation.openCoachModal({
              hanzi: word.hanzi,
              pinyin: word.pinyin,
              meaningVi: word.meaningVi,
              lessonId: word.lessonId
            });
          }
        });
      }

      overlay.querySelector("#detail-fav-btn").addEventListener("click", () => {
        const added = HSKHub.storage.toggleFavorite("vocabulary", word.id);
        HSKHub.utils.showToast(added ? `Đã lưu "${word.hanzi}" vào từ yêu thích.` : `Đã bỏ "${word.hanzi}" khỏi yêu thích.`);
        renderModalContent();
        if (onUpdateCallback) onUpdateCallback();
      });

      overlay.querySelectorAll("[data-set-status]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const st = btn.getAttribute("data-set-status");
          HSKHub.storage.setVocabManualStatus(word.id, st);
          HSKHub.utils.refreshTopbarStreak();
          renderModalContent();
          if (onUpdateCallback) onUpdateCallback();
        });
      });

      overlay.querySelector("#detail-go-writing").addEventListener("click", closeDetail);
      overlay.querySelector("#detail-go-flashcard").addEventListener("click", closeDetail);
    }

    renderModalContent();
    overlay.classList.add("is-open");
  }

  /** Vẽ trang Danh sách Từ vựng (#/vocabulary) */
  function renderVocabularyPage(container, query) {
    const course = HSKHub.utils.getActiveCourse();
    const totalLessons = HSKHub.state.lessons.length;
    const totalVocab = HSKHub.state.vocabulary.length;
    const initialLesson = (query && query.lesson) || "ALL";
    const filterState = {
      search: "",
      lesson: initialLesson,
      pos: (query && query.pos) || "ALL",
      status: (query && query.status) || "ALL",
      groupByPos: false
    };

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Kho Từ vựng</span>
              <span class="module-banner-zh">词汇库</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              Tra cứu ${totalVocab} từ vựng theo bài học hoặc từ loại, nghe phát âm, luyện nói qua mic hoặc chuyển sang Flashcard & Trò chơi.
            </p>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <a href="#/flashcard${filterState.lesson !== "ALL" ? `?lesson=${filterState.lesson}` : ""}" class="btn btn-primary btn-sm" id="vocab-to-flashcard-btn">
              Flashcard
            </a>
            <a href="#/writing${filterState.lesson !== "ALL" ? `?lesson=${filterState.lesson}` : ""}" class="btn btn-bronze btn-sm" id="vocab-to-writing-btn">
              Luyện viết
            </a>
            <a href="#/game${filterState.lesson !== "ALL" ? `?lesson=${filterState.lesson}` : ""}" class="btn btn-secondary btn-sm" id="vocab-to-game-btn">
              Trò chơi gõ từ
            </a>
          </div>
        </div>

        <div class="book-card" style="padding: var(--space-4) var(--space-5); display:flex; flex-direction:column; gap:var(--space-3);">
          <div class="filter-bar">
            <div class="search-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input type="search" id="vocab-search-input" class="input-control" placeholder="Tìm Hán tự, Pinyin không dấu hoặc nghĩa Việt..." aria-label="Tìm kiếm từ vựng" />
            </div>

            <select id="vocab-lesson-select" class="select-control" aria-label="Lọc theo bài học">
              <option value="ALL">Tất cả ${totalLessons} bài</option>
              ${HSKHub.state.lessons
                .map(
                  (l) =>
                    `<option value="${l.id}" ${filterState.lesson === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                )
                .join("")}
            </select>

            <select id="vocab-pos-select" class="select-control" aria-label="Lọc theo loại từ">
              ${POS_GROUPS.map((g) => `<option value="${g.value}" ${filterState.pos === g.value ? "selected" : ""}>${escapeHtml(g.label)}</option>`).join("")}
            </select>

            <select id="vocab-status-select" class="select-control" aria-label="Lọc theo trạng thái học">
              <option value="ALL" ${filterState.status === "ALL" ? "selected" : ""}>Mọi trạng thái</option>
              <option value="new" ${filterState.status === "new" ? "selected" : ""}>Chưa học</option>
              <option value="learning" ${filterState.status === "learning" ? "selected" : ""}>Đang học</option>
              <option value="mastered" ${filterState.status === "mastered" ? "selected" : ""}>Đã thuộc</option>
              <option value="review" ${filterState.status === "review" ? "selected" : ""}>Cần ôn tập</option>
              <option value="fav" ${filterState.status === "fav" ? "selected" : ""}>★ Đã yêu thích</option>
            </select>
          </div>

          <!-- DẢI CHỌN NHANH THEO BÀI HỌC -->
          <div class="lesson-quick-pills" id="vocab-lesson-pills" aria-label="Chọn nhanh bài học">
            <button type="button" class="lesson-pill ${filterState.lesson === "ALL" ? "is-active" : ""}" data-vocab-pill="ALL">Tất cả bài</button>
            ${HSKHub.state.lessons
              .map(
                (l) =>
                  `<button type="button" class="lesson-pill ${filterState.lesson === l.id ? "is-active" : ""}" data-vocab-pill="${l.id}" title="${escapeHtml(l.titleZh)} – ${escapeHtml(l.titleVi)}">Bài ${l.number}</button>`
              )
              .join("")}
          </div>

          <!-- DẢI NÚT CHIA NHANH THEO TỪ LOẠI -->
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap; padding-top:0.35rem; border-top:1px dashed var(--border-subtle);">
            <div class="lesson-quick-pills" id="vocab-pos-pills" aria-label="Chọn nhanh theo từ loại" style="flex:1; min-width:0;">
              ${POS_GROUPS.map(
                (g) =>
                  `<button type="button" class="lesson-pill ${filterState.pos === g.value ? "is-active" : ""}" data-vocab-pos-pill="${g.value}">${escapeHtml(g.shortLabel)}</button>`
              ).join("")}
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="vocab-group-pos-btn">
              Chia nhóm từ loại
            </button>
          </div>
        </div>

        <div class="filter-summary-bar">
          <span id="vocab-result-count">Đang hiển thị...</span>
          <span style="font-size:0.8rem; color:var(--text-muted);">Bấm vào thẻ từ để xem ví dụ, biến thể và luyện phát âm</span>
        </div>

        <div id="vocab-cards-container" class="module-page" style="gap: var(--space-5);"></div>
      </div>
    `;

    const searchInput = container.querySelector("#vocab-search-input");
    const lessonSelect = container.querySelector("#vocab-lesson-select");
    const posSelect = container.querySelector("#vocab-pos-select");
    const statusSelect = container.querySelector("#vocab-status-select");
    const groupPosBtn = container.querySelector("#vocab-group-pos-btn");
    const gridEl = container.querySelector("#vocab-cards-container");
    const countEl = container.querySelector("#vocab-result-count");
    const toFlashBtn = container.querySelector("#vocab-to-flashcard-btn");
    const toWriteBtn = container.querySelector("#vocab-to-writing-btn");
    const toGameBtn = container.querySelector("#vocab-to-game-btn");

    function renderCards() {
      const qRaw = filterState.search.trim().toLowerCase();
      const qPlain = stripPinyinTones(qRaw);

      const filtered = HSKHub.state.vocabulary.filter((w) => {
        if (filterState.lesson !== "ALL" && !(w.appearInLessons || [w.lessonId]).includes(filterState.lesson)) {
          return false;
        }
        if (!matchesPosGroup(w.pos, filterState.pos)) {
          return false;
        }

        const prog = HSKHub.storage.getVocabEntry(w.id);
        const isFav = HSKHub.storage.isFavorite("vocabulary", w.id);
        if (filterState.status === "fav" && !isFav) return false;
        if (filterState.status !== "ALL" && filterState.status !== "fav" && prog.status !== filterState.status) {
          return false;
        }

        if (qRaw) {
          const hitHanzi = w.hanzi.toLowerCase().includes(qRaw);
          const hitVariant = (w.variants || []).some(
            (v) => v.hanzi.toLowerCase().includes(qRaw) || stripPinyinTones(v.pinyin).includes(qPlain)
          );
          const hitPinyin = w.pinyin.toLowerCase().includes(qRaw) || stripPinyinTones(w.pinyin).replace(/\s+/g, "").includes(qPlain.replace(/\s+/g, ""));
          const hitMeaning = w.meaningVi.toLowerCase().includes(qRaw) || stripPinyinTones(w.meaningVi).includes(qPlain);
          if (!hitHanzi && !hitVariant && !hitPinyin && !hitMeaning) return false;
        }
        return true;
      });

      const queryParts = [];
      if (filterState.lesson !== "ALL") queryParts.push(`lesson=${filterState.lesson}`);
      if (filterState.pos !== "ALL") queryParts.push(`pos=${filterState.pos}`);
      const qSuffix = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
      toFlashBtn.href = `#/flashcard${qSuffix}`;
      toWriteBtn.href = `#/writing${filterState.lesson !== "ALL" ? `?lesson=${filterState.lesson}` : ""}`;
      if (toGameBtn) toGameBtn.href = `#/game${qSuffix}`;

      countEl.innerHTML = `Tìm thấy <strong>${filtered.length}</strong> / ${HSKHub.state.vocabulary.length} từ vựng`;

      if (filtered.length === 0) {
        gridEl.innerHTML = `
          <div class="book-card" style="text-align:center; padding: 2.5rem;">
            <p style="font-size:1.05rem; font-weight:600;">Không tìm thấy từ vựng phù hợp với bộ lọc hiện tại.</p>
            <button type="button" class="btn btn-secondary btn-sm" id="reset-vocab-filters" style="margin-top:0.75rem;">Đặt lại bộ lọc</button>
          </div>`;
        const resetBtn = gridEl.querySelector("#reset-vocab-filters");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            filterState.search = "";
            filterState.lesson = "ALL";
            filterState.pos = "ALL";
            filterState.status = "ALL";
            searchInput.value = "";
            lessonSelect.value = "ALL";
            posSelect.value = "ALL";
            statusSelect.value = "ALL";
            syncLessonPillHighlight();
            syncPosPillHighlight();
            renderCards();
          });
        }
        return;
      }

      function renderSingleVocabCardHtml(w) {
        const prog = HSKHub.storage.getVocabEntry(w.id);
        const isFav = HSKHub.storage.isFavorite("vocabulary", w.id);
        const stMeta = STATUS_META[prog.status] || STATUS_META.new;
        const lessonNum = HSKHub.utils.getLessonNumber(w.lessonId);
        const variantText =
          w.variants && w.variants.length > 0 ? `≈ ${w.variants.map((v) => v.hanzi).join(" / ")}` : "";

        return `
          <article class="book-card book-card--interactive vocab-card" data-vocab-id="${w.id}" tabindex="0">
            <div>
              <div class="vocab-card-top">
                <span class="badge ${stMeta.badgeClass}">${stMeta.label}${prog.status === "learning" ? ` ${prog.correctStreak}/3` : ""}</span>
                <span style="font-size:0.76rem; color:var(--text-muted); font-weight:600;">Bài ${lessonNum} · ${escapeHtml(w.posLabelVi)}</span>
              </div>

              <div style="margin-top:0.5rem;">
                <div class="vocab-hanzi">${escapeHtml(w.hanzi)}</div>
                <div class="vocab-pinyin">${HSKHub.utils.formatPinyinHtml(w.pinyin)}</div>
              </div>

              <div class="vocab-meaning" style="margin-top:0.45rem;">${escapeHtml(w.meaningVi)}</div>
              ${variantText ? `<span class="vocab-variant-note">${escapeHtml(variantText)}</span>` : ""}
            </div>

            <div class="vocab-card-actions">
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-icon btn-sm" data-speak-word="${escapeHtml(w.hanzi)}" aria-label="Phát âm ${escapeHtml(w.hanzi)}" title="Nghe phát âm">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  </svg>
                </button>
                <button type="button" class="btn btn-icon btn-sm" data-pronun-word="${w.id}" aria-label="Luyện đọc ${escapeHtml(w.hanzi)}" title="Luyện đọc & chấm phát âm">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                    <line x1="12" y1="19" x2="12" y2="23"></line>
                    <line x1="8" y1="23" x2="16" y2="23"></line>
                  </svg>
                </button>
                <a href="#/writing?lesson=${w.lessonId}&word=${w.id}" class="btn btn-icon btn-sm" data-stop-prop aria-label="Luyện viết ${escapeHtml(w.hanzi)}" title="Luyện viết từ này">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M12 19l7-7 3 3-7 7-3-3z"></path>
                    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path>
                  </svg>
                </a>
              </div>

              <button type="button" class="fav-btn ${isFav ? "is-fav" : ""}" data-fav-word="${w.id}" aria-label="Yêu thích ${escapeHtml(w.hanzi)}" title="Đánh dấu yêu thích">
                <svg viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
              </button>
            </div>
          </article>
        `;
      }

      if (!filterState.groupByPos) {
        gridEl.innerHTML = `<div class="vocab-grid">${filtered.map(renderSingleVocabCardHtml).join("")}</div>`;
      } else {
        const buckets = new Map();
        POS_GROUPS.slice(1).forEach((g) => buckets.set(g.value, []));
        filtered.forEach((w) => {
          const gk = getPrimaryPosGroupKey(w.pos);
          if (!buckets.has(gk)) buckets.set(gk, []);
          buckets.get(gk).push(w);
        });

        let sectionsHtml = "";
        POS_GROUPS.slice(1).forEach((g) => {
          const list = buckets.get(g.value) || [];
          if (list.length === 0) return;
          sectionsHtml += `
            <section style="display:flex; flex-direction:column; gap:var(--space-3);">
              <div class="section-header" style="margin-bottom:0;">
                <div class="section-title-group">
                  <h3 class="section-title">${escapeHtml(g.label)}</h3>
                  <span class="badge badge-bronze">${list.length} từ</span>
                </div>
              </div>
              <div class="vocab-grid">${list.map(renderSingleVocabCardHtml).join("")}</div>
            </section>
          `;
        });
        gridEl.innerHTML = sectionsHtml;
      }

      // Gắn sự kiện phát âm, luyện đọc mic, yêu thích, mở chi tiết
      gridEl.querySelectorAll("[data-speak-word]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          HSKHub.speak(btn.getAttribute("data-speak-word"), btn);
        });
      });

      gridEl.querySelectorAll("[data-pronun-word]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const word = HSKHub.state.vocabulary.find((v) => v.id === btn.getAttribute("data-pronun-word"));
          if (word && HSKHub.pronunciation && HSKHub.pronunciation.openCoachModal) {
            HSKHub.pronunciation.openCoachModal({
              hanzi: word.hanzi,
              pinyin: word.pinyin,
              meaningVi: word.meaningVi,
              lessonId: word.lessonId
            });
          }
        });
      });

      gridEl.querySelectorAll("[data-stop-prop]").forEach((a) => {
        a.addEventListener("click", (e) => e.stopPropagation());
      });

      gridEl.querySelectorAll("[data-fav-word]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const wid = btn.getAttribute("data-fav-word");
          HSKHub.storage.toggleFavorite("vocabulary", wid);
          renderCards();
        });
      });

      gridEl.querySelectorAll("[data-vocab-id]").forEach((card) => {
        const openHandler = () => {
          const wid = card.getAttribute("data-vocab-id");
          const word = HSKHub.state.vocabulary.find((v) => v.id === wid);
          if (word) openVocabDetailModal(word, renderCards);
        };
        card.addEventListener("click", openHandler);
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openHandler();
          }
        });
      });
    }

    function syncLessonPillHighlight() {
      container.querySelectorAll("[data-vocab-pill]").forEach((p) => {
        p.classList.toggle("is-active", p.getAttribute("data-vocab-pill") === filterState.lesson);
      });
    }

    function syncPosPillHighlight() {
      container.querySelectorAll("[data-vocab-pos-pill]").forEach((p) => {
        p.classList.toggle("is-active", p.getAttribute("data-vocab-pos-pill") === filterState.pos);
      });
    }

    container.querySelectorAll("[data-vocab-pill]").forEach((pill) => {
      pill.addEventListener("click", () => {
        filterState.lesson = pill.getAttribute("data-vocab-pill");
        lessonSelect.value = filterState.lesson;
        HSKHub.storage.setLastActiveLesson(filterState.lesson, course.id);
        if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
        syncLessonPillHighlight();
        renderCards();
      });
    });

    container.querySelectorAll("[data-vocab-pos-pill]").forEach((pill) => {
      pill.addEventListener("click", () => {
        filterState.pos = pill.getAttribute("data-vocab-pos-pill");
        posSelect.value = filterState.pos;
        syncPosPillHighlight();
        renderCards();
      });
    });

    groupPosBtn.addEventListener("click", () => {
      filterState.groupByPos = !filterState.groupByPos;
      groupPosBtn.classList.toggle("btn-primary", filterState.groupByPos);
      groupPosBtn.classList.toggle("btn-secondary", !filterState.groupByPos);
      groupPosBtn.textContent = filterState.groupByPos ? "Bỏ chia nhóm" : "Chia nhóm từ loại";
      renderCards();
    });

    searchInput.addEventListener("input", () => {
      filterState.search = searchInput.value;
      renderCards();
    });
    lessonSelect.addEventListener("change", () => {
      filterState.lesson = lessonSelect.value;
      HSKHub.storage.setLastActiveLesson(filterState.lesson, course.id);
      if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
      syncLessonPillHighlight();
      renderCards();
    });
    posSelect.addEventListener("change", () => {
      filterState.pos = posSelect.value;
      syncPosPillHighlight();
      renderCards();
    });
    statusSelect.addEventListener("change", () => {
      filterState.status = statusSelect.value;
      renderCards();
    });

    renderCards();
  }

  HSKHub.vocabulary = {
    renderVocabularyPage,
    openVocabDetailModal,
    stripPinyinTones,
    POS_GROUPS,
    matchesPosGroup
  };
})(window);
