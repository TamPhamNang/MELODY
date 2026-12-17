/* ==========================================================================
   PRACTICE.JS – Phân hệ Luyện tập Củng cố (#/practice)
   Hỗ trợ đầy đủ 6 dạng bài tập tương tác thân thiện Máy tính & Điện thoại:
   1. Trắc nghiệm (multiple_choice)     4. Sắp xếp câu (sentence_order)
   2. Nối cặp câu/nghĩa (matching)      5. Dịch câu Việt–Trung (translation)
   3. Điền từ chỗ trống (fill_blank)    6. Nghe hiểu MP3 (listening)
   Tự động chấm điểm, giải thích đáp án, lưu lịch sử & đẩy câu sai vào Sổ tay.
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  const TYPE_META = {
    ALL: { label: "Tất cả dạng" },
    multiple_choice: { label: "Trắc nghiệm" },
    matching: { label: "Nối câu" },
    fill_blank: { label: "Điền từ" },
    sentence_order: { label: "Xếp câu" },
    translation: { label: "Dịch câu" },
    listening: { label: "Nghe hiểu" }
  };

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  /** Xóa chú thích số trang tài liệu cũ trong đề bài để giao diện sạch */
  function cleanPromptVi(raw) {
    return String(raw || "")
      .replace(/\s*\(Bài\s*\d+\s*[–-]\s*Trang\s*[^)]+\)/gi, "")
      .replace(/\s*\(Trang\s*[^)]+\)/gi, "")
      .trim();
  }

  /** Chuẩn hóa câu tiếng Trung khi chấm bài xếp câu / dịch câu (bỏ qua khoảng trắng & dấu câu cuối) */
  function normalizeChineseAnswer(str) {
    return String(str || "")
      .replace(/[\s，。！？、,.!?;；：:""''「」]/g, "")
      .trim();
  }

  function shuffleDeterministically(arr, seedStr) {
    const copy = arr.slice();
    let hash = 2166136261;
    const s = String(seedStr || "melody");
    for (let i = 0; i < s.length; i++) {
      hash ^= s.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (let i = copy.length - 1; i > 0; i--) {
      hash ^= i * 2654435761;
      hash = Math.imul(hash, 16777619);
      const j = Math.abs(hash) % (i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    // Tránh trường hợp mảng sau khi trộn trùng khít 100% thứ tự gốc (với cột nối B hoặc xếp câu)
    if (copy.length > 1 && copy.every((v, idx) => v === arr[idx])) {
      const first = copy.shift();
      copy.push(first);
    }
    return copy;
  }

  /** Sinh bài tập Nghe hiểu (Dạng 6 – listening) cho mỗi bài học từ Hội thoại & Từ vựng thực tế */
  function buildListeningExercises() {
    const lessons = HSKHub.state.lessons || [];
    const dialogues = HSKHub.state.reading || [];
    const vocab = HSKHub.state.vocabulary || [];
    const generated = [];

    lessons.forEach((lesson) => {
      const lessonLines = [];
      dialogues
        .filter((d) => d.lessonId === lesson.id)
        .forEach((d) => {
          (d.lines || []).forEach((ln) => {
            if (ln.hanzi && ln.meaningVi && ln.hanzi.length >= 4) {
              lessonLines.push(ln);
            }
          });
        });

      const otherLines = [];
      dialogues
        .filter((d) => d.lessonId !== lesson.id)
        .forEach((d) => {
          (d.lines || []).slice(0, 2).forEach((ln) => {
            if (ln.hanzi && ln.meaningVi) otherLines.push(ln);
          });
        });

      const lessonWords = vocab.filter((w) => w.lessonId === lesson.id);
      const questions = [];

      // 2 câu nghe lời thoại chọn nghĩa đúng
      lessonLines.slice(0, 2).forEach((ln, idx) => {
        const distractors = shuffleDeterministically(
          lessonLines
            .filter((x) => x.hanzi !== ln.hanzi && x.meaningVi !== ln.meaningVi)
            .concat(otherLines),
          `${lesson.id}_LQ_${idx}`
        )
          .slice(0, 3)
          .map((x) => x.meaningVi);

        const opts = shuffleDeterministically([ln.meaningVi, ...distractors], `${lesson.id}_LOPT_${idx}`);
        questions.push({
          id: `${lesson.id}_LS_Q${idx + 1}`,
          audioText: ln.hanzi,
          pinyin: ln.pinyin,
          options: opts,
          answerIndex: opts.indexOf(ln.meaningVi),
          hanziReveal: ln.hanzi
        });
      });

      // 2 câu nghe từ vựng chọn Hán tự & nghĩa đúng
      lessonWords.slice(0, 2).forEach((w, idx) => {
        const correctLabel = `${w.hanzi} — ${w.meaningVi}`;
        const distractors = shuffleDeterministically(
          lessonWords
            .filter((x) => x.id !== w.id)
            .concat(vocab.filter((x) => x.lessonId !== lesson.id).slice(0, 8)),
          `${lesson.id}_LW_${idx}`
        )
          .slice(0, 3)
          .map((x) => `${x.hanzi} — ${x.meaningVi}`);

        const opts = shuffleDeterministically([correctLabel, ...distractors], `${lesson.id}_LWOPT_${idx}`);
        questions.push({
          id: `${lesson.id}_LS_W${idx + 1}`,
          audioText: w.hanzi,
          pinyin: w.pinyin,
          options: opts,
          answerIndex: opts.indexOf(correctLabel),
          hanziReveal: w.hanzi
        });
      });

      if (questions.length > 0) {
        generated.push({
          id: `${lesson.id}_LISTEN`,
          lessonId: lesson.id,
          type: "listening",
          titleVi: `Nghe hiểu hội thoại & từ vựng Bài ${lesson.number}`,
          promptVi: "Bấm nút Nghe phát âm ở từng câu rồi chọn đáp án đúng nhất:",
          questions,
          explanationVi: "Nghe lại từng câu ở tốc độ 0.7x nếu bạn muốn phân biệt rõ từng âm tiết và thanh điệu."
        });
      }
    });

    return generated;
  }

  /** Tách câu tiếng Trung thành các mảnh từ gợi ý để người dùng điện thoại không có bàn phím Trung vẫn ghép dịch được */
  function buildTranslationWordChips(ex) {
    const primary = (ex.acceptedAnswers && ex.acceptedAnswers[0]) || "";
    const clean = primary.replace(/[。！？.!?]/g, "").trim();
    if (!clean) return [];

    const vocabSet = new Set((HSKHub.state.vocabulary || []).map((w) => w.hanzi));
    const chips = [];
    let i = 0;
    while (i < clean.length) {
      if (/[，、,\s]/.test(clean[i])) {
        if (clean[i] === "，" || clean[i] === "、") chips.push(clean[i]);
        i++;
        continue;
      }
      let matched = null;
      for (let len = Math.min(4, clean.length - i); len >= 2; len--) {
        const sub = clean.slice(i, i + len);
        if (vocabSet.has(sub)) {
          matched = sub;
          break;
        }
      }
      if (matched) {
        chips.push(matched);
        i += matched.length;
      } else {
        chips.push(clean[i]);
        i++;
      }
    }
    return shuffleDeterministically(chips, ex.id + "_TR_CHIPS");
  }

  function renderPracticePage(container, query) {
    const course = HSKHub.utils.getActiveCourse();
    const allExercises = (HSKHub.state.exercises || []).concat(buildListeningExercises());
    const savedLesson = HSKHub.storage.getSummaryStats().lastActiveLesson;
    const initialLesson = (query && query.lesson) || savedLesson || "ALL";

    const state = {
      lesson: initialLesson,
      typeFilter: (query && query.type) || "ALL",
      activeExId: (query && query.ex) || null,
      // Trạng thái bài làm hiện tại
      submitted: false,
      resultSummary: null,
      mcPick: null,
      fillPicks: {},         // questionId -> pickedOption
      orderPickedIdx: [],    // danh sách index trong shuffledTokens
      translationInput: "",
      showHint: false,
      matchingActiveLeft: null,
      matchingPairs: {},     // leftIdx -> rightShuffledIdx
      listeningPicks: {}     // questionId -> optIdx
    };

    function getFilteredExercises() {
      return allExercises.filter((ex) => {
        if (state.lesson !== "ALL" && ex.lessonId !== state.lesson) return false;
        if (state.typeFilter !== "ALL" && ex.type !== state.typeFilter) return false;
        return true;
      });
    }

    function resetAttemptState(ex) {
      state.activeExId = ex ? ex.id : null;
      state.submitted = false;
      state.resultSummary = null;
      state.mcPick = null;
      state.fillPicks = {};
      state.orderPickedIdx = [];
      state.translationInput = "";
      state.showHint = false;
      state.matchingActiveLeft = null;
      state.matchingPairs = {};
      state.listeningPicks = {};
    }

    const startList = getFilteredExercises();
    const initialEx =
      (state.activeExId && allExercises.find((e) => e.id === state.activeExId)) ||
      startList[0] ||
      allExercises[0];
    if (initialEx && state.lesson !== "ALL" && initialEx.lessonId !== state.lesson) {
      state.lesson = initialEx.lessonId;
    }
    resetAttemptState(initialEx);

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Luyện tập Củng cố</span>
              <span class="module-banner-zh">综合练习</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              6 dạng bài tập thực hành tương tác giúp kiểm tra ngữ pháp, từ vựng và nghe hiểu. Các câu sai tự động lưu vào Sổ tay cá nhân.
            </p>
          </div>

          <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
            <select id="pr-lesson-select" class="select-control" style="width:auto; min-width:200px;" aria-label="Lọc bài tập theo bài học">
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

        <!-- THANH LỌC 6 DẠNG BÀI TẬP -->
        <div class="mode-tabs" id="pr-type-tabs" role="tablist" aria-label="Chọn dạng bài tập">
          ${Object.keys(TYPE_META)
            .map(
              (k) => `
            <button type="button" role="tab" class="mode-tab ${state.typeFilter === k ? "is-active" : ""}" data-pr-type="${k}" aria-selected="${state.typeFilter === k}">
              <span>${escapeHtml(TYPE_META[k].label)}</span>
            </button>`
            )
            .join("")}
        </div>

        <div class="practice-layout">
          <aside class="book-card writing-sidebar-card" style="padding: var(--space-3); display:flex; flex-direction:column; gap:var(--space-2);">
            <div style="font-size:0.78rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; padding:0 4px;" id="pr-count-label">Danh sách bài tập</div>
            <div class="writing-word-list" id="pr-ex-list" role="listbox" aria-label="Danh sách bài tập"></div>
          </aside>

          <div class="book-card" id="pr-stage" style="display:flex; flex-direction:column; gap:var(--space-4);"></div>
        </div>
      </div>
    `;

    const lessonSelect = container.querySelector("#pr-lesson-select");
    const exListEl = container.querySelector("#pr-ex-list");
    const countLabelEl = container.querySelector("#pr-count-label");
    const stageEl = container.querySelector("#pr-stage");

    function getCompletedExerciseSet() {
      const hist = HSKHub.storage.readKey("exerciseHistory") || [];
      const map = new Map();
      hist.forEach((h) => {
        const prev = map.get(h.exerciseId);
        if (!prev || h.score / (h.total || 1) >= prev.score / (prev.total || 1)) {
          map.set(h.exerciseId, h);
        }
      });
      return map;
    }

    function renderExerciseList() {
      const list = getFilteredExercises();
      const bestMap = getCompletedExerciseSet();
      countLabelEl.textContent = `${list.length} bài luyện tập`;

      if (list.length === 0) {
        exListEl.innerHTML = `<p style="font-size:0.86rem; color:var(--text-muted); padding:0.75rem;">Không có bài tập khớp bộ lọc.</p>`;
        return;
      }

      exListEl.innerHTML = list
        .map((ex) => {
          const active = ex.id === state.activeExId;
          const best = bestMap.get(ex.id);
          const lnum = HSKHub.utils.getLessonNumber(ex.lessonId);
          const typeInfo = TYPE_META[ex.type] || { label: ex.type };
          return `
            <button type="button" class="writing-word-item ${active ? "is-selected" : ""}" data-pr-pick="${ex.id}">
              <div style="min-width:0;">
                <div style="font-size:0.74rem; color:var(--accent-primary); font-weight:700;">
                  Bài ${lnum} · ${escapeHtml(typeInfo.label)}
                </div>
                <div style="font-size:0.88rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${escapeHtml(ex.titleVi)}
                </div>
              </div>
              ${
                best
                  ? `<span class="badge ${best.score === best.total ? "badge-jade" : "badge-warning"}">${best.score}/${best.total}</span>`
                  : ""
              }
            </button>
          `;
        })
        .join("");

      exListEl.querySelectorAll("[data-pr-pick]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = allExercises.find((e) => e.id === btn.getAttribute("data-pr-pick"));
          if (found) {
            resetAttemptState(found);
            renderExerciseList();
            renderExerciseStage();
          }
        });
      });
    }

    function gradeCurrentExercise(ex) {
      let score = 0;
      let total = 1;
      const details = [];

      if (ex.type === "multiple_choice") {
        total = 1;
        if (state.mcPick === null) {
          HSKHub.utils.showToast("Hãy chọn một đáp án trước khi nộp bài!");
          return false;
        }
        const ok = state.mcPick === ex.answerIndex;
        if (ok) score = 1;
        else {
          HSKHub.storage.addWrongAnswerLog({
            exerciseId: ex.id,
            lessonId: ex.lessonId,
            titleVi: ex.titleVi,
            prompt: cleanPromptVi(ex.promptVi),
            userAnswer: ex.options[state.mcPick] || "",
            correctAnswer: ex.options[ex.answerIndex] || "",
            explanationVi: ex.explanationVi || ""
          });
        }
        details.push({
          ok,
          label: cleanPromptVi(ex.promptVi),
          userAns: ex.options[state.mcPick],
          rightAns: ex.options[ex.answerIndex]
        });
      } else if (ex.type === "fill_blank") {
        const qs = ex.questions || [];
        total = qs.length;
        if (qs.some((q) => !state.fillPicks[q.id])) {
          HSKHub.utils.showToast("Hãy chọn từ cho tất cả các câu trước khi chấm điểm!");
          return false;
        }
        qs.forEach((q) => {
          const picked = state.fillPicks[q.id];
          const ok = picked === q.answer;
          if (ok) score++;
          else {
            HSKHub.storage.addWrongAnswerLog({
              exerciseId: ex.id,
              lessonId: ex.lessonId,
              titleVi: ex.titleVi,
              prompt: q.sentence,
              userAnswer: picked,
              correctAnswer: q.answer,
              explanationVi: q.meaningVi || ex.explanationVi || ""
            });
          }
          details.push({
            ok,
            label: q.sentence,
            userAns: picked,
            rightAns: q.answer,
            note: q.meaningVi
          });
        });
      } else if (ex.type === "matching") {
        const pairs = ex.pairs || [];
        const rightPool = shuffleDeterministically(pairs, ex.id + "_RIGHT");
        total = pairs.length;
        if (Object.keys(state.matchingPairs).length < total) {
          HSKHub.utils.showToast("Hãy nối đủ tất cả các cặp bên trái và bên phải!");
          return false;
        }
        pairs.forEach((p, lIdx) => {
          const rShufIdx = state.matchingPairs[lIdx];
          const chosenRightObj = rightPool[rShufIdx];
          const ok = chosenRightObj && chosenRightObj.right === p.right;
          if (ok) score++;
          else {
            HSKHub.storage.addWrongAnswerLog({
              exerciseId: ex.id,
              lessonId: ex.lessonId,
              titleVi: ex.titleVi,
              prompt: p.left,
              userAnswer: chosenRightObj ? chosenRightObj.right : "",
              correctAnswer: p.right,
              explanationVi: ex.explanationVi || ""
            });
          }
          details.push({
            ok,
            label: p.left,
            userAns: chosenRightObj ? chosenRightObj.right : "",
            rightAns: p.right
          });
        });
      } else if (ex.type === "sentence_order") {
        total = 1;
        const shuffled = shuffleDeterministically(ex.tokens || [], ex.id + "_ORDER");
        if (state.orderPickedIdx.length === 0) {
          HSKHub.utils.showToast("Hãy bấm các thẻ từ để xếp thành câu trước khi nộp!");
          return false;
        }
        const userSentence = state.orderPickedIdx.map((idx) => shuffled[idx]).join("");
        const normUser = normalizeChineseAnswer(userSentence);
        const ok = (ex.acceptedAnswers || []).some((ans) => normalizeChineseAnswer(ans) === normUser);
        if (ok) score = 1;
        else {
          HSKHub.storage.addWrongAnswerLog({
            exerciseId: ex.id,
            lessonId: ex.lessonId,
            titleVi: ex.titleVi,
            prompt: cleanPromptVi(ex.promptVi),
            userAnswer: userSentence,
            correctAnswer: ex.acceptedAnswers[0] || "",
            explanationVi: ex.explanationVi || ""
          });
        }
        details.push({
          ok,
          label: ex.meaningVi || cleanPromptVi(ex.promptVi),
          userAns: userSentence,
          rightAns: ex.acceptedAnswers.join(" / ")
        });
      } else if (ex.type === "translation") {
        total = 1;
        const val = state.translationInput.trim();
        if (!val) {
          HSKHub.utils.showToast("Hãy nhập hoặc bấm thẻ từ ghép câu tiếng Trung trước khi nộp!");
          return false;
        }
        const normUser = normalizeChineseAnswer(val);
        const ok = (ex.acceptedAnswers || []).some((ans) => normalizeChineseAnswer(ans) === normUser);
        if (ok) score = 1;
        else {
          HSKHub.storage.addWrongAnswerLog({
            exerciseId: ex.id,
            lessonId: ex.lessonId,
            titleVi: ex.titleVi,
            prompt: ex.sourceSentence || cleanPromptVi(ex.promptVi),
            userAnswer: val,
            correctAnswer: ex.acceptedAnswers[0] || "",
            explanationVi: ex.explanationVi || ""
          });
        }
        details.push({
          ok,
          label: ex.sourceSentence || ex.meaningVi,
          userAns: val,
          rightAns: ex.acceptedAnswers.join(" / "),
          note: ex.pinyin
        });
      } else if (ex.type === "listening") {
        const qs = ex.questions || [];
        total = qs.length;
        if (qs.some((q) => state.listeningPicks[q.id] === undefined)) {
          HSKHub.utils.showToast("Hãy nghe và chọn đáp án cho đủ các câu!");
          return false;
        }
        qs.forEach((q, idx) => {
          const pickedIdx = state.listeningPicks[q.id];
          const ok = pickedIdx === q.answerIndex;
          if (ok) score++;
          else {
            HSKHub.storage.addWrongAnswerLog({
              exerciseId: ex.id,
              lessonId: ex.lessonId,
              titleVi: ex.titleVi,
              prompt: `Nghe câu ${idx + 1}: ${q.hanziReveal}`,
              userAnswer: q.options[pickedIdx] || "",
              correctAnswer: q.options[q.answerIndex] || "",
              explanationVi: `${q.hanziReveal} (${q.pinyin || ""})`
            });
          }
          details.push({
            ok,
            label: `${q.hanziReveal} (${q.pinyin || ""})`,
            userAns: q.options[pickedIdx],
            rightAns: q.options[q.answerIndex]
          });
        });
      }

      state.submitted = true;
      state.resultSummary = { score, total, details };
      HSKHub.storage.recordExerciseAttempt({
        exerciseId: ex.id,
        lessonId: ex.lessonId,
        titleVi: ex.titleVi,
        type: ex.type,
        score,
        total
      });
      HSKHub.utils.refreshTopbarStreak();
      renderExerciseList();
      renderExerciseStage();
      return true;
    }

    function renderExerciseBodyHtml(ex) {
      if (ex.type === "multiple_choice") {
        return `
          <div style="display:flex; flex-direction:column; gap:0.6rem;">
            ${(ex.options || [])
              .map((opt, idx) => {
                let cls = state.mcPick === idx ? "btn-primary" : "btn-secondary";
                if (state.submitted) {
                  if (idx === ex.answerIndex) cls = "btn-quiz-correct";
                  else if (idx === state.mcPick) cls = "btn-quiz-wrong";
                }
                return `
                  <button type="button" class="btn ${cls}" data-pr-mc="${idx}" ${state.submitted ? "disabled" : ""} style="justify-content:flex-start; text-align:left; white-space:normal;">
                    <strong>${String.fromCharCode(65 + idx)}.</strong>&nbsp;<span>${escapeHtml(opt)}</span>
                  </button>
                `;
              })
              .join("")}
          </div>
        `;
      }

      if (ex.type === "fill_blank") {
        return `
          <div style="display:flex; flex-direction:column; gap:1rem;">
            ${(ex.questions || [])
              .map((q, qIdx) => {
                const picked = state.fillPicks[q.id] || "";
                const displaySentence = picked
                  ? q.sentence.replace("___", `[ ${picked} ]`)
                  : q.sentence;
                return `
                  <div class="practice-subcard">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
                      <div style="font-family:var(--font-serif-zh); font-size:1.18rem; font-weight:700;">
                        ${qIdx + 1}. ${escapeHtml(displaySentence)}
                      </div>
                      <button type="button" class="btn btn-icon btn-sm" data-pr-speak="${escapeHtml(q.sentence.replace("___", q.answer))}" title="Nghe câu hoàn chỉnh">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                        </svg>
                      </button>
                    </div>
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.6rem;">
                      ${(q.options || [])
                        .map((opt) => {
                          let cls = picked === opt ? "btn-primary" : "btn-secondary";
                          if (state.submitted) {
                            if (opt === q.answer) cls = "btn-quiz-correct";
                            else if (opt === picked) cls = "btn-quiz-wrong";
                          }
                          return `
                            <button type="button" class="btn ${cls} btn-sm" data-pr-fill-q="${q.id}" data-pr-fill-val="${escapeHtml(opt)}" ${state.submitted ? "disabled" : ""} style="font-family:var(--font-serif-zh); font-size:1.05rem;">
                              ${escapeHtml(opt)}
                            </button>
                          `;
                        })
                        .join("")}
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        `;
      }

      if (ex.type === "matching") {
        const pairs = ex.pairs || [];
        const rightPool = shuffleDeterministically(pairs, ex.id + "_RIGHT");
        // Bảng tra ngược rightIdx -> leftIdx đã nối
        const rightToLeft = {};
        Object.keys(state.matchingPairs).forEach((lKey) => {
          rightToLeft[state.matchingPairs[lKey]] = Number(lKey);
        });

        return `
          <div style="font-size:0.84rem; color:var(--text-muted);">
            Cách làm: Bấm chọn 1 mục ở <strong>Cột A</strong> rồi bấm mục tương ứng ở <strong>Cột B</strong> để ghép cặp (bấm lại để đổi cặp).
          </div>
          <div class="matching-columns">
            <div class="matching-col">
              <div class="matching-col-title">Cột A</div>
              ${pairs
                .map((p, lIdx) => {
                  const isSelecting = state.matchingActiveLeft === lIdx;
                  const pairedR = state.matchingPairs[lIdx];
                  const hasPair = pairedR !== undefined;
                  let borderCls = "";
                  if (state.submitted && hasPair) {
                    borderCls = rightPool[pairedR].right === p.right ? "is-match-right" : "is-match-wrong";
                  }
                  return `
                    <button type="button" class="matching-item ${isSelecting ? "is-selecting" : ""} ${hasPair ? "is-paired" : ""} ${borderCls}" data-match-left="${lIdx}" ${state.submitted ? "disabled" : ""}>
                      <span class="badge badge-cinnabar">${lIdx + 1}</span>
                      <div style="flex:1; min-width:0;">
                        <div style="font-family:var(--font-serif-zh); font-size:1.04rem; font-weight:700;">${escapeHtml(p.left)}</div>
                        ${p.leftPinyin ? `<div style="font-size:0.78rem; color:var(--text-muted);">${HSKHub.utils.formatPinyinHtml(p.leftPinyin)}</div>` : ""}
                      </div>
                      ${hasPair ? `<span class="badge badge-bronze">→ ${String.fromCharCode(65 + pairedR)}</span>` : ""}
                    </button>
                  `;
                })
                .join("")}
            </div>

            <div class="matching-col">
              <div class="matching-col-title">Cột B</div>
              ${rightPool
                .map((p, rIdx) => {
                  const linkedL = rightToLeft[rIdx];
                  const hasPair = linkedL !== undefined;
                  return `
                    <button type="button" class="matching-item ${hasPair ? "is-paired" : ""}" data-match-right="${rIdx}" ${state.submitted ? "disabled" : ""}>
                      <span class="badge badge-bronze">${String.fromCharCode(65 + rIdx)}</span>
                      <div style="flex:1; min-width:0;">
                        <div style="font-family:var(--font-serif-zh); font-size:1.02rem; font-weight:700;">${escapeHtml(p.right)}</div>
                        ${p.rightPinyin ? `<div style="font-size:0.78rem; color:var(--text-muted);">${HSKHub.utils.formatPinyinHtml(p.rightPinyin)}</div>` : ""}
                      </div>
                      ${hasPair ? `<span class="badge badge-cinnabar">Cặp ${linkedL + 1}</span>` : ""}
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>
        `;
      }

      if (ex.type === "sentence_order") {
        const shuffled = shuffleDeterministically(ex.tokens || [], ex.id + "_ORDER");
        const pickedSet = new Set(state.orderPickedIdx);

        return `
          <div class="practice-subcard">
            <div style="font-size:0.8rem; color:var(--text-muted); font-weight:600; margin-bottom:0.4rem;">Câu của bạn (bấm vào từ đã xếp để trả lại):</div>
            <div class="sentence-slot-box" id="pr-order-slot">
              ${
                state.orderPickedIdx.length === 0
                  ? `<span style="color:var(--text-muted); font-size:0.88rem;">Bấm các thẻ từ bên dưới theo đúng trật tự ngữ pháp...</span>`
                  : state.orderPickedIdx
                      .map(
                        (tokIdx, pos) => `
                      <button type="button" class="word-order-chip is-placed" data-order-remove="${pos}" ${state.submitted ? "disabled" : ""}>
                        ${escapeHtml(shuffled[tokIdx])}
                      </button>`
                      )
                      .join("")
              }
            </div>
          </div>

          <div>
            <div style="font-size:0.8rem; color:var(--text-muted); font-weight:600; margin-bottom:0.4rem;">Các thẻ từ cho sẵn:</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${shuffled
                .map(
                  (tok, idx) => `
                <button type="button" class="word-order-chip ${pickedSet.has(idx) ? "is-used" : ""}" data-order-add="${idx}" ${pickedSet.has(idx) || state.submitted ? "disabled" : ""}>
                  ${escapeHtml(tok)}
                </button>`
                )
                .join("")}
            </div>
          </div>
        `;
      }

      if (ex.type === "translation") {
        const helperChips = buildTranslationWordChips(ex);
        return `
          <div class="practice-subcard">
            <div style="font-size:0.8rem; color:var(--text-muted); font-weight:600;">Câu gốc / Nội dung cần diễn đạt:</div>
            <div style="font-size:1.08rem; font-weight:700; margin-top:4px;">${escapeHtml(ex.sourceSentence || ex.meaningVi)}</div>
            ${
              ex.hintVi
                ? `<div style="margin-top:0.5rem;">
                    ${
                      state.showHint
                        ? `<div style="font-size:0.86rem; color:var(--accent-secondary-text); background:var(--accent-secondary-soft); padding:0.4rem 0.65rem; border-radius:var(--radius-sm);">${escapeHtml(ex.hintVi)}</div>`
                        : `<button type="button" class="goal-pill" id="pr-toggle-hint">Xem gợi ý cấu trúc</button>`
                    }
                   </div>`
                : ""
            }
          </div>

          <div style="display:flex; flex-direction:column; gap:0.5rem;">
            <label for="pr-trans-input" style="font-size:0.84rem; font-weight:600; color:var(--text-secondary);">
              Gõ câu tiếng Trung hoặc bấm các mảnh từ gợi ý bên dưới để ghép câu:
            </label>
            <div style="display:flex; gap:0.5rem;">
              <input type="text" id="pr-trans-input" class="input-control" value="${escapeHtml(state.translationInput)}" placeholder="Nhập chữ Hán tại đây..." ${state.submitted ? "disabled" : ""} style="font-family:var(--font-serif-zh); font-size:1.15rem;" />
              <button type="button" class="btn btn-secondary btn-sm" id="pr-trans-clear" ${state.submitted ? "disabled" : ""}>Xóa</button>
            </div>

            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
              ${helperChips
                .map(
                  (ch) => `
                <button type="button" class="word-order-chip" data-trans-chip="${escapeHtml(ch)}" ${state.submitted ? "disabled" : ""}>
                  ${escapeHtml(ch)}
                </button>`
                )
                .join("")}
            </div>
          </div>
        `;
      }

      if (ex.type === "listening") {
        return `
          <div style="display:flex; flex-direction:column; gap:1rem;">
            ${(ex.questions || [])
              .map((q, qIdx) => {
                const picked = state.listeningPicks[q.id];
                return `
                  <div class="practice-subcard">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.65rem;">
                      <strong style="font-size:0.95rem;">Câu nghe ${qIdx + 1}</strong>
                      <button type="button" class="btn btn-primary btn-sm" data-pr-speak="${escapeHtml(q.audioText)}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                        </svg>
                        <span>Bấm nghe âm thanh</span>
                      </button>
                    </div>

                    ${
                      state.submitted
                        ? `<div style="margin-bottom:0.5rem; font-family:var(--font-serif-zh); font-size:1.05rem; font-weight:700; color:var(--accent-primary);">
                            Nội dung: ${escapeHtml(q.hanziReveal)} · ${HSKHub.utils.formatPinyinHtml(q.pinyin || "")}
                           </div>`
                        : ""
                    }

                    <div style="display:flex; flex-direction:column; gap:6px;">
                      ${(q.options || [])
                        .map((opt, oIdx) => {
                          let cls = picked === oIdx ? "btn-primary" : "btn-secondary";
                          if (state.submitted) {
                            if (oIdx === q.answerIndex) cls = "btn-quiz-correct";
                            else if (oIdx === picked) cls = "btn-quiz-wrong";
                          }
                          return `
                            <button type="button" class="btn ${cls} btn-sm" data-pr-listen-q="${q.id}" data-pr-listen-opt="${oIdx}" ${state.submitted ? "disabled" : ""} style="justify-content:flex-start; text-align:left; white-space:normal;">
                              <strong>${String.fromCharCode(65 + oIdx)}.</strong>&nbsp;<span>${escapeHtml(opt)}</span>
                            </button>
                          `;
                        })
                        .join("")}
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        `;
      }

      return "";
    }

    function renderExerciseStage() {
      const list = getFilteredExercises();
      const ex = allExercises.find((e) => e.id === state.activeExId) || list[0];
      if (!ex) {
        stageEl.innerHTML = `<p style="text-align:center; padding:2rem; color:var(--text-muted);">Hãy chọn một dạng bài hoặc bài học khác để luyện tập.</p>`;
        return;
      }

      const idxInList = list.findIndex((e) => e.id === ex.id);
      const lnum = HSKHub.utils.getLessonNumber(ex.lessonId);
      const typeInfo = TYPE_META[ex.type] || { label: ex.type };

      let summaryHtml = "";
      if (state.submitted && state.resultSummary) {
        const { score, total, details } = state.resultSummary;
        const pct = Math.round((score / (total || 1)) * 100);
        const perfect = score === total;
        summaryHtml = `
          <div class="practice-result-banner" style="padding:1rem 1.25rem; border-radius:var(--radius-md); border:1.5px solid ${perfect ? "var(--status-success)" : "var(--accent-primary)"}; background:${perfect ? "var(--status-success-bg)" : "var(--accent-primary-soft)"};">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
              <strong style="font-size:1.05rem; color:${perfect ? "var(--status-success)" : "var(--accent-primary)"};">
                ${perfect ? "✓ Xuất sắc! Đúng tuyệt đối" : "Kết quả bài làm"}: ${score} / ${total} (${pct}%)
              </strong>
              ${!perfect ? `<a href="#/notebook?tab=wrong" class="btn btn-secondary btn-sm">Xem trong Sổ tay câu sai</a>` : ""}
            </div>

            ${
              ex.explanationVi
                ? `<p style="font-size:0.88rem; color:var(--text-primary); margin-top:0.45rem;"><strong>Giải thích:</strong> ${escapeHtml(ex.explanationVi)}</p>`
                : ""
            }

            <div style="display:flex; flex-direction:column; gap:6px; margin-top:0.6rem;">
              ${details
                .map(
                  (d) => `
                <div style="font-size:0.84rem; padding:0.4rem 0.65rem; border-radius:var(--radius-sm); background:var(--bg-surface);">
                  <strong style="color:${d.ok ? "var(--status-success)" : "var(--accent-primary)"};">${d.ok ? "✓" : "✗"}</strong>
                  ${d.ok ? ` Đáp án: <strong>${escapeHtml(d.rightAns)}</strong>` : ` Bạn chọn: <del>${escapeHtml(d.userAns)}</del> → Đúng: <strong>${escapeHtml(d.rightAns)}</strong>`}
                  ${d.note ? `<span style="color:var(--text-secondary);"> · ${escapeHtml(d.note)}</span>` : ""}
                </div>`
                )
                .join("")}
            </div>
          </div>
        `;
      }

      stageEl.innerHTML = `
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; padding-bottom:0.75rem; border-bottom:1px solid var(--border-subtle);">
          <div>
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.35rem;">
              <span class="seal-tag">Bài ${lnum}</span>
              <span class="badge badge-bronze">${escapeHtml(typeInfo.label)}</span>
            </div>
            <h3 style="font-size:1.22rem; font-weight:700;">${escapeHtml(ex.titleVi)}</h3>
            <p style="font-size:0.92rem; color:var(--text-secondary); margin-top:4px;">${escapeHtml(cleanPromptVi(ex.promptVi))}</p>
          </div>
        </div>

        ${renderExerciseBodyHtml(ex)}

        ${summaryHtml}

        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; padding-top:0.75rem; border-top:1px solid var(--border-subtle);">
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            ${
              !state.submitted
                ? `<button type="button" class="btn btn-primary" id="pr-submit-btn">✓ Chấm điểm bài này</button>`
                : `<button type="button" class="btn btn-bronze" id="pr-retry-btn">Làm lại bài này</button>`
            }
          </div>

          <div style="display:flex; gap:0.5rem; align-items:center;">
            <button type="button" class="btn btn-secondary btn-sm" id="pr-prev-btn" ${idxInList <= 0 ? "disabled" : ""}>← Bài trước</button>
            <button type="button" class="btn btn-secondary btn-sm" id="pr-next-btn" ${idxInList < 0 || idxInList >= list.length - 1 ? "disabled" : ""}>Bài tiếp →</button>
          </div>
        </div>
      `;

      // Gắn sự kiện cho từng dạng bài
      stageEl.querySelectorAll("[data-pr-speak]").forEach((btn) => {
        btn.addEventListener("click", () => HSKHub.speak(btn.getAttribute("data-pr-speak"), btn));
      });

      stageEl.querySelectorAll("[data-pr-mc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.mcPick = Number(btn.getAttribute("data-pr-mc"));
          renderExerciseStage();
        });
      });

      stageEl.querySelectorAll("[data-pr-fill-q]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.fillPicks[btn.getAttribute("data-pr-fill-q")] = btn.getAttribute("data-pr-fill-val");
          renderExerciseStage();
        });
      });

      stageEl.querySelectorAll("[data-match-left]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lIdx = Number(btn.getAttribute("data-match-left"));
          state.matchingActiveLeft = state.matchingActiveLeft === lIdx ? null : lIdx;
          renderExerciseStage();
        });
      });

      stageEl.querySelectorAll("[data-match-right]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rIdx = Number(btn.getAttribute("data-match-right"));
          if (state.matchingActiveLeft === null) {
            // Tự chọn mục chưa nối đầu tiên ở cột A cho nhanh trên điện thoại
            const pairs = ex.pairs || [];
            const firstFree = pairs.findIndex((_, i) => state.matchingPairs[i] === undefined);
            if (firstFree === -1) return;
            state.matchingActiveLeft = firstFree;
          }
          // Xóa liên kết cũ nếu mục phải này đã gắn với câu trái khác
          Object.keys(state.matchingPairs).forEach((k) => {
            if (state.matchingPairs[k] === rIdx) delete state.matchingPairs[k];
          });
          state.matchingPairs[state.matchingActiveLeft] = rIdx;
          state.matchingActiveLeft = null;
          renderExerciseStage();
        });
      });

      stageEl.querySelectorAll("[data-order-add]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.orderPickedIdx.push(Number(btn.getAttribute("data-order-add")));
          renderExerciseStage();
        });
      });

      stageEl.querySelectorAll("[data-order-remove]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pos = Number(btn.getAttribute("data-order-remove"));
          state.orderPickedIdx.splice(pos, 1);
          renderExerciseStage();
        });
      });

      const hintBtn = stageEl.querySelector("#pr-toggle-hint");
      if (hintBtn) {
        hintBtn.addEventListener("click", () => {
          state.showHint = true;
          renderExerciseStage();
        });
      }

      const transInput = stageEl.querySelector("#pr-trans-input");
      if (transInput) {
        transInput.addEventListener("input", () => {
          state.translationInput = transInput.value;
        });
      }

      const transClear = stageEl.querySelector("#pr-trans-clear");
      if (transClear) {
        transClear.addEventListener("click", () => {
          state.translationInput = "";
          renderExerciseStage();
        });
      }

      stageEl.querySelectorAll("[data-trans-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.translationInput += btn.getAttribute("data-trans-chip");
          renderExerciseStage();
        });
      });

      stageEl.querySelectorAll("[data-pr-listen-q]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const qid = btn.getAttribute("data-pr-listen-q");
          state.listeningPicks[qid] = Number(btn.getAttribute("data-pr-listen-opt"));
          renderExerciseStage();
        });
      });

      const submitBtn = stageEl.querySelector("#pr-submit-btn");
      if (submitBtn) submitBtn.addEventListener("click", () => gradeCurrentExercise(ex));

      const retryBtn = stageEl.querySelector("#pr-retry-btn");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          resetAttemptState(ex);
          renderExerciseStage();
        });
      }

      const prevBtn = stageEl.querySelector("#pr-prev-btn");
      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          if (idxInList > 0) {
            resetAttemptState(list[idxInList - 1]);
            renderExerciseList();
            renderExerciseStage();
          }
        });
      }

      const nextBtn = stageEl.querySelector("#pr-next-btn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          if (idxInList >= 0 && idxInList < list.length - 1) {
            resetAttemptState(list[idxInList + 1]);
            renderExerciseList();
            renderExerciseStage();
          }
        });
      }
    }

    lessonSelect.addEventListener("change", () => {
      state.lesson = lessonSelect.value;
      HSKHub.storage.setLastActiveLesson(state.lesson, course.id);
      if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
      const list = getFilteredExercises();
      resetAttemptState(list[0] || null);
      renderExerciseList();
      renderExerciseStage();
    });

    container.querySelectorAll("[data-pr-type]").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.typeFilter = tab.getAttribute("data-pr-type");
        container.querySelectorAll("[data-pr-type]").forEach((t) => {
          const act = t === tab;
          t.classList.toggle("is-active", act);
          t.setAttribute("aria-selected", String(act));
        });
        const list = getFilteredExercises();
        resetAttemptState(list[0] || null);
        renderExerciseList();
        renderExerciseStage();
      });
    });

    renderExerciseList();
    renderExerciseStage();
  }

  HSKHub.practice = {
    renderPracticePage
  };
})(window);
