/* ==========================================================================
   GAME.JS – Trò chơi "Đại dương Từ vựng · Gõ chữ đẩy lùi cá mập" (#/game)
   - Lấy cảm hứng từ game gõ chữ dưới đại dương: đàn cá mập mang từ vựng bơi từ
     phải sang trái về phía Mèo Thợ Lặn MELODY.
   - Gõ đúng Pinyin không dấu (hỗ trợ cả bàn phím vật lý PC lẫn bàn phím cảm ứng
     tích hợp sẵn cho điện thoại) để thắp sáng từng chữ cái, đẩy lùi cá mập và
     nghe phát âm tiếng Trung chuẩn ngay khi diệt xong!
   - Hỗ trợ lọc theo Bài học, Từ loại, 3 chế độ gợi ý và 3 mức tốc độ bơi.
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});
  const GAME_STORAGE_KEY = "hsk1_hub_shark_game";

  let activeRafId = null;
  let activeKeyHandler = null;

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  function loadBestStats() {
    try {
      const raw = window.localStorage.getItem(GAME_STORAGE_KEY);
      if (!raw) return { highScore: 0, bestWpm: 0 };
      const p = JSON.parse(raw);
      return {
        highScore: Number(p.highScore) || 0,
        bestWpm: Number(p.bestWpm) || 0
      };
    } catch (_) {
      return { highScore: 0, bestWpm: 0 };
    }
  }

  function saveBestStats(score, wpm) {
    const prev = loadBestStats();
    const next = {
      highScore: Math.max(prev.highScore, score),
      bestWpm: Math.max(prev.bestWpm, wpm)
    };
    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(next));
    } catch (_) {}
    return next;
  }

  /** Chuyển chuỗi Pinyin sang chuỗi chữ cái gõ phím a-z (chữ ü chuẩn hóa về v, khi gõ chấp nhận cả u và v) */
  function pinyinToTypingKey(pinyinStr) {
    return String(pinyinStr || "")
      .toLowerCase()
      .replace(/[ǖǘǚǜü]/g, "v")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z]/g, "");
  }

  function stopActiveGame() {
    if (activeRafId) {
      cancelAnimationFrame(activeRafId);
      activeRafId = null;
    }
    if (activeKeyHandler) {
      window.removeEventListener("keydown", activeKeyHandler);
      activeKeyHandler = null;
    }
  }

  /** SVG Cá mập đại dương phong cách hoạt hình sắc nét */
  function renderSharkSvg() {
    return `
      <svg class="shark-svg" viewBox="0 0 150 68" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <!-- Đuôi cá mập -->
        <path d="M118 35L144 16L135 35L144 53L118 35Z" fill="#4BA3C7"/>
        <!-- Vây lưng -->
        <path d="M62 19L78 3L84 21Z" fill="#4BA3C7"/>
        <!-- Thân cá mập -->
        <path d="M10 36C18 20 46 15 80 18C104 20 118 28 124 35C118 43 102 50 78 51C46 52 20 47 10 36Z" fill="#6EC6E6"/>
        <!-- Bụng trắng sáng -->
        <path d="M15 39C28 48 56 50 86 48C101 47 112 43 118 39C98 42 52 43 15 39Z" fill="#E6F7FC"/>
        <!-- Vây ngực -->
        <path d="M56 43L70 59L77 45Z" fill="#4BA3C7"/>
        <!-- Mắt & Khe mang -->
        <circle cx="31" cy="31" r="3.2" fill="#13293D"/>
        <circle cx="30" cy="30" r="1.1" fill="#FFFFFF"/>
        <path d="M47 28V38M52 28V38M57 29V37" stroke="#2D7D9F" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
    `;
  }

  /** SVG Mèo Thợ Lặn MELODY canh giữ bờ trái */
  function renderCatDiverSvg() {
    return `
      <svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="36" cy="38" r="27" fill="rgba(255, 253, 249, 0.16)" stroke="#8CE0FF" stroke-width="2"/>
        <path d="M20 33L21 18L31 28Z" fill="#FFFDF9"/>
        <path d="M52 33L51 18L41 28Z" fill="#FFFDF9"/>
        <path d="M22.5 31L23 22.5L29 28.5Z" fill="#E8C98E"/>
        <path d="M49.5 31L49 22.5L43 28.5Z" fill="#E8C98E"/>
        <ellipse cx="36" cy="40" rx="16" ry="13.5" fill="#FFFDF9"/>
        <circle cx="30" cy="38.5" r="2.3" fill="#262421"/>
        <circle cx="42" cy="38.5" r="2.3" fill="#262421"/>
        <circle cx="29.3" cy="37.8" r="0.8" fill="#FFFDF9"/>
        <circle cx="41.3" cy="37.8" r="0.8" fill="#FFFDF9"/>
        <path d="M34.5 41.5H37.5L36 43.3Z" fill="#A83232"/>
        <path d="M32 44.2Q34 46.3 36 44Q38 46.3 40 44.2" stroke="#262421" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="54" cy="18" r="3" fill="rgba(140,224,255,0.55)"/>
        <circle cx="60" cy="11" r="2" fill="rgba(140,224,255,0.45)"/>
      </svg>
    `;
  }

  function renderGamePage(container, query) {
    stopActiveGame();

    const course = HSKHub.utils.getActiveCourse();
    const posGroups = (HSKHub.vocabulary && HSKHub.vocabulary.POS_GROUPS) || [
      { value: "ALL", label: "Tất cả từ loại" }
    ];
    const savedLesson = HSKHub.storage.getSummaryStats().lastActiveLesson;
    const initialLesson = (query && query.lesson) || savedLesson || "ALL";
    const isTouchViewport = (window.innerWidth || 1024) <= 860 || "ontouchstart" in window;

    const bestInit = loadBestStats();

    const state = {
      lesson: initialLesson,
      pos: (query && query.pos) || "ALL",
      clueMode: "hanzi_vi", // 'hanzi_vi' | 'hanzi_only' | 'vi_only'
      speedLevel: "normal", // 'relax' | 'normal' | 'fast'
      showTouchKeyboard: isTouchViewport,
      status: "ready",      // 'ready' | 'playing' | 'paused' | 'gameover'
      lives: 3,
      score: 0,
      combo: 0,
      wordsCleared: 0,
      charsTypedCorrect: 0,
      startedAtMs: 0,
      elapsedPlayMs: 0,
      lastFrameTs: 0,
      spawnCooldownMs: 0,
      wave: 1,
      sharks: [],           // [{ uid, word, key, typedLen, xPct, lane, speedPctPerSec, repelled }]
      lockedSharkUid: null,
      missedWords: [],
      highScore: bestInit.highScore,
      bestWpm: bestInit.bestWpm,
      studiedSetInSession: new Set()
    };

    let uidCounter = 1;

    function getCandidatePool() {
      return (HSKHub.state.vocabulary || []).filter((w) => {
        if (state.lesson !== "ALL" && !(w.appearInLessons || [w.lessonId]).includes(state.lesson)) {
          return false;
        }
        if (
          state.pos !== "ALL" &&
          HSKHub.vocabulary &&
          HSKHub.vocabulary.matchesPosGroup &&
          !HSKHub.vocabulary.matchesPosGroup(w.pos, state.pos)
        ) {
          return false;
        }
        const key = pinyinToTypingKey(w.pinyin);
        return key.length >= 1 && key.length <= 14;
      });
    }

    function computeCurrentWpm() {
      const minutes = state.elapsedPlayMs / 60000;
      if (minutes < 0.03) return 0;
      return Math.round(state.charsTypedCorrect / 5 / minutes);
    }

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Đại dương Từ vựng</span>
              <span class="module-banner-zh">词汇海洋</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              Gõ nhanh Pinyin không dấu để đẩy lùi đàn cá mập, rèn tốc độ phản xạ mặt chữ và nghe phát âm chuẩn theo từng từ.
            </p>
          </div>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="gm-toggle-kb-btn">
              ${state.showTouchKeyboard ? "Ẩn bàn phím ảo" : "Hiện bàn phím ảo"}
            </button>
          </div>
        </div>

        <!-- THANH CẤU HÌNH BÀI HỌC, TỪ LOẠI, GỢI Ý & TỐC ĐỘ -->
        <div class="book-card" style="padding: var(--space-3) var(--space-4);">
          <div class="filter-bar">
            <select id="gm-lesson-select" class="select-control" aria-label="Chọn bài học">
              <option value="ALL" ${state.lesson === "ALL" ? "selected" : ""}>Tất cả ${HSKHub.state.lessons.length} bài</option>
              ${HSKHub.state.lessons
                .map(
                  (l) =>
                    `<option value="${l.id}" ${state.lesson === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                )
                .join("")}
            </select>

            <select id="gm-pos-select" class="select-control" aria-label="Chọn từ loại">
              ${posGroups
                .map(
                  (g) =>
                    `<option value="${g.value}" ${state.pos === g.value ? "selected" : ""}>${escapeHtml(g.label)}</option>`
                )
                .join("")}
            </select>

            <select id="gm-clue-select" class="select-control" aria-label="Chế độ hiển thị gợi ý">
              <option value="hanzi_vi" selected>Hiện Hán tự + Nghĩa</option>
              <option value="hanzi_only">Chỉ hiện Hán tự</option>
              <option value="vi_only">Chỉ hiện Nghĩa Việt</option>
            </select>

            <select id="gm-speed-select" class="select-control" aria-label="Tốc độ cá mập bơi">
              <option value="relax">Tốc độ: Thư giãn</option>
              <option value="normal" selected>Tốc độ: Tiêu chuẩn</option>
              <option value="fast">Tốc độ: Nhanh</option>
            </select>
          </div>
        </div>

        <!-- SÂN KHẤU ĐẠI DƯƠNG -->
        <div class="shark-ocean-arena" id="gm-ocean-arena" tabindex="0" aria-label="Khung trò chơi gõ từ đẩy lùi cá mập">
          <!-- Tia nắng mặt nước -->
          <div class="ocean-sunbeams" aria-hidden="true"></div>

          <!-- HUD TRÊN CÙNG (MẠNG TIM, WPM, ĐIỂM, ĐỢT) -->
          <div class="ocean-hud">
            <div class="ocean-hud-left">
              <span class="ocean-pill" id="gm-hud-wave">Đợt 1</span>
              <span class="ocean-pill" id="gm-hud-combo">Combo x0</span>
            </div>

            <div class="ocean-hud-right">
              <div class="ocean-hearts" id="gm-hud-hearts" aria-label="Số mạng còn lại"></div>
              <span class="ocean-pill"><strong id="gm-hud-wpm">0</strong> WPM</span>
              <span class="ocean-pill">Điểm: <strong id="gm-hud-score">0</strong></span>
              <span class="ocean-pill topbar-hide-mobile">Kỷ lục: <strong id="gm-hud-best">${state.highScore}</strong></span>
              <button type="button" class="ocean-ctrl-btn" id="gm-pause-btn" style="display:none;">Tạm dừng</button>
            </div>
          </div>

          <!-- MÈO THỢ LẶN BÊN BỜ TRÁI -->
          <div class="ocean-diver-guard" aria-hidden="true">
            ${renderCatDiverSvg()}
          </div>

          <!-- LỚP CHỨA ĐÀN CÁ MẬP ĐANG BƠI -->
          <div class="ocean-sharks-layer" id="gm-sharks-layer"></div>

          <!-- LỚP PHỦ BẮT ĐẦU / TẠM DỪNG / KẾT THÚC -->
          <div class="ocean-overlay" id="gm-overlay"></div>

          <!-- DÒNG HƯỚNG DẪN ĐÁY ĐẠI DƯƠNG -->
          <div class="ocean-floor-bar">
            <span>Gõ đủ chữ cái Pinyin không dấu để đẩy lùi cá mập · Bấm phím Esc hoặc ⌫ để đổi mục tiêu</span>
          </div>
        </div>

        <!-- BÀN PHÍM CẢM ỨNG QWERTY TÍCH HỢP CHO ĐIỆN THOẠI -->
        <div class="shark-touch-keyboard" id="gm-touch-kb" style="display:${state.showTouchKeyboard ? "flex" : "none"};" aria-label="Bàn phím cảm ứng gõ Pinyin">
          ${[
            ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
            ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
            ["z", "x", "c", "v", "b", "n", "m", "BACK"]
          ]
            .map(
              (row) => `
            <div class="shark-kb-row">
              ${row
                .map((k) =>
                  k === "BACK"
                    ? `<button type="button" class="shark-kb-key shark-kb-key--wide" data-gm-key="BACKSPACE" aria-label="Bỏ chọn mục tiêu">⌫</button>`
                    : `<button type="button" class="shark-kb-key" data-gm-key="${k}">${k}</button>`
                )
                .join("")}
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    const lessonSelect = container.querySelector("#gm-lesson-select");
    const posSelect = container.querySelector("#gm-pos-select");
    const clueSelect = container.querySelector("#gm-clue-select");
    const speedSelect = container.querySelector("#gm-speed-select");
    const toggleKbBtn = container.querySelector("#gm-toggle-kb-btn");
    const touchKbEl = container.querySelector("#gm-touch-kb");
    const arenaEl = container.querySelector("#gm-ocean-arena");
    const sharksLayer = container.querySelector("#gm-sharks-layer");
    const overlayEl = container.querySelector("#gm-overlay");
    const pauseBtn = container.querySelector("#gm-pause-btn");

    const hudWave = container.querySelector("#gm-hud-wave");
    const hudCombo = container.querySelector("#gm-hud-combo");
    const hudHearts = container.querySelector("#gm-hud-hearts");
    const hudWpm = container.querySelector("#gm-hud-wpm");
    const hudScore = container.querySelector("#gm-hud-score");
    const hudBest = container.querySelector("#gm-hud-best");

    function updateHudDom() {
      hudWave.textContent = `Đợt ${state.wave}`;
      hudCombo.textContent = `Combo x${state.combo}`;
      hudWpm.textContent = String(computeCurrentWpm());
      hudScore.textContent = String(state.score);
      hudBest.textContent = String(state.highScore);

      let heartsHtml = "";
      for (let i = 0; i < 3; i++) {
        const alive = i < state.lives;
        heartsHtml += `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="${alive ? "#FF6B81" : "rgba(255,255,255,0.2)"}" stroke="${alive ? "#FF6B81" : "rgba(255,255,255,0.35)"}" stroke-width="1.8" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        `;
      }
      hudHearts.innerHTML = heartsHtml;
      pauseBtn.style.display = state.status === "playing" || state.status === "paused" ? "inline-flex" : "none";
      pauseBtn.textContent = state.status === "paused" ? "Tiếp tục" : "Tạm dừng";
    }

    function renderOverlay() {
      const poolCount = getCandidatePool().length;

      if (state.status === "playing") {
        overlayEl.style.display = "none";
        return;
      }

      overlayEl.style.display = "flex";

      if (state.status === "ready") {
        overlayEl.innerHTML = `
          <div class="ocean-modal-card">
            <span class="seal-tag">词汇海洋</span>
            <h3 style="font-size:1.35rem; color:#FFFDF9;">Sẵn sàng săn từ đẩy lùi cá mập!</h3>
            <p style="font-size:0.9rem; color:rgba(255,253,249,0.84);">
              Bộ từ đang chọn có <strong>${poolCount} từ vựng</strong>. Hãy gõ trực tiếp các chữ cái Pinyin không dấu trên bàn phím để đẩy lùi cá mập trước khi chúng chạm tới Mèo Thợ Lặn!
            </p>
            ${
              poolCount === 0
                ? `<p style="color:#FFB4A2; font-weight:600;">Bộ lọc hiện tại không có từ vựng nào. Hãy chọn Bài học hoặc Từ loại khác ở thanh trên!</p>`
                : `<button type="button" class="btn btn-primary" id="gm-start-btn" style="min-width:190px;">Bắt đầu chơi</button>`
            }
          </div>
        `;
        const startBtn = overlayEl.querySelector("#gm-start-btn");
        if (startBtn) startBtn.addEventListener("click", startNewGame);
        return;
      }

      if (state.status === "paused") {
        overlayEl.innerHTML = `
          <div class="ocean-modal-card">
            <h3 style="font-size:1.3rem; color:#FFFDF9;">Đang tạm dừng</h3>
            <div style="display:flex; gap:0.6rem; flex-wrap:wrap; justify-content:center;">
              <button type="button" class="btn btn-primary" id="gm-resume-btn">Tiếp tục chơi</button>
              <button type="button" class="btn btn-secondary" id="gm-restart-btn">Chơi ván mới</button>
            </div>
          </div>
        `;
        overlayEl.querySelector("#gm-resume-btn").addEventListener("click", resumeGame);
        overlayEl.querySelector("#gm-restart-btn").addEventListener("click", startNewGame);
        return;
      }

      if (state.status === "gameover") {
        const finalWpm = computeCurrentWpm();
        const best = saveBestStats(state.score, finalWpm);
        state.highScore = best.highScore;
        state.bestWpm = best.bestWpm;
        updateHudDom();

        overlayEl.innerHTML = `
          <div class="ocean-modal-card">
            <span class="badge badge-bronze">Kết thúc lượt chơi</span>
            <h3 style="font-size:1.4rem; color:#FFFDF9;">Đã đẩy lùi ${state.wordsCleared} cá mập!</h3>
            <div style="display:flex; gap:1rem; justify-content:center; flex-wrap:wrap; font-size:0.95rem; color:#FFFDF9;">
              <span>Điểm: <strong>${state.score}</strong></span>
              <span>Tốc độ: <strong>${finalWpm} WPM</strong></span>
              <span>Kỷ lục: <strong>${state.highScore}</strong></span>
            </div>

            ${
              state.missedWords.length > 0
                ? `<div style="width:100%; text-align:left; background:rgba(0,0,0,0.28); padding:0.65rem 0.85rem; border-radius:var(--radius-md); max-height:130px; overflow-y:auto;">
                    <div style="font-size:0.76rem; color:rgba(255,253,249,0.72); margin-bottom:4px;">Các từ để lọt · bấm để nghe:</div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      ${state.missedWords
                        .map(
                          (w) =>
                            `<button type="button" class="ocean-pill" data-gm-review-speak="${escapeHtml(w.hanzi)}" style="cursor:pointer; border:1px solid rgba(255,255,255,0.3);">
                              ${escapeHtml(w.hanzi)} · ${escapeHtml(w.meaningVi)}
                             </button>`
                        )
                        .join("")}
                    </div>
                   </div>`
                : ""
            }

            <div style="display:flex; gap:0.6rem; flex-wrap:wrap; justify-content:center;">
              <button type="button" class="btn btn-primary" id="gm-again-btn">Chơi lại ngay</button>
              <a href="#/vocabulary${state.lesson !== "ALL" ? `?lesson=${state.lesson}` : ""}" class="btn btn-secondary">Ôn lại từ vựng</a>
            </div>
          </div>
        `;

        overlayEl.querySelectorAll("[data-gm-review-speak]").forEach((b) => {
          b.addEventListener("click", () => HSKHub.speak(b.getAttribute("data-gm-review-speak")));
        });
        overlayEl.querySelector("#gm-again-btn").addEventListener("click", startNewGame);
      }
    }

    /** Không bao giờ hiện sẵn Pinyin trên cá mập: chỉ hiện số ô trống "_" và mở dần những chữ cái người chơi tự nhớ & gõ đúng */
    function buildSharkLettersHtml(shark) {
      const letters = shark.key.split("");
      const isLocked = shark.uid === state.lockedSharkUid;

      return letters
        .map((ch, idx) => {
          if (idx < shark.typedLen) {
            return `<span class="shark-letter is-typed">${ch}</span>`;
          }
          if (idx === shark.typedLen && isLocked) {
            return `<span class="shark-letter is-cursor">_</span>`;
          }
          return `<span class="shark-letter">_</span>`;
        })
        .join("");
    }

    function buildSharkClueHtml(word) {
      if (state.clueMode === "hanzi_only") {
        return `<span class="shark-clue-hz">${escapeHtml(word.hanzi)}</span>`;
      }
      if (state.clueMode === "vi_only") {
        return `<span class="shark-clue-vi">${escapeHtml(word.meaningVi)}</span>`;
      }
      return `<span class="shark-clue-hz">${escapeHtml(word.hanzi)}</span><span class="shark-clue-vi">${escapeHtml(word.meaningVi)}</span>`;
    }

    function spawnOneShark() {
      const pool = getCandidatePool();
      if (pool.length === 0) return;

      const activeSharks = state.sharks.filter((s) => !s.repelled);
      if (activeSharks.length >= 3) return;

      // Chọn làn bơi (0, 1, 2) đang trống hoặc có cá mập đã bơi xa khỏi điểm xuất phát
      const lanes = [0, 1, 2].filter((ln) => {
        const sameLane = activeSharks.filter((s) => s.lane === ln);
        return sameLane.every((s) => s.xPct < 58);
      });
      if (lanes.length === 0) return;
      const lane = lanes[Math.floor(Math.random() * lanes.length)];

      // Ưu tiên chọn từ có chữ cái đầu khác với các cá mập đang bơi để dễ khóa mục tiêu
      const usedFirstChars = new Set(activeSharks.map((s) => s.key[0]));
      const activeIds = new Set(activeSharks.map((s) => s.word.id));
      let candidates = pool.filter((w) => !activeIds.has(w.id) && !usedFirstChars.has(pinyinToTypingKey(w.pinyin)[0]));
      if (candidates.length === 0) {
        candidates = pool.filter((w) => !activeIds.has(w.id));
      }
      if (candidates.length === 0) candidates = pool;

      const word = candidates[Math.floor(Math.random() * candidates.length)];
      const key = pinyinToTypingKey(word.pinyin);

      const baseSpeedMap = { relax: 5.2, normal: 7.5, fast: 10.6 };
      const baseSpeed = baseSpeedMap[state.speedLevel] || 7.5;
      const waveBoost = Math.min(5.5, (state.wave - 1) * 0.65);
      // Từ dài bơi chậm hơn một chút để công bằng
      const lenFactor = Math.max(0.72, 1.08 - key.length * 0.03);

      const shark = {
        uid: uidCounter++,
        word,
        key,
        typedLen: 0,
        xPct: 83,
        lane,
        speedPctPerSec: (baseSpeed + waveBoost) * lenFactor,
        repelled: false
      };

      const el = document.createElement("div");
      el.className = "shark-entity";
      el.dataset.uid = String(shark.uid);
      el.style.top = `${15 + lane * 25}%`;
      el.style.left = `${shark.xPct}%`;
      el.innerHTML = `
        <div class="shark-clue-tag">${buildSharkClueHtml(word)}</div>
        ${renderSharkSvg()}
        <div class="shark-word-bar" data-shark-letters>${buildSharkLettersHtml(shark)}</div>
      `;
      sharksLayer.appendChild(el);
      shark.el = el;
      state.sharks.push(shark);
    }

    function updateSharkDom(shark) {
      if (!shark.el) return;
      shark.el.classList.toggle("is-locked", shark.uid === state.lockedSharkUid);
      const bar = shark.el.querySelector("[data-shark-letters]");
      if (bar) bar.innerHTML = buildSharkLettersHtml(shark);
    }

    function repelShark(shark) {
      shark.repelled = true;
      if (state.lockedSharkUid === shark.uid) state.lockedSharkUid = null;

      state.wordsCleared++;
      state.combo++;
      const gained = 10 * shark.key.length + Math.min(30, state.combo * 2);
      state.score += gained;
      state.wave = 1 + Math.floor(state.wordsCleared / 5);

      // Phát âm từ vừa gõ xong để ghi nhớ âm thanh
      HSKHub.speak(shark.word.hanzi);

      // Ghi nhận hoạt động học từ trong ngày
      if (!state.studiedSetInSession.has(shark.word.id)) {
        state.studiedSetInSession.add(shark.word.id);
        HSKHub.storage.recordStudyActivity("word", 1);
        HSKHub.utils.refreshTopbarStreak();
      }

      if (shark.el) {
        shark.el.classList.remove("is-locked");
        shark.el.classList.add("is-repelled");
        setTimeout(() => {
          if (shark.el) shark.el.remove();
        }, 420);
      }

      state.sharks = state.sharks.filter((s) => s.uid !== shark.uid);
      updateHudDom();

      // Sinh ngay cá mập tiếp theo nếu màn hình đang trống
      if (state.sharks.filter((s) => !s.repelled).length === 0) {
        state.spawnCooldownMs = 220;
      }
    }

    function handleTypedChar(rawChar) {
      if (state.status !== "playing") return;

      if (rawChar === "BACKSPACE" || rawChar === "ESCAPE") {
        if (state.lockedSharkUid !== null) {
          const locked = state.sharks.find((s) => s.uid === state.lockedSharkUid);
          state.lockedSharkUid = null;
          if (locked) {
            locked.typedLen = 0;
            updateSharkDom(locked);
          }
        }
        return;
      }

      const ch = String(rawChar || "").toLowerCase();
      if (!/^[a-z]$/.test(ch)) return;

      const active = state.sharks.filter((s) => !s.repelled);
      if (active.length === 0) return;

      let target = active.find((s) => s.uid === state.lockedSharkUid) || null;

      function charMatchesExpected(typed, expected) {
        if (typed === expected) return true;
        // Chấp nhận cả 'u' lẫn 'v' cho nguyên âm ü (đã chuẩn hóa thành 'v' trong key)
        if (expected === "v" && typed === "u") return true;
        return false;
      }

      if (!target) {
        // Tự động khóa vào con cá mập gần bờ trái nhất có chữ cái đầu khớp phím vừa gõ
        const matching = active
          .filter((s) => charMatchesExpected(ch, s.key[0]))
          .sort((a, b) => a.xPct - b.xPct);

        if (matching.length === 0) {
          state.combo = 0;
          updateHudDom();
          return;
        }

        target = matching[0];
        state.lockedSharkUid = target.uid;
        target.typedLen = 1;
        state.charsTypedCorrect++;

        if (target.typedLen >= target.key.length) {
          repelShark(target);
        } else {
          updateSharkDom(target);
          updateHudDom();
        }
        return;
      }

      const expected = target.key[target.typedLen];
      if (charMatchesExpected(ch, expected)) {
        target.typedLen++;
        state.charsTypedCorrect++;
        if (target.typedLen >= target.key.length) {
          repelShark(target);
        } else {
          updateSharkDom(target);
          updateHudDom();
        }
      } else {
        state.combo = 0;
        if (target.el) {
          target.el.classList.remove("is-shake");
          void target.el.offsetWidth;
          target.el.classList.add("is-shake");
        }
        updateHudDom();
      }
    }

    function stepFrame(nowTs) {
      if (state.status !== "playing") return;

      if (!state.lastFrameTs) state.lastFrameTs = nowTs;
      const dtMs = Math.min(80, nowTs - state.lastFrameTs);
      state.lastFrameTs = nowTs;
      state.elapsedPlayMs += dtMs;

      state.spawnCooldownMs -= dtMs;
      if (state.spawnCooldownMs <= 0) {
        spawnOneShark();
        const intervalBase = state.speedLevel === "fast" ? 1700 : state.speedLevel === "relax" ? 2700 : 2150;
        state.spawnCooldownMs = Math.max(1050, intervalBase - (state.wave - 1) * 95);
      }

      const dtSec = dtMs / 1000;
      const breached = [];

      state.sharks.forEach((s) => {
        if (s.repelled) return;
        s.xPct -= s.speedPctPerSec * dtSec;
        if (s.el) {
          s.el.style.left = `${s.xPct}%`;
        }
        if (s.xPct <= 7.5) {
          breached.push(s);
        }
      });

      if (breached.length > 0) {
        breached.forEach((b) => {
          if (state.lockedSharkUid === b.uid) state.lockedSharkUid = null;
          if (!state.missedWords.some((w) => w.id === b.word.id)) {
            state.missedWords.push(b.word);
          }
          if (b.el) b.el.remove();
          state.sharks = state.sharks.filter((x) => x.uid !== b.uid);
          state.lives = Math.max(0, state.lives - 1);
          state.combo = 0;
        });

        arenaEl.classList.remove("is-hit-flash");
        void arenaEl.offsetWidth;
        arenaEl.classList.add("is-hit-flash");
        updateHudDom();

        if (state.lives <= 0) {
          state.status = "gameover";
          sharksLayer.innerHTML = "";
          state.sharks = [];
          renderOverlay();
          return;
        }
      }

      activeRafId = requestAnimationFrame(stepFrame);
    }

    function startNewGame() {
      if (getCandidatePool().length === 0) return;
      sharksLayer.innerHTML = "";
      state.sharks = [];
      state.lockedSharkUid = null;
      state.lives = 3;
      state.score = 0;
      state.combo = 0;
      state.wordsCleared = 0;
      state.charsTypedCorrect = 0;
      state.elapsedPlayMs = 0;
      state.wave = 1;
      state.missedWords = [];
      state.status = "playing";
      state.lastFrameTs = 0;
      state.spawnCooldownMs = 120;

      updateHudDom();
      renderOverlay();
      arenaEl.focus();

      if (activeRafId) cancelAnimationFrame(activeRafId);
      activeRafId = requestAnimationFrame(stepFrame);
    }

    function pauseGame() {
      if (state.status !== "playing") return;
      state.status = "paused";
      if (activeRafId) {
        cancelAnimationFrame(activeRafId);
        activeRafId = null;
      }
      updateHudDom();
      renderOverlay();
    }

    function resumeGame() {
      if (state.status !== "paused") return;
      state.status = "playing";
      state.lastFrameTs = 0;
      updateHudDom();
      renderOverlay();
      activeRafId = requestAnimationFrame(stepFrame);
    }

    // Lắng nghe bàn phím vật lý trên máy tính
    activeKeyHandler = (e) => {
      if (HSKHub.router.getCurrentRoute().path !== "/game") {
        stopActiveGame();
        return;
      }
      if (document.querySelector(".modal-overlay.is-open")) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Backspace") {
        if (state.status === "playing") {
          e.preventDefault();
          handleTypedChar("BACKSPACE");
        }
        return;
      }
      if (e.key === "Escape") {
        handleTypedChar("ESCAPE");
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        if (state.status === "playing") {
          e.preventDefault();
          handleTypedChar(e.key);
        }
      }
    };
    window.addEventListener("keydown", activeKeyHandler);

    // Lắng nghe bàn phím cảm ứng trên điện thoại
    touchKbEl.querySelectorAll("[data-gm-key]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        handleTypedChar(btn.getAttribute("data-gm-key"));
      });
    });

    toggleKbBtn.addEventListener("click", () => {
      state.showTouchKeyboard = !state.showTouchKeyboard;
      touchKbEl.style.display = state.showTouchKeyboard ? "flex" : "none";
      toggleKbBtn.textContent = state.showTouchKeyboard ? "Ẩn bàn phím ảo" : "Hiện bàn phím ảo";
    });

    pauseBtn.addEventListener("click", () => {
      if (state.status === "playing") pauseGame();
      else if (state.status === "paused") resumeGame();
    });

    function onConfigChange() {
      state.lesson = lessonSelect.value;
      state.pos = posSelect.value;
      state.clueMode = clueSelect.value;
      state.speedLevel = speedSelect.value;
      HSKHub.storage.setLastActiveLesson(state.lesson, course.id);
      if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();

      if (state.status === "playing" || state.status === "paused") {
        if (activeRafId) cancelAnimationFrame(activeRafId);
        activeRafId = null;
      }
      sharksLayer.innerHTML = "";
      state.sharks = [];
      state.status = "ready";
      updateHudDom();
      renderOverlay();
    }

    lessonSelect.addEventListener("change", onConfigChange);
    posSelect.addEventListener("change", onConfigChange);
    clueSelect.addEventListener("change", onConfigChange);
    speedSelect.addEventListener("change", onConfigChange);

    updateHudDom();
    renderOverlay();
  }

  HSKHub.game = {
    renderGamePage,
    stopActiveGame
  };
})(window);
