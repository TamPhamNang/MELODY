/* ==========================================================================
   GAME.JS – Trò chơi "Đại dương Từ vựng · Gõ chữ đẩy lùi cá mập" (#/game)
   - Bối cảnh đại dương đa tầng sống động: sóng mặt nước, luồng nắng đung đưa,
     hạt lân tinh, đàn cá xa, sứa phát sáng, bọt khí, san hô & rong biển đu đưa.
   - Ẩn 100% Pinyin gợi ý (kể cả chú thích Pinyin phụ trong nghĩa tiếng Việt),
     chỉ hiển thị số ô trống "_" để người học tự nhớ & gõ Pinyin không dấu.
   - Tự động bung Toàn màn hình kèm bàn phím cảm ứng lớn khi bắt đầu chơi trên
     điện thoại để nhìn rõ và bấm phím thoải mái.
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

  /** Làm sạch nghĩa tiếng Việt trên thẻ cá mập:
   *  - Loại bỏ hoàn toàn mọi chú thích trong ngoặc đơn/ngoặc vuông để tuyệt đối không lọt Pinyin hay chữ Hán phụ
   *  - Rút gọn 1-2 nghĩa chính ngắn gọn để thẻ cá mập trên điện thoại luôn thoáng, dễ đọc
   */
  function cleanMeaningForClue(rawMeaning) {
    const raw = String(rawMeaning || "").trim();
    if (!raw) return "";

    let cleaned = raw
      .replace(/\([^)]*\)/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleaned) {
      // Trường hợp cả chuỗi nằm trong ngoặc: bóc ngoặc nhưng xóa sạch Hán tự & từ Pinyin có dấu
      cleaned = raw
        .replace(/[()[\]]/g, " ")
        .replace(/[\u4e00-\u9fff]+/g, " ")
        .replace(/\S*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]\S*/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    const parts = cleaned
      .split(/[;；/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    let primary = parts[0] || cleaned;

    const commaParts = primary
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (commaParts.length > 2) {
      primary = `${commaParts[0]}, ${commaParts[1]}`;
    }

    primary = primary.replace(/^[,.;:\-–—\s]+|[,.;:\-–—\s]+$/g, "");
    if (primary.length > 24) {
      primary = primary.slice(0, 23).trim() + "…";
    }
    return primary;
  }

  function exitNativeFullscreenSafe() {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (_) {}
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
    document.body.classList.remove("is-game-fullscreen");
    exitNativeFullscreenSafe();
  }

  /** SVG Cá mập đại dương có đuôi vẫy và bọt nước bơi mượt */
  function renderSharkSvg() {
    return `
      <div class="shark-swim-wrap" aria-hidden="true">
        <svg class="shark-svg" viewBox="0 0 156 68" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="sharkBodyGrad" x1="16" y1="14" x2="112" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#84D9F6"/>
              <stop offset="55%" stop-color="#53B4DA"/>
              <stop offset="100%" stop-color="#2D82A8"/>
            </linearGradient>
          </defs>
          <!-- Đuôi cá mập vẫy nhịp nhàng -->
          <g class="shark-tail-fin">
            <path d="M117 35L145 14L135 35L145 54L117 35Z" fill="#3C97BE"/>
          </g>
          <!-- Bọt nước nhỏ sau đuôi -->
          <circle cx="149" cy="26" r="2.2" fill="rgba(210, 248, 255, 0.55)"/>
          <circle cx="152" cy="41" r="1.6" fill="rgba(210, 248, 255, 0.4)"/>
          <!-- Vây lưng -->
          <path d="M60 19L77 2.5L84 21Z" fill="#3C97BE"/>
          <!-- Thân cá mập -->
          <path d="M10 36C18 19.5 46 14.5 80 17.5C104 19.5 118 28 124 35C118 43 102 50 78 51C46 52 20 47 10 36Z" fill="url(#sharkBodyGrad)"/>
          <!-- Viền sáng sống lưng -->
          <path d="M18 29C34 20 62 18 96 22" stroke="rgba(225, 251, 255, 0.55)" stroke-width="1.6" stroke-linecap="round"/>
          <!-- Bụng trắng sáng -->
          <path d="M15 39C28 48 56 50 86 48C101 47 112 43 118 39C98 42 52 43 15 39Z" fill="#EAF9FD"/>
          <!-- Vây ngực -->
          <path d="M55 43L69 60L77 45Z" fill="#358CB2"/>
          <!-- Mắt & Khe mang -->
          <circle cx="31" cy="31" r="3.4" fill="#0F2436"/>
          <circle cx="29.9" cy="29.9" r="1.2" fill="#FFFFFF"/>
          <path d="M47 28V38M52 28V38M57 29V37" stroke="#226888" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      </div>
    `;
  }

  /** SVG Mèo Thợ Lặn MELODY trong mũ lặn thủy tinh phát sáng */
  function renderCatDiverSvg() {
    return `
      <svg viewBox="0 0 76 76" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="38" cy="40" r="29" fill="rgba(164, 238, 255, 0.14)" stroke="#9AE7FF" stroke-width="2.2"/>
        <path d="M18 27C23 19 31 15 40 15" stroke="rgba(255,255,255,0.48)" stroke-width="2" stroke-linecap="round"/>
        <path d="M21 35L22 19L32.5 29.5Z" fill="#FFFDF9"/>
        <path d="M55 35L54 19L43.5 29.5Z" fill="#FFFDF9"/>
        <path d="M23.5 32.8L24.2 23.8L30.5 30Z" fill="#E8C98E"/>
        <path d="M52.5 32.8L51.8 23.8L45.5 30Z" fill="#E8C98E"/>
        <ellipse cx="38" cy="42" rx="16.5" ry="14" fill="#FFFDF9"/>
        <circle cx="31.8" cy="40.5" r="2.4" fill="#262421"/>
        <circle cx="44.2" cy="40.5" r="2.4" fill="#262421"/>
        <circle cx="31" cy="39.7" r="0.85" fill="#FFFDF9"/>
        <circle cx="43.4" cy="39.7" r="0.85" fill="#FFFDF9"/>
        <path d="M36.4 43.5H39.6L38 45.4Z" fill="#A83232"/>
        <path d="M33.8 46.3Q35.9 48.5 38 46.1Q40.1 48.5 42.2 46.3" stroke="#262421" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="58" cy="18" r="3.4" fill="rgba(176, 240, 255, 0.62)"/>
        <circle cx="65" cy="10" r="2.2" fill="rgba(176, 240, 255, 0.48)"/>
      </svg>
    `;
  }

  /** Dựng bối cảnh Đại dương đa tầng có hoạt ảnh (Sóng, Nắng, Lân tinh, Đàn cá, Sứa, Bọt khí, San hô & Rong biển) */
  function renderOceanBackdropHtml() {
    const bubblesSpec = [
      { left: 7, size: 7, dur: 6.4, delay: -1.2 },
      { left: 14, size: 11, dur: 8.2, delay: -4.5 },
      { left: 23, size: 6, dur: 7.1, delay: -2.8 },
      { left: 32, size: 13, dur: 9.6, delay: -6.1 },
      { left: 41, size: 8, dur: 6.9, delay: -0.7 },
      { left: 49, size: 10, dur: 8.8, delay: -3.4 },
      { left: 58, size: 6, dur: 6.2, delay: -5.2 },
      { left: 66, size: 14, dur: 10.4, delay: -2.1 },
      { left: 74, size: 8, dur: 7.5, delay: -4.9 },
      { left: 82, size: 11, dur: 8.9, delay: -1.8 },
      { left: 89, size: 7, dur: 6.7, delay: -3.9 },
      { left: 95, size: 9, dur: 7.9, delay: -6.6 }
    ];

    const planktonSpec = [
      { left: 12, top: 22, size: 5, delay: 0 },
      { left: 28, top: 36, size: 4, delay: -1.6 },
      { left: 45, top: 18, size: 6, delay: -3.1 },
      { left: 62, top: 44, size: 5, delay: -2.2 },
      { left: 78, top: 28, size: 6, delay: -4.0 },
      { left: 88, top: 54, size: 4, delay: -0.9 },
      { left: 35, top: 64, size: 5, delay: -2.7 },
      { left: 70, top: 68, size: 4, delay: -3.8 }
    ];

    const bubblesHtml = bubblesSpec
      .map(
        (b) =>
          `<span class="ocean-bubble" style="left:${b.left}%; width:${b.size}px; height:${b.size}px; animation-duration:${b.dur}s; animation-delay:${b.delay}s;"></span>`
      )
      .join("");

    const planktonHtml = planktonSpec
      .map(
        (p) =>
          `<span class="ocean-plankton-dot" style="left:${p.left}%; top:${p.top}%; width:${p.size}px; height:${p.size}px; animation-delay:${p.delay}s;"></span>`
      )
      .join("");

    const fishSchoolSvg = `
      <svg viewBox="0 0 120 42" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 14C24 9 34 9 40 14C34 19 24 19 18 14ZM18 14L10 9V19L18 14Z"/>
        <path d="M48 8C53 4 61 4 66 8C61 12 53 12 48 8ZM48 8L42 4V12L48 8Z"/>
        <path d="M56 24C62 19 72 19 78 24C72 29 62 29 56 24ZM56 24L48 19V29L56 24Z"/>
        <path d="M86 15C91 11 99 11 104 15C99 19 91 19 86 15ZM86 15L80 11V19L86 15Z"/>
        <path d="M30 31C35 27 43 27 48 31C43 35 35 35 30 31ZM30 31L24 27V35L30 31Z"/>
      </svg>
    `;

    const jellyfishSvg = `
      <svg viewBox="0 0 48 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M8 26C8 14 15 6 24 6C33 6 40 14 40 26C35 29 29 27 24 29C19 27 13 29 8 26Z" fill="rgba(176, 242, 255, 0.42)" stroke="rgba(216, 250, 255, 0.65)" stroke-width="1.3"/>
        <path d="M14 22C16 14 20 10 24 10" stroke="rgba(255,255,255,0.55)" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M15 28C13 38 16 46 13 56" stroke="rgba(182, 242, 255, 0.5)" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M21 29C20 40 23 48 21 59" stroke="rgba(182, 242, 255, 0.55)" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M28 29C29 39 26 48 29 58" stroke="rgba(182, 242, 255, 0.55)" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M34 28C36 37 33 46 36 55" stroke="rgba(182, 242, 255, 0.45)" stroke-width="1.3" stroke-linecap="round"/>
      </svg>
    `;

    return `
      <div class="ocean-scene-backdrop" aria-hidden="true">
        <!-- Ánh sáng & Sóng gợn mặt biển -->
        <div class="ocean-surface-glow"></div>
        <svg class="ocean-wave-track" viewBox="0 0 1200 44" preserveAspectRatio="none">
          <path d="M0 18 Q 75 4, 150 18 T 300 18 T 450 18 T 600 18 T 750 18 T 900 18 T 1050 18 T 1200 18 V0 H0 Z" fill="rgba(195, 248, 255, 0.45)"/>
        </svg>
        <svg class="ocean-wave-track ocean-wave-track--slow" viewBox="0 0 1200 44" preserveAspectRatio="none">
          <path d="M0 24 Q 100 8, 200 24 T 400 24 T 600 24 T 800 24 T 1000 24 T 1200 24 V0 H0 Z" fill="rgba(142, 232, 255, 0.35)"/>
        </svg>

        <!-- Luồng tia nắng xuyên làn nước -->
        <div class="ocean-godrays">
          <div class="ocean-ray ocean-ray--1"></div>
          <div class="ocean-ray ocean-ray--2"></div>
          <div class="ocean-ray ocean-ray--3"></div>
          <div class="ocean-ray ocean-ray--4"></div>
        </div>

        <!-- Hạt lân tinh lấp lánh -->
        ${planktonHtml}

        <!-- Đàn cá nhỏ tầng xa & Sứa phát sáng -->
        <div class="ocean-fish-school ocean-fish-school--a" style="color:#B4EEFF;">${fishSchoolSvg}</div>
        <div class="ocean-fish-school ocean-fish-school--b" style="color:#9EE4FF; transform:scaleX(-1);">${fishSchoolSvg}</div>
        <div class="ocean-jellyfish ocean-jellyfish--1">${jellyfishSvg}</div>
        <div class="ocean-jellyfish ocean-jellyfish--2">${jellyfishSvg}</div>

        <!-- Bọt khí bay lên -->
        <div class="ocean-bubbles-layer">${bubblesHtml}</div>

        <!-- Đáy đại dương: đồi cát đa tầng, đình đá cổ chìm, san hô & rong biển đu đưa -->
        <svg class="ocean-seabed-svg" viewBox="0 0 1200 140" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
          <!-- Tầng đồi ngầm xa -->
          <path d="M0 98 Q 180 62, 390 88 T 810 82 T 1200 94 V140 H0 Z" fill="#052640" opacity="0.82"/>

          <!-- Bóng cổng đá cổ phong chìm dưới đáy biển xa -->
          <g opacity="0.28" fill="#0D466C">
            <rect x="915" y="42" width="6" height="48" rx="2"/>
            <rect x="949" y="42" width="6" height="48" rx="2"/>
            <path d="M904 44 Q 935 32, 966 44 L962 49 Q 935 40, 908 49 Z"/>
            <path d="M910 55 H960 V59 H910 Z"/>
          </g>

          <!-- Cụm san hô tầng trung -->
          <path d="M168 106 C164 88 152 80 156 72 C160 66 168 76 171 86 C173 72 178 62 184 64 C190 66 184 82 181 92 C188 80 198 74 202 80 C205 86 193 96 186 106 Z" fill="#C85A70" opacity="0.46"/>
          <path d="M742 108 C738 92 728 84 732 76 C736 70 744 79 747 89 C750 74 756 66 762 69 C767 72 761 86 758 96 C766 86 774 82 777 87 C780 92 768 100 761 108 Z" fill="#D9824C" opacity="0.42"/>
          <path d="M1045 112 C1041 96 1033 88 1037 81 C1041 75 1048 84 1050 92 C1054 79 1060 72 1065 75 C1070 78 1063 91 1060 100 Z" fill="#9B62B8" opacity="0.38"/>

          <!-- Tầng đồi cát giữa -->
          <path d="M0 110 Q 220 84, 470 104 T 940 98 T 1200 108 V140 H0 Z" fill="#041E34"/>

          <!-- Rừng rong biển đung đưa theo dòng nước -->
          <g class="ocean-kelp" fill="#177E75" opacity="0.68">
            <path d="M62 136 C54 110 72 92 60 66 C53 50 65 38 62 28 C72 40 64 54 71 70 C81 94 65 112 72 136 Z"/>
            <path d="M78 136 C72 116 86 100 77 80 C72 68 80 56 78 48 C86 58 80 70 86 84 C93 102 81 118 86 136 Z"/>
          </g>
          <g class="ocean-kelp ocean-kelp--slow" fill="#1E9488" opacity="0.58">
            <path d="M276 138 C268 114 284 96 274 74 C268 60 278 48 275 38 C284 50 277 62 283 76 C292 98 278 116 284 138 Z"/>
          </g>
          <g class="ocean-kelp ocean-kelp--fast" fill="#15736B" opacity="0.64">
            <path d="M518 138 C510 112 528 94 516 70 C510 56 520 42 517 32 C527 44 519 58 526 74 C535 96 520 114 527 138 Z"/>
            <path d="M534 138 C528 118 541 104 533 86 C529 76 536 66 534 58 C542 66 537 78 542 90 C548 106 538 120 542 138 Z"/>
          </g>
          <g class="ocean-kelp ocean-kelp--slow" fill="#1B8A7F" opacity="0.62">
            <path d="M852 138 C844 112 862 94 850 68 C843 52 854 40 851 30 C861 42 853 56 860 72 C870 96 854 114 861 138 Z"/>
          </g>
          <g class="ocean-kelp ocean-kelp--fast" fill="#177E75" opacity="0.66">
            <path d="M1116 138 C1108 112 1125 94 1114 68 C1108 54 1118 40 1115 30 C1125 42 1117 56 1124 72 C1133 94 1118 114 1125 138 Z"/>
            <path d="M1132 138 C1127 118 1139 102 1131 84 C1127 72 1134 62 1132 54 C1140 64 1135 76 1140 88 C1146 104 1136 120 1140 138 Z"/>
          </g>

          <!-- Thềm cát tiền cảnh & Sao biển -->
          <path d="M0 122 Q 260 104, 560 120 T 1200 116 V140 H0 Z" fill="#031525"/>
          <polygon points="370,123 373,128 379,129 374,132 376,137 370,134 364,137 366,132 361,129 367,128" fill="#E2845C" opacity="0.55"/>
          <polygon points="975,121 977,125 982,126 978,129 979,133 975,130 971,133 972,129 968,126 973,125" fill="#E8B05C" opacity="0.48"/>
        </svg>
      </div>
    `;
  }

  function isMobileOrCompactViewport() {
    return (window.innerWidth || 1024) <= 860;
  }

  function renderGamePage(container, query) {
    stopActiveGame();

    const course = HSKHub.utils.getActiveCourse();
    const posGroups = (HSKHub.vocabulary && HSKHub.vocabulary.POS_GROUPS) || [
      { value: "ALL", label: "Tất cả từ loại" }
    ];
    const savedLesson = HSKHub.storage.getSummaryStats().lastActiveLesson;
    const initialLesson = (query && query.lesson) || savedLesson || "ALL";
    const isTouchViewport = isMobileOrCompactViewport() || "ontouchstart" in window;

    const bestInit = loadBestStats();

    const state = {
      lesson: initialLesson,
      pos: (query && query.pos) || "ALL",
      clueMode: "hanzi_vi", // 'hanzi_vi' | 'hanzi_only' | 'vi_only'
      speedLevel: "normal", // 'relax' | 'normal' | 'fast'
      showTouchKeyboard: isTouchViewport,
      isFullscreen: false,
      status: "ready",      // 'ready' | 'playing' | 'paused' | 'gameover'
      lives: 3,
      score: 0,
      combo: 0,
      wordsCleared: 0,
      charsTypedCorrect: 0,
      elapsedPlayMs: 0,
      lastFrameTs: 0,
      spawnCooldownMs: 0,
      wave: 1,
      sharks: [],           // [{ uid, word, cleanVi, key, typedLen, xPct, lane, speedPctPerSec, repelled }]
      lockedSharkUid: null,
      missedWords: [],
      highScore: bestInit.highScore,
      bestWpm: bestInit.bestWpm,
      studiedSetInSession: new Set()
    };

    let uidCounter = 1;

    function getCandidatePool() {
      return (HSKHub.state.vocabulary || []).filter((w) => {
        if (!HSKHub.utils.matchesLessonScope(w, state.lesson)) {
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
        <div class="module-banner game-page-header">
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
            <button type="button" class="btn btn-bronze btn-sm" id="gm-banner-fs-btn">
              Toàn màn hình
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="gm-toggle-kb-btn">
              ${state.showTouchKeyboard ? "Ẩn bàn phím ảo" : "Hiện bàn phím ảo"}
            </button>
          </div>
        </div>

        <!-- THANH CẤU HÌNH BÀI HỌC, TỪ LOẠI, GỢI Ý & TỐC ĐỘ -->
        <div class="book-card game-config-card" style="padding: var(--space-3) var(--space-4);">
          <div class="filter-bar">
            <select id="gm-lesson-select" class="select-control" aria-label="Chọn bài học">
              ${HSKHub.utils.renderLessonSelectOptionsHtml(state.lesson)}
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

        <!-- KHUNG BAO TRÒ CHƠI (TỰ BUNG TOÀN MÀN HÌNH 100dvh KHI BẮT ĐẦU CHƠI TRÊN ĐIỆN THOẠI) -->
        <div class="game-stage-shell" id="gm-stage-shell">
          <!-- SÂN KHẤU ĐẠI DƯƠNG -->
          <div class="shark-ocean-arena" id="gm-ocean-arena" tabindex="0" aria-label="Khung trò chơi gõ từ đẩy lùi cá mập">
            ${renderOceanBackdropHtml()}

            <!-- HUD TRÊN CÙNG (MẠNG TIM, WPM, ĐIỂM, ĐỢT, TẠM DỪNG, TOÀN MÀN HÌNH) -->
            <div class="ocean-hud">
              <div class="ocean-hud-left">
                <span class="ocean-pill" id="gm-hud-wave">Đợt 1</span>
                <span class="ocean-pill" id="gm-hud-combo">Combo x0</span>
              </div>

              <div class="ocean-hud-right">
                <div class="ocean-hearts" id="gm-hud-hearts" aria-label="Số mạng còn lại"></div>
                <span class="ocean-pill topbar-hide-mobile"><strong id="gm-hud-wpm">0</strong> WPM</span>
                <span class="ocean-pill">Điểm: <strong id="gm-hud-score">0</strong></span>
                <span class="ocean-pill topbar-hide-mobile">Kỷ lục: <strong id="gm-hud-best">${state.highScore}</strong></span>
                <button type="button" class="ocean-ctrl-btn" id="gm-pause-btn" style="display:none;">Tạm dừng</button>
                <button type="button" class="ocean-ctrl-btn" id="gm-fullscreen-btn" title="Bật / Tắt chế độ toàn màn hình">
                  Toàn màn hình
                </button>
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
              <span>Gõ chữ cái Pinyin không dấu để đẩy lùi cá mập · Chạm vào cá mập hoặc nhấn ⌫ để đổi mục tiêu</span>
            </div>
          </div>

          <!-- BÀN PHÍM CẢM ỨNG QWERTY TÍCH HỢP CHO ĐIỆN THOẠI -->
          <div class="shark-touch-keyboard" id="gm-touch-kb" style="display:${state.showTouchKeyboard ? "flex" : "none"};" aria-label="Bàn phím cảm ứng gõ Pinyin">
            <div class="shark-kb-target-bar" id="gm-kb-target-bar">
              <span>Chạm chữ cái đầu Pinyin hoặc chạm vào cá mập để khóa mục tiêu</span>
            </div>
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
                      ? `<button type="button" class="shark-kb-key shark-kb-key--wide" data-gm-key="BACKSPACE" aria-label="Bỏ khóa đổi mục tiêu">⌫</button>`
                      : `<button type="button" class="shark-kb-key" data-gm-key="${k}">${k}</button>`
                  )
                  .join("")}
              </div>`
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    const lessonSelect = container.querySelector("#gm-lesson-select");
    const posSelect = container.querySelector("#gm-pos-select");
    const clueSelect = container.querySelector("#gm-clue-select");
    const speedSelect = container.querySelector("#gm-speed-select");
    const bannerFsBtn = container.querySelector("#gm-banner-fs-btn");
    const toggleKbBtn = container.querySelector("#gm-toggle-kb-btn");
    const stageShellEl = container.querySelector("#gm-stage-shell");
    const touchKbEl = container.querySelector("#gm-touch-kb");
    const kbTargetBarEl = container.querySelector("#gm-kb-target-bar");
    const arenaEl = container.querySelector("#gm-ocean-arena");
    const sharksLayer = container.querySelector("#gm-sharks-layer");
    const overlayEl = container.querySelector("#gm-overlay");
    const pauseBtn = container.querySelector("#gm-pause-btn");
    const fullscreenBtn = container.querySelector("#gm-fullscreen-btn");

    const hudWave = container.querySelector("#gm-hud-wave");
    const hudCombo = container.querySelector("#gm-hud-combo");
    const hudHearts = container.querySelector("#gm-hud-hearts");
    const hudWpm = container.querySelector("#gm-hud-wpm");
    const hudScore = container.querySelector("#gm-hud-score");
    const hudBest = container.querySelector("#gm-hud-best");

    function setFullscreenMode(enable) {
      state.isFullscreen = Boolean(enable);
      document.body.classList.toggle("is-game-fullscreen", state.isFullscreen);
      stageShellEl.classList.toggle("is-fullscreen", state.isFullscreen);

      if (state.isFullscreen && (isMobileOrCompactViewport() || "ontouchstart" in window)) {
        state.showTouchKeyboard = true;
        touchKbEl.style.display = "flex";
        toggleKbBtn.textContent = "Ẩn bàn phím ảo";
      }

      if (!state.isFullscreen) {
        exitNativeFullscreenSafe();
      }

      fullscreenBtn.textContent = state.isFullscreen ? "Thu nhỏ" : "Toàn màn hình";
      fullscreenBtn.classList.toggle("ocean-ctrl-btn--exit", state.isFullscreen);
      updateTargetBarDom();
    }

    function updateTargetBarDom() {
      if (!kbTargetBarEl) return;
      if (state.status !== "playing") {
        kbTargetBarEl.innerHTML = `<span>Bấm <strong>Bắt đầu chơi</strong> rồi gõ Pinyin không dấu trên bàn phím bên dưới</span>`;
        return;
      }

      const locked = state.sharks.find((s) => !s.repelled && s.uid === state.lockedSharkUid);
      if (!locked) {
        kbTargetBarEl.innerHTML = `<span>Gõ chữ cái đầu hoặc <strong>chạm vào cá mập</strong> để khóa mục tiêu</span>`;
        return;
      }

      const clueLabel =
        state.clueMode === "vi_only"
          ? escapeHtml(locked.cleanVi)
          : state.clueMode === "hanzi_only"
          ? `<strong style="font-family:var(--font-serif-zh); font-size:1.05rem; color:#FFE5A3;">${escapeHtml(locked.word.hanzi)}</strong>`
          : `<strong style="font-family:var(--font-serif-zh); font-size:1.05rem; color:#FFE5A3;">${escapeHtml(locked.word.hanzi)}</strong> · <span>${escapeHtml(locked.cleanVi)}</span>`;

      const slotsText = locked.key
        .split("")
        .map((ch, idx) => (idx < locked.typedLen ? ch.toUpperCase() : "_"))
        .join(" ");

      kbTargetBarEl.innerHTML = `
        <div style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
          ${clueLabel}
        </div>
        <div style="font-weight:700; letter-spacing:0.06em; color:#FFB969; flex-shrink:0;">
          ${escapeHtml(slotsText)}
        </div>
      `;
    }

    function updateHudDom() {
      hudWave.textContent = `Đợt ${state.wave}`;
      hudCombo.textContent = `Combo x${state.combo}`;
      if (hudWpm) hudWpm.textContent = String(computeCurrentWpm());
      hudScore.textContent = String(state.score);
      if (hudBest) hudBest.textContent = String(state.highScore);

      let heartsHtml = "";
      for (let i = 0; i < 3; i++) {
        const alive = i < state.lives;
        heartsHtml += `
          <svg width="17" height="17" viewBox="0 0 24 24" fill="${alive ? "#FF6B81" : "rgba(255,255,255,0.2)"}" stroke="${alive ? "#FF6B81" : "rgba(255,255,255,0.35)"}" stroke-width="1.8" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        `;
      }
      hudHearts.innerHTML = heartsHtml;
      pauseBtn.style.display = state.status === "playing" || state.status === "paused" ? "inline-flex" : "none";
      pauseBtn.textContent = state.status === "paused" ? "Tiếp tục" : "Tạm dừng";
      updateTargetBarDom();
    }

    function renderOverlay() {
      const poolCount = getCandidatePool().length;

      if (state.status === "playing") {
        overlayEl.style.display = "none";
        return;
      }

      overlayEl.style.display = "flex";

      if (state.status === "ready") {
        const mobileNotice = isMobileOrCompactViewport()
          ? `<div style="font-size:0.78rem; color:#9EE6FF;">Khi bắt đầu, trò chơi tự động bung toàn màn hình để nhìn rõ & bấm phím dễ dàng.</div>`
          : "";
        overlayEl.innerHTML = `
          <div class="ocean-modal-card">
            <span class="seal-tag">词汇海洋</span>
            <h3 style="font-size:1.32rem; color:#FFFDF9;">Sẵn sàng săn từ đẩy lùi cá mập!</h3>
            <p style="font-size:0.88rem; color:rgba(255,253,249,0.86);">
              Bộ từ đang chọn có <strong>${poolCount} từ vựng</strong>. Hãy tự nhớ và gõ các chữ cái Pinyin không dấu để đẩy lùi cá mập trước khi chúng chạm tới Mèo Thợ Lặn!
            </p>
            ${mobileNotice}
            ${
              poolCount === 0
                ? `<p style="color:#FFB4A2; font-weight:600;">Bộ lọc hiện tại không có từ vựng nào. Hãy chọn Bài học hoặc Từ loại khác!</p>`
                : `<div style="display:flex; gap:0.6rem; flex-wrap:wrap; justify-content:center;">
                     <button type="button" class="btn btn-primary" id="gm-start-btn" style="min-width:185px;">Bắt đầu chơi</button>
                     ${
                       state.isFullscreen
                         ? `<button type="button" class="btn btn-secondary" id="gm-exit-fs-ready">Đổi bài học</button>`
                         : ""
                     }
                   </div>`
            }
          </div>
        `;
        const startBtn = overlayEl.querySelector("#gm-start-btn");
        if (startBtn) startBtn.addEventListener("click", startNewGame);
        const exitReadyBtn = overlayEl.querySelector("#gm-exit-fs-ready");
        if (exitReadyBtn) {
          exitReadyBtn.addEventListener("click", () => {
            setFullscreenMode(false);
            renderOverlay();
          });
        }
        return;
      }

      if (state.status === "paused") {
        overlayEl.innerHTML = `
          <div class="ocean-modal-card">
            <h3 style="font-size:1.3rem; color:#FFFDF9;">Đang tạm dừng</h3>
            <div style="display:flex; gap:0.6rem; flex-wrap:wrap; justify-content:center;">
              <button type="button" class="btn btn-primary" id="gm-resume-btn">Tiếp tục chơi</button>
              <button type="button" class="btn btn-bronze" id="gm-restart-btn">Chơi ván mới</button>
              ${
                state.isFullscreen
                  ? `<button type="button" class="btn btn-secondary" id="gm-exit-fs-pause">Thu nhỏ · Đổi bài</button>`
                  : ""
              }
            </div>
          </div>
        `;
        overlayEl.querySelector("#gm-resume-btn").addEventListener("click", resumeGame);
        overlayEl.querySelector("#gm-restart-btn").addEventListener("click", startNewGame);
        const exitPauseBtn = overlayEl.querySelector("#gm-exit-fs-pause");
        if (exitPauseBtn) {
          exitPauseBtn.addEventListener("click", () => {
            setFullscreenMode(false);
            renderOverlay();
          });
        }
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
            <h3 style="font-size:1.38rem; color:#FFFDF9;">Đã đẩy lùi ${state.wordsCleared} cá mập!</h3>
            <div style="display:flex; gap:0.9rem; justify-content:center; flex-wrap:wrap; font-size:0.92rem; color:#FFFDF9;">
              <span>Điểm: <strong>${state.score}</strong></span>
              <span>Tốc độ: <strong>${finalWpm} WPM</strong></span>
              <span>Kỷ lục: <strong>${state.highScore}</strong></span>
            </div>

            ${
              state.missedWords.length > 0
                ? `<div style="width:100%; text-align:left; background:rgba(0,0,0,0.32); padding:0.6rem 0.8rem; border-radius:var(--radius-md); max-height:120px; overflow-y:auto;">
                    <div style="font-size:0.75rem; color:rgba(255,253,249,0.75); margin-bottom:4px;">Các từ để lọt · bấm để nghe:</div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      ${state.missedWords
                        .map(
                          (w) =>
                            `<button type="button" class="ocean-pill" data-gm-review-speak="${escapeHtml(w.hanzi)}" style="cursor:pointer; border:1px solid rgba(255,255,255,0.3);">
                              ${escapeHtml(w.hanzi)} · ${escapeHtml(cleanMeaningForClue(w.meaningVi))}
                             </button>`
                        )
                        .join("")}
                    </div>
                   </div>`
                : ""
            }

            <div style="display:flex; gap:0.6rem; flex-wrap:wrap; justify-content:center;">
              <button type="button" class="btn btn-primary" id="gm-again-btn">Chơi lại ngay</button>
              ${
                state.isFullscreen
                  ? `<button type="button" class="btn btn-bronze" id="gm-exit-fs-over">Thu nhỏ · Đổi bài</button>`
                  : ""
              }
              <a href="#/vocabulary${state.lesson !== "ALL" ? `?lesson=${encodeURIComponent(state.lesson)}` : ""}" class="btn btn-secondary">Ôn từ vựng</a>
            </div>
          </div>
        `;

        overlayEl.querySelectorAll("[data-gm-review-speak]").forEach((b) => {
          b.addEventListener("click", () => HSKHub.speak(b.getAttribute("data-gm-review-speak")));
        });
        overlayEl.querySelector("#gm-again-btn").addEventListener("click", startNewGame);
        const exitOverBtn = overlayEl.querySelector("#gm-exit-fs-over");
        if (exitOverBtn) {
          exitOverBtn.addEventListener("click", () => {
            setFullscreenMode(false);
            renderOverlay();
          });
        }
      }
    }

    /** Tuyệt đối không hiện sẵn Pinyin trên cá mập: chỉ hiện ô trống "_" và thắp sáng chữ cái đã gõ đúng */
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

    function buildSharkClueHtml(word, cleanVi) {
      if (state.clueMode === "hanzi_only") {
        return `<span class="shark-clue-hz">${escapeHtml(word.hanzi)}</span>`;
      }
      if (state.clueMode === "vi_only") {
        return `<span class="shark-clue-vi">${escapeHtml(cleanVi)}</span>`;
      }
      return `<span class="shark-clue-hz">${escapeHtml(word.hanzi)}</span><span class="shark-clue-vi">${escapeHtml(cleanVi)}</span>`;
    }

    function spawnOneShark() {
      const pool = getCandidatePool();
      if (pool.length === 0) return;

      const activeSharks = state.sharks.filter((s) => !s.repelled);
      if (activeSharks.length >= 3) return;

      // Chia 3 làn bơi rộng rãi không chồng lấn nhau trên cả màn hình dọc lẫn ngang
      const lanes = [0, 1, 2].filter((ln) => {
        const sameLane = activeSharks.filter((s) => s.lane === ln);
        return sameLane.every((s) => s.xPct < 54);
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
      const cleanVi = cleanMeaningForClue(word.meaningVi);

      const baseSpeedMap = { relax: 5.0, normal: 7.2, fast: 10.2 };
      const baseSpeed = baseSpeedMap[state.speedLevel] || 7.2;
      const waveBoost = Math.min(5.2, (state.wave - 1) * 0.62);
      const lenFactor = Math.max(0.72, 1.08 - key.length * 0.03);

      const isMobile = isMobileOrCompactViewport();
      const shark = {
        uid: uidCounter++,
        word,
        cleanVi,
        key,
        typedLen: 0,
        xPct: isMobile ? 82 : 86,
        lane,
        speedPctPerSec: (baseSpeed + waveBoost) * lenFactor,
        repelled: false
      };

      const laneTopPct = isMobile ? [4, 36, 68][lane] : [8, 38, 68][lane];
      const isLongKey = key.length >= 7;
      const el = document.createElement("div");
      el.className = `shark-entity${isLongKey ? " shark-entity--long" : ""}`;
      el.dataset.uid = String(shark.uid);
      el.style.top = `${laneTopPct}%`;
      el.style.left = `${shark.xPct}%`;
      el.innerHTML = `
        <div class="shark-clue-tag">${buildSharkClueHtml(word, cleanVi)}</div>
        ${renderSharkSvg()}
        <div class="shark-word-bar" data-shark-letters>${buildSharkLettersHtml(shark)}</div>
      `;

      // Cho phép người chơi trên điện thoại chạm trực tiếp vào cá mập để chọn khóa mục tiêu đó
      el.addEventListener("pointerdown", (ev) => {
        if (state.status !== "playing" || shark.repelled) return;
        ev.stopPropagation();
        if (state.lockedSharkUid !== shark.uid) {
          const prevLocked = state.sharks.find((s) => s.uid === state.lockedSharkUid);
          state.lockedSharkUid = shark.uid;
          if (prevLocked) {
            prevLocked.typedLen = 0;
            updateSharkDom(prevLocked);
          }
          updateSharkDom(shark);
          updateTargetBarDom();
        }
      });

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
        }, 430);
      }

      state.sharks = state.sharks.filter((s) => s.uid !== shark.uid);
      updateHudDom();

      if (state.sharks.filter((s) => !s.repelled).length === 0) {
        state.spawnCooldownMs = 200;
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
          updateTargetBarDom();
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
        if (expected === "v" && typed === "u") return true;
        return false;
      }

      if (!target) {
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
        const intervalBase = state.speedLevel === "fast" ? 1750 : state.speedLevel === "relax" ? 2750 : 2200;
        state.spawnCooldownMs = Math.max(1080, intervalBase - (state.wave - 1) * 95);
      }

      const dtSec = dtMs / 1000;
      const breached = [];

      const breachLimitPct = isMobileOrCompactViewport() ? 16 : 11;
      state.sharks.forEach((s) => {
        if (s.repelled) return;
        s.xPct -= s.speedPctPerSec * dtSec;
        if (s.el) {
          s.el.style.left = `${s.xPct}%`;
        }
        if (s.xPct <= breachLimitPct) {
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

      // Trên điện thoại & màn hình nhỏ: tự động bung Toàn màn hình ngay khi bắt đầu chơi!
      if (isMobileOrCompactViewport() && !state.isFullscreen) {
        setFullscreenMode(true);
      }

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
      arenaEl.focus({ preventScroll: true });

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
        if (state.status === "playing" && state.lockedSharkUid !== null) {
          handleTypedChar("ESCAPE");
        } else if (state.isFullscreen) {
          if (state.status === "playing") pauseGame();
          setFullscreenMode(false);
          renderOverlay();
        }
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
        btn.classList.add("is-pressed");
        setTimeout(() => btn.classList.remove("is-pressed"), 110);
        handleTypedChar(btn.getAttribute("data-gm-key"));
      });
    });

    toggleKbBtn.addEventListener("click", () => {
      state.showTouchKeyboard = !state.showTouchKeyboard;
      touchKbEl.style.display = state.showTouchKeyboard ? "flex" : "none";
      toggleKbBtn.textContent = state.showTouchKeyboard ? "Ẩn bàn phím ảo" : "Hiện bàn phím ảo";
    });

    fullscreenBtn.addEventListener("click", () => {
      setFullscreenMode(!state.isFullscreen);
      renderOverlay();
    });

    if (bannerFsBtn) {
      bannerFsBtn.addEventListener("click", () => {
        setFullscreenMode(true);
        renderOverlay();
      });
    }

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
      state.lockedSharkUid = null;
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
    stopActiveGame,
    cleanMeaningForClue
  };
})(window);
