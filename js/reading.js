/* ==========================================================================
   READING.JS – Phân hệ Luyện đọc Hội thoại (#/reading)
   - Hiển thị 22 bài hội thoại theo tiến độ Pinyin mặc định của từng bài:
     + "full"    : hiện đầy đủ Pinyin
     + "partial" : chỉ hiện Pinyin từ mới (pdfPinyin)
     + "none"    : mặc định ẩn Pinyin để rèn đọc mặt chữ Hán
   - Hỗ trợ bật/tắt Pinyin & Dịch nghĩa, bấm từ tra nghĩa trực tiếp (Tap-to-Define),
     phát âm từng câu hoặc phát liên tục toàn hội thoại, và làm câu hỏi đọc hiểu.
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  let playbackToken = 0;

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  function stopSequentialPlayback() {
    playbackToken++;
    if (HSKHub.audio && typeof HSKHub.audio.stop === "function") {
      HSKHub.audio.stop();
    }
  }

  function pauseMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function renderReadingPage(container, query) {
    stopSequentialPlayback();

    const course = HSKHub.utils.getActiveCourse();
    const allDialogues = HSKHub.state.reading || [];
    const savedLesson = HSKHub.storage.getSummaryStats().lastActiveLesson;
    const initialLesson = (query && query.lesson) || savedLesson || "ALL";

    const state = {
      lesson: initialLesson,
      selectedId: (query && query.id) || null,
      pinyinView: "default", // 'default' | 'full' | 'none'
      showTranslation: false,
      isPlayingAll: false,
      activeLineIndex: -1,
      quizAnswers: {} // questionId -> pickedOptionIndex
    };

    function getFilteredDialogues() {
      if (state.lesson === "ALL") return allDialogues;
      return allDialogues.filter((d) => d.lessonId === state.lesson);
    }

    function pickDialogue(dlg) {
      stopSequentialPlayback();
      state.isPlayingAll = false;
      state.activeLineIndex = -1;
      if (!dlg) {
        state.selectedId = null;
        return;
      }
      state.selectedId = dlg.id;
      // Khởi tạo đúng trạng thái mặc định của từng bài hội thoại
      state.pinyinView = dlg.defaultPinyinMode || "full";
      state.showTranslation = Boolean(dlg.showTranslationByDefault);
      state.quizAnswers = {};
    }

    // Chọn hội thoại ban đầu
    const initialList = getFilteredDialogues();
    const initialDlg =
      (state.selectedId && allDialogues.find((d) => d.id === state.selectedId)) ||
      initialList[0] ||
      allDialogues[0];
    if (initialDlg && state.lesson !== "ALL" && initialDlg.lessonId !== state.lesson) {
      state.lesson = initialDlg.lessonId;
    }
    pickDialogue(initialDlg);

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Luyện đọc Hội thoại</span>
              <span class="module-banner-zh">阅读对话</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              ${allDialogues.length} hội thoại thực tế kèm phát âm từng câu, bấm vào chữ Hán để tra nhanh từ điển và câu hỏi đọc hiểu.
            </p>
          </div>

          <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
            <select id="rd-lesson-select" class="select-control" style="width:auto; min-width:210px;" aria-label="Chọn bài học">
              <option value="ALL" ${state.lesson === "ALL" ? "selected" : ""}>Tất cả ${HSKHub.state.lessons.length} bài</option>
              ${HSKHub.state.lessons
                .map(
                  (l) =>
                    `<option value="${l.id}" ${state.lesson === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>

        <div class="book-card" style="padding: var(--space-3) var(--space-4);">
          <div class="lesson-quick-pills" id="rd-lesson-pills" aria-label="Chọn nhanh bài đọc">
            <button type="button" class="lesson-pill ${state.lesson === "ALL" ? "is-active" : ""}" data-rd-lesson="ALL">Tất cả</button>
            ${HSKHub.state.lessons
              .map(
                (l) =>
                  `<button type="button" class="lesson-pill ${state.lesson === l.id ? "is-active" : ""}" data-rd-lesson="${l.id}">Bài ${l.number}</button>`
              )
              .join("")}
          </div>
        </div>

        <!-- THANH CHỌN HỘI THOẠI TRONG BÀI -->
        <div class="lesson-quick-pills" id="rd-dialogue-tabs" role="tablist" aria-label="Danh sách hội thoại"></div>

        <!-- KHUNG NỘI DUNG HỘI THOẠI & CÂU HỎI ĐỌC HIỂU -->
        <div id="rd-stage-wrap" class="module-page" style="gap: var(--space-4);"></div>
      </div>
    `;

    const lessonSelect = container.querySelector("#rd-lesson-select");
    const dialogueTabsEl = container.querySelector("#rd-dialogue-tabs");
    const stageWrap = container.querySelector("#rd-stage-wrap");

    function syncLessonPills() {
      lessonSelect.value = state.lesson;
      container.querySelectorAll("[data-rd-lesson]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-rd-lesson") === state.lesson);
      });
    }

    function renderDialogueTabs() {
      const list = getFilteredDialogues();
      if (list.length === 0) {
        dialogueTabsEl.innerHTML = "";
        return;
      }
      dialogueTabsEl.innerHTML = list
        .map((d) => {
          const active = d.id === state.selectedId;
          const prog = HSKHub.storage.getReadingEntry(d.id);
          const lnum = HSKHub.utils.getLessonNumber(d.lessonId);
          const prefix = state.lesson === "ALL" ? `Bài ${lnum} · ` : "";
          return `
            <button type="button" role="tab" class="mode-tab ${active ? "is-active" : ""}" data-rd-pick="${d.id}" aria-selected="${active}" style="flex:0 0 auto;">
              <span>${prog.completed ? "✓ " : ""}${escapeHtml(prefix + d.titleZh)}</span>
            </button>
          `;
        })
        .join("");

      dialogueTabsEl.querySelectorAll("[data-rd-pick]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = allDialogues.find((d) => d.id === btn.getAttribute("data-rd-pick"));
          if (found) {
            pickDialogue(found);
            renderDialogueTabs();
            renderDialogueStage();
          }
        });
      });
    }

    function getLinePinyinToDisplay(dlg, ln) {
      if (state.pinyinView === "none") return "";
      if (state.pinyinView === "partial") return ln.pdfPinyin || "";
      return ln.pinyin || ln.pdfPinyin || "";
    }

    async function togglePlayAll(dlg) {
      if (state.isPlayingAll) {
        stopSequentialPlayback();
        state.isPlayingAll = false;
        state.activeLineIndex = -1;
        renderDialogueStage();
        return;
      }

      const myToken = ++playbackToken;
      state.isPlayingAll = true;
      renderDialogueStage();

      for (let i = 0; i < dlg.lines.length; i++) {
        if (myToken !== playbackToken) return;
        // Dừng nếu người dùng đã chuyển sang route khác
        if (HSKHub.router.getCurrentRoute().path !== "/reading") {
          stopSequentialPlayback();
          return;
        }
        state.activeLineIndex = i;
        highlightActiveLineDom(i);

        const lineRow = stageWrap.querySelector(`[data-rd-line-idx="${i}"]`);
        const speakBtn = lineRow ? lineRow.querySelector("[data-rd-speak-line]") : null;
        await HSKHub.speak(dlg.lines[i].hanzi, speakBtn);

        if (myToken !== playbackToken) return;
        await pauseMs(260);
      }

      if (myToken === playbackToken) {
        state.isPlayingAll = false;
        state.activeLineIndex = -1;
        renderDialogueStage();
      }
    }

    function highlightActiveLineDom(activeIdx) {
      stageWrap.querySelectorAll("[data-rd-line-idx]").forEach((row) => {
        const idx = Number(row.getAttribute("data-rd-line-idx"));
        const isAct = idx === activeIdx;
        row.classList.toggle("is-speaking-line", isAct);
        if (isAct && typeof row.scrollIntoView === "function") {
          row.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      });
    }

    function renderDialogueStage() {
      const dlg = allDialogues.find((d) => d.id === state.selectedId);
      if (!dlg) {
        stageWrap.innerHTML = `
          <div class="book-card" style="text-align:center; padding:2.5rem;">
            <p>Chưa có hội thoại cho bài học này.</p>
          </div>`;
        return;
      }

      const prog = HSKHub.storage.getReadingEntry(dlg.id);
      const lnum = HSKHub.utils.getLessonNumber(dlg.lessonId);
      const hasPartialOption = dlg.defaultPinyinMode === "partial";
      const questions = dlg.comprehensionQuestions || [];

      // Gán màu đại diện nhẹ nhàng cho từng nhân vật trong hội thoại
      const speakers = [];
      dlg.lines.forEach((ln) => {
        if (!speakers.includes(ln.speakerZh)) speakers.push(ln.speakerZh);
      });

      stageWrap.innerHTML = `
        <article class="book-card reading-card ${prog.completed ? "book-card--accent-left" : ""}">
          <div class="reading-card-head">
            <div>
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.35rem;">
                <span class="seal-tag">Bài ${lnum} · Hội thoại ${dlg.part}</span>
                ${prog.completed ? `<span class="badge badge-jade">✓ Đã hoàn thành</span>` : ""}
              </div>
              <h3 style="font-family:var(--font-serif-zh); font-size:1.35rem; font-weight:700;">${escapeHtml(dlg.titleZh)}</h3>
              <div style="font-size:0.95rem; font-weight:600; color:var(--text-secondary); margin-top:2px;">${escapeHtml(dlg.titleVi)}</div>
              ${dlg.contextVi ? `<p style="font-size:0.86rem; color:var(--text-muted); margin-top:0.35rem;">Bối cảnh: ${escapeHtml(dlg.contextVi)}</p>` : ""}
            </div>

            <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
              <button type="button" class="btn ${state.isPlayingAll ? "btn-primary" : "btn-bronze"} btn-sm" id="rd-play-all-btn">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  ${
                    state.isPlayingAll
                      ? `<rect x="6" y="6" width="12" height="12" rx="1.5"></rect>`
                      : `<polygon points="5 3 19 12 5 21 5 3"></polygon>`
                  }
                </svg>
                <span>${state.isPlayingAll ? "Dừng phát" : "Phát cả bài"}</span>
              </button>

              <button type="button" class="btn btn-secondary btn-sm" id="rd-pronun-all-btn">
                Luyện nói hội thoại
              </button>

              <button type="button" class="btn ${prog.completed ? "btn-primary" : "btn-secondary"} btn-sm" id="rd-toggle-done-btn">
                ${prog.completed ? "✓ Đã đọc xong" : "Đánh dấu hoàn thành"}
              </button>
            </div>
          </div>

          <!-- THANH BẬT/TẮT PINYIN & BẢN DỊCH -->
          <div class="reading-controls-bar">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;" role="group" aria-label="Chế độ hiển thị Pinyin">
              <span style="font-size:0.8rem; color:var(--text-muted); font-weight:600;">Pinyin:</span>
              <button type="button" class="goal-pill ${state.pinyinView === "full" ? "is-active" : ""}" data-rd-py="full">Đầy đủ</button>
              ${
                hasPartialOption
                  ? `<button type="button" class="goal-pill ${state.pinyinView === "partial" ? "is-active" : ""}" data-rd-py="partial">Từ mới</button>`
                  : ""
              }
              <button type="button" class="goal-pill ${state.pinyinView === "none" ? "is-active" : ""}" data-rd-py="none">Ẩn</button>
            </div>

            <button type="button" class="goal-pill ${state.showTranslation ? "is-active" : ""}" id="rd-toggle-vi-btn" style="padding:0.28rem 0.75rem;">
              ${state.showTranslation ? "Ẩn dịch nghĩa" : "Hiện dịch nghĩa"}
            </button>
          </div>

          <!-- DANH SÁCH LỜI THOẠI -->
          <div class="dialogue-lines-list">
            ${dlg.lines
              .map((ln, idx) => {
                const pyText = getLinePinyinToDisplay(dlg, ln);
                const spkIdx = speakers.indexOf(ln.speakerZh) % 3;
                const isPlayingRow = state.isPlayingAll && state.activeLineIndex === idx;
                return `
                  <div class="dialogue-line ${isPlayingRow ? "is-speaking-line" : ""}" data-rd-line-idx="${idx}">
                    <div class="dialogue-speaker-col">
                      <span class="speaker-tag speaker-tag--${spkIdx}">${escapeHtml(ln.speakerZh)}</span>
                      ${state.pinyinView === "full" && ln.speakerPinyin ? `<span class="speaker-py">${escapeHtml(ln.speakerPinyin)}</span>` : ""}
                    </div>

                    <div class="dialogue-content-col">
                      <div class="dialogue-hanzi">${HSKHub.utils.renderInteractiveChineseHtml(ln.hanzi)}</div>
                      ${pyText ? `<div class="dialogue-pinyin">${HSKHub.utils.formatPinyinHtml(pyText)}</div>` : ""}
                      ${state.showTranslation ? `<div class="dialogue-vi">${escapeHtml(ln.meaningVi)}</div>` : ""}
                    </div>

                    <div style="display:flex; gap:6px; align-items:center;">
                      <button type="button" class="btn btn-icon btn-sm" data-rd-speak-line="${idx}" aria-label="Nghe câu thoại ${idx + 1}" title="Nghe câu này">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                        </svg>
                      </button>
                      <button type="button" class="btn btn-icon btn-sm" data-rd-pronun-line="${idx}" aria-label="Luyện phát âm câu ${idx + 1}" title="Luyện đọc & chấm phát âm câu này">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                          <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                          <line x1="12" y1="19" x2="12" y2="23"></line>
                        </svg>
                      </button>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </article>

        <!-- CÂU HỎI ĐỌC HIỂU -->
        ${
          questions.length > 0
            ? `<section class="book-card" aria-label="Câu hỏi đọc hiểu hội thoại">
                <div class="section-header" style="margin-bottom:var(--space-3);">
                  <div class="section-title-group">
                    <h3 class="section-title">Câu hỏi đọc hiểu</h3>
                    <span class="section-title-zh">阅读理解</span>
                  </div>
                  ${
                    prog.quizScore != null
                      ? `<span class="badge badge-jade">Kết quả gần nhất: ${prog.quizScore}/${prog.quizTotal || questions.length}</span>`
                      : ""
                  }
                </div>

                <div class="reading-quiz-list">
                  ${questions
                    .map((q, qIdx) => {
                      const picked = state.quizAnswers[q.id];
                      const hasAnswered = picked !== undefined;
                      const isRight = hasAnswered && picked === q.answerIndex;
                      return `
                        <div class="reading-quiz-item">
                          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.5rem;">
                            <div>
                              <div style="font-family:var(--font-serif-zh); font-size:1.08rem; font-weight:700;">
                                ${qIdx + 1}. ${HSKHub.utils.renderInteractiveChineseHtml(q.questionZh)}
                              </div>
                              ${state.showTranslation ? `<div style="font-size:0.86rem; color:var(--text-secondary); margin-top:2px;">${escapeHtml(q.questionVi)}</div>` : ""}
                            </div>
                            <button type="button" class="btn btn-icon btn-sm" data-rd-speak-q="${escapeHtml(q.questionZh)}" title="Nghe câu hỏi">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                              </svg>
                            </button>
                          </div>

                          <div class="reading-quiz-options">
                            ${q.options
                              .map((opt, oIdx) => {
                                let cls = "btn-secondary";
                                if (hasAnswered) {
                                  if (oIdx === q.answerIndex) cls = "btn-quiz-correct";
                                  else if (oIdx === picked) cls = "btn-quiz-wrong";
                                }
                                return `
                                  <button type="button" class="btn ${cls} btn-sm" data-rd-ans-q="${q.id}" data-rd-opt="${oIdx}" style="justify-content:flex-start; text-align:left;">
                                    <strong>${String.fromCharCode(65 + oIdx)}.</strong>&nbsp;<span style="font-family:var(--font-serif-zh); font-size:0.98rem;">${escapeHtml(opt)}</span>
                                  </button>
                                `;
                              })
                              .join("")}
                          </div>

                          ${
                            hasAnswered
                              ? `<div style="font-size:0.86rem; margin-top:0.4rem; padding:0.5rem 0.75rem; border-radius:var(--radius-sm); background:${isRight ? "var(--status-success-bg)" : "var(--accent-primary-soft)"}; color:${isRight ? "var(--status-success)" : "var(--accent-primary)"};">
                                  <strong>${isRight ? "✓ Chính xác!" : "✗ Chưa đúng."}</strong> ${escapeHtml(q.explanationVi || "")}
                                 </div>`
                              : ""
                          }
                        </div>
                      `;
                    })
                    .join("")}
                </div>
              </section>`
            : ""
        }
      `;

      // Gắn sự kiện trong khung hội thoại
      stageWrap.querySelector("#rd-play-all-btn").addEventListener("click", () => togglePlayAll(dlg));

      const pronAllBtn = stageWrap.querySelector("#rd-pronun-all-btn");
      if (pronAllBtn) {
        pronAllBtn.addEventListener("click", () => {
          stopSequentialPlayback();
          if (HSKHub.pronunciation && HSKHub.pronunciation.openCoachModal && dlg.lines.length > 0) {
            HSKHub.pronunciation.openCoachModal(dlg.lines[0], dlg.lines);
          }
        });
      }

      stageWrap.querySelectorAll("[data-rd-pronun-line]").forEach((btn) => {
        btn.addEventListener("click", () => {
          stopSequentialPlayback();
          const idx = Number(btn.getAttribute("data-rd-pronun-line"));
          if (dlg.lines[idx] && HSKHub.pronunciation && HSKHub.pronunciation.openCoachModal) {
            HSKHub.pronunciation.openCoachModal(dlg.lines[idx], dlg.lines);
          }
        });
      });

      stageWrap.querySelector("#rd-toggle-done-btn").addEventListener("click", () => {
        const nextDone = !prog.completed;
        HSKHub.storage.setReadingCompleted(dlg.id, nextDone);
        HSKHub.utils.refreshTopbarStreak();
        HSKHub.utils.showToast(nextDone ? "Đã đánh dấu hoàn thành bài hội thoại!" : "Đã bỏ đánh dấu hoàn thành.");
        renderDialogueTabs();
        renderDialogueStage();
      });

      stageWrap.querySelectorAll("[data-rd-py]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.pinyinView = btn.getAttribute("data-rd-py");
          renderDialogueStage();
        });
      });

      stageWrap.querySelector("#rd-toggle-vi-btn").addEventListener("click", () => {
        state.showTranslation = !state.showTranslation;
        renderDialogueStage();
      });

      stageWrap.querySelectorAll("[data-rd-speak-line]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (state.isPlayingAll) {
            stopSequentialPlayback();
            state.isPlayingAll = false;
            state.activeLineIndex = -1;
          }
          const idx = Number(btn.getAttribute("data-rd-speak-line"));
          if (dlg.lines[idx]) {
            HSKHub.speak(dlg.lines[idx].hanzi, btn);
          }
        });
      });

      stageWrap.querySelectorAll("[data-rd-speak-q]").forEach((btn) => {
        btn.addEventListener("click", () => {
          HSKHub.speak(btn.getAttribute("data-rd-speak-q"), btn);
        });
      });

      stageWrap.querySelectorAll("[data-rd-ans-q]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const qid = btn.getAttribute("data-rd-ans-q");
          const optIdx = Number(btn.getAttribute("data-rd-opt"));
          state.quizAnswers[qid] = optIdx;

          // Nếu người học đã trả lời hết các câu hỏi đọc hiểu của hội thoại thì tự lưu điểm
          const answeredAll = questions.every((q) => state.quizAnswers[q.id] !== undefined);
          if (answeredAll) {
            const rightCount = questions.filter((q) => state.quizAnswers[q.id] === q.answerIndex).length;
            const autoComplete = rightCount === questions.length || prog.completed;
            HSKHub.storage.setReadingCompleted(dlg.id, autoComplete, rightCount, questions.length);
            HSKHub.utils.refreshTopbarStreak();
            renderDialogueTabs();
          }
          renderDialogueStage();
        });
      });
    }

    function applyLessonFilter(newLesson) {
      stopSequentialPlayback();
      state.lesson = newLesson;
      HSKHub.storage.setLastActiveLesson(newLesson, course.id);
      if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
      syncLessonPills();
      const list = getFilteredDialogues();
      pickDialogue(list[0] || allDialogues[0]);
      renderDialogueTabs();
      renderDialogueStage();
    }

    lessonSelect.addEventListener("change", () => applyLessonFilter(lessonSelect.value));
    container.querySelectorAll("[data-rd-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => applyLessonFilter(btn.getAttribute("data-rd-lesson")));
    });

    renderDialogueTabs();
    renderDialogueStage();
  }

  HSKHub.reading = {
    renderReadingPage,
    stopSequentialPlayback
  };
})(window);
