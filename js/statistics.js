/* ==========================================================================
   STATISTICS.JS – Phân hệ Thống kê Tiến độ, Trung tâm Ôn tập SRS & Sao lưu (#/statistics)
   - Phân tích chi tiết tỷ lệ thuộc từ, ngữ pháp, hội thoại, điểm trung bình bài tập
   - Biểu đồ hoạt động 7 ngày gần nhất & Tiến độ từng bài học
   - Trung tâm Ôn tập Ngắt quãng (SRS Review Queue)
   - Xuất / Nhập tệp JSON sao lưu tiến độ & Đặt lại dữ liệu có xác nhận kép an toàn
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  function getLast7DaysKeys() {
    const out = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      out.push({
        key: `${y}-${m}-${day}`,
        shortLabel: `${day}/${m}`
      });
    }
    return out;
  }

  function renderStatisticsPage(container) {
    let confirmResetArmed = false;

    function render() {
      const stats = HSKHub.storage.getSummaryStats();
      const meta = HSKHub.storage.getMeta() || {};
      const vocabProg = HSKHub.storage.readKey("vocabularyProgress") || {};
      const grammarProg = HSKHub.storage.readKey("grammarProgress") || {};
      const readingProg = HSKHub.storage.readKey("readingProgress") || {};
      const exerciseHist = HSKHub.storage.readKey("exerciseHistory") || [];
      const nb = HSKHub.storage.getNotebook() || {};

      const allVocab = HSKHub.state.vocabulary || [];
      const allGrammar = HSKHub.state.grammar || [];
      const allReading = HSKHub.state.reading || [];
      const lessons = HSKHub.state.lessons || [];

      let countNew = 0;
      let countLearning = 0;
      let countMastered = 0;
      let countReview = 0;

      allVocab.forEach((w) => {
        const st = (vocabProg[w.id] && vocabProg[w.id].status) || "new";
        if (st === "mastered") countMastered++;
        else if (st === "learning") countLearning++;
        else if (st === "review") countReview++;
        else countNew++;
      });

      const totalVocab = allVocab.length || 1;
      const pctMastered = Math.round((countMastered / totalVocab) * 100);
      const pctLearning = Math.round((countLearning / totalVocab) * 100);
      const pctReview = Math.round((countReview / totalVocab) * 100);

      // Tính điểm chính xác trung bình qua lịch sử làm bài tập
      let sumScore = 0;
      let sumTotal = 0;
      exerciseHist.forEach((h) => {
        sumScore += Number(h.score) || 0;
        sumTotal += Number(h.total) || 0;
      });
      const accuracyPct = sumTotal > 0 ? Math.round((sumScore / sumTotal) * 100) : 0;

      // Hàng đợi ôn tập SRS
      const dueVocabIds = HSKHub.storage.getDueReviewVocabIds();
      const dueWords = dueVocabIds
        .map((id) => allVocab.find((v) => v.id === id))
        .filter(Boolean);
      const wrongAnswerCount = (nb.wrongAnswers || []).length;

      // Dữ liệu biểu đồ 7 ngày gần nhất
      const days7 = getLast7DaysKeys();
      const dailyLog = meta.dailyLog || {};
      const dayMetrics = days7.map((d) => {
        const entry = dailyLog[d.key] || { wordsStudied: 0, exercisesDone: 0 };
        return {
          label: d.shortLabel,
          words: entry.wordsStudied || 0,
          exercises: entry.exercisesDone || 0,
          totalActivity: (entry.wordsStudied || 0) + (entry.exercisesDone || 0)
        };
      });
      const maxDayVal = Math.max(5, ...dayMetrics.map((m) => m.totalActivity));

      container.innerHTML = `
        <div class="module-page">
          <div class="module-banner">
            <div>
              <h2 class="module-banner-title">
                <span>Thống kê & Sao lưu</span>
                <span class="module-banner-zh">学习统计</span>
              </h2>
              <p style="color:var(--text-secondary); font-size:0.92rem;">
                Theo dõi bức tranh toàn cảnh quá trình học, lịch ôn tập ngắt quãng SRS và quản lý sao lưu dữ liệu cá nhân.
              </p>
            </div>

            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="st-export-btn">Xuất file JSON sao lưu</button>
              <button type="button" class="btn btn-secondary btn-sm" id="st-import-btn">Nhập file JSON khôi phục</button>
            </div>
          </div>

          <!-- 4 THẺ CHỈ SỐ TỔNG QUAN -->
          <section class="stats-grid" aria-label="Chỉ số học tập cốt lõi">
            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Từ vựng đã thuộc</span>
                <span class="stat-hanzi-badge" aria-hidden="true">词</span>
              </div>
              <div class="stat-value">${countMastered} <span class="stat-total">/ ${allVocab.length}</span></div>
              <div class="stat-caption">Đang học: <strong>${countLearning}</strong> · Cần ôn: <strong>${countReview}</strong></div>
            </div>

            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Ngữ pháp & Đọc hiểu</span>
                <span class="stat-hanzi-badge" aria-hidden="true">通</span>
              </div>
              <div class="stat-value">${stats.completedGrammar}<span class="stat-total">/${allGrammar.length}</span> · ${stats.completedReading}<span class="stat-total">/${allReading.length}</span></div>
              <div class="stat-caption">Ngữ pháp · Hội thoại hoàn thành</div>
            </div>

            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Độ chính xác bài tập</span>
                <span class="stat-hanzi-badge" aria-hidden="true">准</span>
              </div>
              <div class="stat-value">${sumTotal > 0 ? `${accuracyPct}%` : "—"}</div>
              <div class="stat-caption">Qua <strong>${exerciseHist.length}</strong> lượt chấm bài</div>
            </div>

            <div class="book-card stat-card">
              <div class="stat-card-top">
                <span>Chuỗi ngày học</span>
                <span class="stat-hanzi-badge" aria-hidden="true">恒</span>
              </div>
              <div class="stat-value">${stats.streakCurrent} <span class="stat-total">ngày</span></div>
              <div class="stat-caption">Kỷ lục cao nhất: <strong>${stats.streakLongest}</strong> ngày</div>
            </div>
          </section>

          <!-- TRUNG TÂM ÔN TẬP NGẮT QUÃNG (SRS REVIEW) & PHÂN BỔ TỪ VỰNG -->
          <section class="two-col-grid">
            <div class="book-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:var(--space-4);">
              <div>
                <div class="section-header" style="margin-bottom:0.5rem;">
                  <div class="section-title-group">
                    <h3 class="section-title">Trung tâm Ôn tập SRS</h3>
                    <span class="section-title-zh">智能复习</span>
                  </div>
                  <span class="badge ${dueWords.length + wrongAnswerCount > 0 ? "badge-cinnabar" : "badge-jade"}">
                    ${dueWords.length + wrongAnswerCount} mục đến hạn
                  </span>
                </div>
                <p style="font-size:0.88rem; color:var(--text-secondary);">
                  Hệ thống tự động gom các từ chưa vững hoặc đã đến chu kỳ lặp lại ngắt quãng cùng các câu bài tập từng làm sai.
                </p>

                ${
                  dueWords.length > 0
                    ? `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:0.75rem;">
                        ${dueWords
                          .slice(0, 10)
                          .map(
                            (w) =>
                              `<span class="lesson-count-chip" style="font-family:var(--font-serif-zh); font-weight:700;">${escapeHtml(w.hanzi)}</span>`
                          )
                          .join("")}
                        ${dueWords.length > 10 ? `<span class="lesson-count-chip">+${dueWords.length - 10} từ nữa</span>` : ""}
                       </div>`
                    : ""
                }
              </div>

              <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                <a href="#/flashcard?lesson=REVIEW" class="btn btn-primary btn-sm">
                  Ôn từ vựng · ${dueWords.length + countLearning}
                </a>
                <a href="#/notebook?tab=wrong" class="btn btn-bronze btn-sm">
                  Xem câu sai · ${wrongAnswerCount}
                </a>
              </div>
            </div>

            <!-- BIỂU ĐỒ HOẠT ĐỘNG 7 NGÀY GẦN NHẤT -->
            <div class="book-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:var(--space-3);">
              <div class="section-header" style="margin-bottom:0;">
                <div class="section-title-group">
                  <h3 class="section-title">Hoạt động 7 ngày qua</h3>
                  <span class="section-title-zh">近七日记录</span>
                </div>
              </div>

              <div class="activity-bars-chart" role="img" aria-label="Biểu đồ số từ và bài tập trong 7 ngày gần nhất">
                ${dayMetrics
                  .map((m) => {
                    const heightPct = Math.max(6, Math.round((m.totalActivity / maxDayVal) * 100));
                    return `
                      <div class="activity-bar-col">
                        <span class="activity-bar-val">${m.totalActivity > 0 ? m.totalActivity : ""}</span>
                        <div class="activity-bar-track">
                          <div class="activity-bar-fill ${m.totalActivity > 0 ? "is-nonzero" : ""}" style="height:${heightPct}%;" title="${m.words} từ · ${m.exercises} bài tập"></div>
                        </div>
                        <span class="activity-bar-date">${escapeHtml(m.label)}</span>
                      </div>
                    `;
                  })
                  .join("")}
              </div>

              <div style="font-size:0.78rem; color:var(--text-muted); display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px;">
                <span>Phân bổ từ: Đã thuộc ${pctMastered}% · Đang học ${pctLearning}% · Cần ôn ${pctReview}%</span>
                <span>Chưa học: ${countNew} từ</span>
              </div>
            </div>
          </section>

          <!-- TIẾN ĐỘ CHI TIẾT THEO TỪNG BÀI HỌC -->
          <section class="book-card">
            <div class="section-header">
              <div class="section-title-group">
                <h3 class="section-title">Tiến độ theo từng bài học</h3>
                <span class="section-title-zh">各课进度</span>
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.75rem;">
              ${lessons
                .map((l) => {
                  const lWords = allVocab.filter((w) => (w.appearInLessons || [w.lessonId]).includes(l.id));
                  const lLearned = lWords.filter((w) => vocabProg[w.id] && vocabProg[w.id].status !== "new").length;
                  const lMastered = lWords.filter((w) => vocabProg[w.id] && vocabProg[w.id].status === "mastered").length;
                  const lGr = allGrammar.filter((g) => g.lessonId === l.id);
                  const lGrDone = lGr.filter((g) => grammarProg[g.id] && grammarProg[g.id].completed).length;
                  const lRd = allReading.filter((r) => r.lessonId === l.id);
                  const lRdDone = lRd.filter((r) => readingProg[r.id] && readingProg[r.id].completed).length;

                  const totalItems = lWords.length + lGr.length + lRd.length || 1;
                  const doneItems = lLearned + lGrDone + lRdDone;
                  const pct = Math.min(100, Math.round((doneItems / totalItems) * 100));

                  return `
                    <div class="lesson-progress-row">
                      <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap; margin-bottom:4px;">
                        <div>
                          <strong style="color:var(--accent-primary);">Bài ${l.number}:</strong>
                          <span style="font-family:var(--font-serif-zh); font-weight:700; margin-left:4px;">${escapeHtml(l.titleZh)}</span>
                          <span style="font-size:0.84rem; color:var(--text-secondary);"> — ${escapeHtml(l.titleVi)}</span>
                        </div>
                        <div style="font-size:0.8rem; color:var(--text-secondary); display:flex; gap:0.65rem; flex-wrap:wrap; align-items:center;">
                          <span>Từ: <strong>${lLearned}/${lWords.length}</strong> · Thuộc ${lMastered}</span>
                          <span>Ngữ pháp: <strong>${lGrDone}/${lGr.length}</strong></span>
                          <span>Đọc: <strong>${lRdDone}/${lRd.length}</strong></span>
                          <a href="#/vocabulary?lesson=${l.id}" class="goal-pill" style="text-decoration:none;">Học bài</a>
                        </div>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${pct}%;"></div>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </section>

          <!-- LỊCH SỬ BÀI LUYỆN TẬP & QUẢN LÝ DỮ LIỆU AN TOÀN -->
          <section class="two-col-grid">
            <div class="book-card">
              <div class="section-header" style="margin-bottom:0.65rem;">
                <div class="section-title-group">
                  <h3 class="section-title">Lịch sử làm bài gần đây</h3>
                  <span class="section-title-zh">练习记录</span>
                </div>
              </div>

              ${
                exerciseHist.length === 0
                  ? `<div class="empty-state-box">
                      <p>Chưa có lượt chấm điểm bài tập nào.</p>
                      <a href="#/practice" class="btn btn-secondary btn-sm">Luyện tập ngay</a>
                     </div>`
                  : `<div style="display:flex; flex-direction:column; gap:6px;">
                      ${exerciseHist
                        .slice(-8)
                        .reverse()
                        .map((h) => {
                          const lnum = HSKHub.utils.getLessonNumber(h.lessonId);
                          const ok = h.score === h.total;
                          return `
                            <div class="sample-item-row" style="padding:0.55rem 0.8rem;">
                              <div style="min-width:0;">
                                <div style="font-size:0.88rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                  Bài ${lnum} · ${escapeHtml(h.titleVi || h.exerciseId)}
                                </div>
                              </div>
                              <span class="badge ${ok ? "badge-jade" : "badge-warning"}">${h.score}/${h.total}</span>
                            </div>
                          `;
                        })
                        .join("")}
                     </div>`
              }
            </div>

            <div class="book-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:var(--space-3);">
              <div>
                <div class="section-header" style="margin-bottom:0.5rem;">
                  <div class="section-title-group">
                    <h3 class="section-title">Sao lưu & Quản lý dữ liệu</h3>
                    <span class="section-title-zh">数据备份</span>
                  </div>
                </div>
                <p style="font-size:0.88rem; color:var(--text-secondary);">
                  Toàn bộ tiến độ học tập được lưu trực tiếp trên trình duyệt của thiết bị này. Hãy xuất tệp JSON định kỳ để sao lưu hoặc chuyển tiến độ sang máy tính / điện thoại khác.
                </p>
              </div>

              <div style="display:flex; flex-direction:column; gap:0.6rem;">
                <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" id="st-export-bottom">Tải xuống bản sao lưu (.json)</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="st-import-bottom">Khôi phục từ tệp (.json)</button>
                </div>

                <div style="padding-top:0.65rem; border-top:1px dashed var(--border-subtle); display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
                  <span style="font-size:0.8rem; color:var(--text-muted);">Xóa toàn bộ tiến độ để học lại từ đầu:</span>
                  ${
                    !confirmResetArmed
                      ? `<button type="button" class="btn btn-secondary btn-sm" id="st-arm-reset" style="color:var(--accent-primary);">Đặt lại tiến độ</button>`
                      : `<div style="display:flex; gap:6px;">
                          <button type="button" class="btn btn-primary btn-sm" id="st-confirm-reset">Xác nhận xóa hết</button>
                          <button type="button" class="btn btn-secondary btn-sm" id="st-cancel-reset">Hủy</button>
                         </div>`
                  }
                </div>
              </div>
            </div>
          </section>
        </div>
      `;

      function triggerExport() {
        const jsonStr = HSKHub.storage.exportBackupData();
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `melody-learning-backup-${HSKHub.storage.getTodayKey()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        HSKHub.utils.showToast("Đã tải xuống tệp JSON sao lưu tiến độ.");
      }

      function triggerImport() {
        const fileInput = document.getElementById("import-backup-input");
        if (fileInput) fileInput.click();
      }

      container.querySelector("#st-export-btn").addEventListener("click", triggerExport);
      container.querySelector("#st-export-bottom").addEventListener("click", triggerExport);
      container.querySelector("#st-import-btn").addEventListener("click", triggerImport);
      container.querySelector("#st-import-bottom").addEventListener("click", triggerImport);

      const armBtn = container.querySelector("#st-arm-reset");
      if (armBtn) {
        armBtn.addEventListener("click", () => {
          confirmResetArmed = true;
          render();
        });
      }

      const cancelBtn = container.querySelector("#st-cancel-reset");
      if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
          confirmResetArmed = false;
          render();
        });
      }

      const confirmBtn = container.querySelector("#st-confirm-reset");
      if (confirmBtn) {
        confirmBtn.addEventListener("click", () => {
          HSKHub.storage.resetAllProgress();
          confirmResetArmed = false;
          HSKHub.utils.refreshTopbarStreak();
          HSKHub.utils.showToast("Đã đặt lại toàn bộ tiến độ học tập về ban đầu.");
          render();
        });
      }
    }

    render();
  }

  HSKHub.statistics = {
    renderStatisticsPage
  };
})(window);
