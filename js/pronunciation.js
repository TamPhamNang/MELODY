/* ==========================================================================
   PRONUNCIATION.JS – Hệ thống Luyện nói, Chữa lỗi & Chấm phát âm tiếng Trung (2A)
   - Hoạt động 100% tĩnh trên GitHub Pages (HTTPS / localhost), không tốn phí API:
     1. Web Speech Recognition API (zh-CN): nhận diện câu/từ người học phát âm.
     2. MediaRecorder API: thu âm giọng người học ngay tại trình duyệt để phát
        song song đối chiếu với giọng mẫu MP3 (Shadowing Mẫu → Bạn).
     3. Thuật toán đối sánh Pinyin & Chữ đồng âm: không chấm oan các chữ đồng âm
        (vd: 他/她/它 -> ta), chỉ rõ từng chữ đọc chuẩn (xanh), gần đúng (vàng)
        hay lệch âm (đỏ) kèm mẹo sửa khẩu hình tiếng Việt cụ thể!
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  const PINYIN_VOWELS = "aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜAĀÁǍÀEĒÉĚÈIĪÍǏÌOŌÓǑÒUŪÚǓÙÜǕǗǙǛ";
  const SYLLABLE_RE = new RegExp(
    `(?:zh|ch|sh|Zh|Ch|Sh|[bpmfdtnlgkhjqxrzcsywBPMFDTNLGKHJQXRZCSYW])?[${PINYIN_VOWELS}]+(?:ng(?![${PINYIN_VOWELS}])|n(?![${PINYIN_VOWELS}])|r(?![${PINYIN_VOWELS}]))?`,
    "g"
  );

  let charPinyinIndex = null;
  let activeStream = null;
  let activeRecorder = null;
  let activeRecognition = null;
  let activeLearnerAudio = null;

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  function toPlainSyllable(syl) {
    return String(syl || "")
      .toLowerCase()
      .replace(/[ǖǘǚǜü]/g, "v")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zv]/g, "");
  }

  function extractPinyinSyllables(pinyinStr, keepTones) {
    const raw = String(pinyinStr || "");
    const out = [];
    SYLLABLE_RE.lastIndex = 0;
    let m;
    while ((m = SYLLABLE_RE.exec(raw)) !== null) {
      out.push(keepTones ? m[0] : toPlainSyllable(m[0]));
    }
    return out;
  }

  function extractHanziArray(str) {
    return Array.from(String(str || "")).filter((ch) => /[\u4e00-\u9fff]/.test(ch));
  }

  /** Xây bảng ánh xạ Chữ Hán -> Tập âm tiết Pinyin không dấu từ toàn bộ dữ liệu khóa học */
  function ensureCharPinyinIndex() {
    if (charPinyinIndex) return charPinyinIndex;
    charPinyinIndex = new Map();

    function indexPair(hanziStr, pinyinStr) {
      const chars = extractHanziArray(hanziStr);
      const syls = extractPinyinSyllables(pinyinStr, false);
      if (chars.length === 0 || syls.length === 0) return;
      if (chars.length === syls.length) {
        chars.forEach((ch, i) => {
          if (!charPinyinIndex.has(ch)) charPinyinIndex.set(ch, new Set());
          if (syls[i]) charPinyinIndex.get(ch).add(syls[i]);
        });
      }
    }

    (HSKHub.state.vocabulary || []).forEach((w) => {
      indexPair(w.hanzi, w.pinyin);
      (w.variants || []).forEach((v) => indexPair(v.hanzi, v.pinyin));
      if (w.example) indexPair(w.example.hanzi, w.example.pinyin);
    });
    (HSKHub.state.reading || []).forEach((d) => {
      (d.lines || []).forEach((ln) => indexPair(ln.hanzi, ln.pinyin));
    });
    (HSKHub.state.grammar || []).forEach((g) => {
      (g.examples || []).forEach((ex) => indexPair(ex.hanzi, ex.pinyin));
    });

    // Bổ sung các chữ đồng âm phổ biến STT thường trả về
    const commonHomophones = {
      他: ["ta"], 她: ["ta"], 它: ["ta"],
      的: ["de", "di"], 得: ["de", "dei"], 地: ["de", "di"],
      吗: ["ma"], 妈: ["ma"], 嘛: ["ma"],
      呢: ["ne"], 哪: ["na", "nei"], 那: ["na", "nei"],
      在: ["zai"], 再: ["zai"],
      是: ["shi"], 事: ["shi"], 室: ["shi"], 十: ["shi"],
      零: ["ling"], 一: ["yi"], 二: ["er"], 两: ["liang"],
      不: ["bu"], 没: ["mei"]
    };
    Object.keys(commonHomophones).forEach((ch) => {
      if (!charPinyinIndex.has(ch)) charPinyinIndex.set(ch, new Set());
      commonHomophones[ch].forEach((s) => charPinyinIndex.get(ch).add(s));
    });

    return charPinyinIndex;
  }

  function splitInitialFinal(plainSyl) {
    const s = String(plainSyl || "");
    const initials = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s", "y", "w"];
    for (const ini of initials) {
      if (s.startsWith(ini)) {
        return { initial: ini, final: s.slice(ini.length) };
      }
    }
    return { initial: "", final: s };
  }

  /** Đánh giá độ giống nhau giữa 1 chữ mẫu (kèm Pinyin) và 1 chữ máy nhận diện được */
  function compareCharAcoustic(targetChar, targetPlainSyl, spokenChar) {
    if (targetChar === spokenChar) {
      return { weight: 1.0, status: "exact" };
    }
    const idxMap = ensureCharPinyinIndex();
    const spokenSylSet = idxMap.get(spokenChar) || new Set();
    const targetSylSet = new Set();
    if (targetPlainSyl) targetSylSet.add(targetPlainSyl);
    (idxMap.get(targetChar) || new Set()).forEach((s) => targetSylSet.add(s));

    // Khớp âm đồng âm 100% (ví dụ 她 và 他 đều là 'ta')
    for (const ts of targetSylSet) {
      if (ts && spokenSylSet.has(ts)) {
        return { weight: 0.96, status: "homophone" };
      }
    }

    // Kiểm tra gần giống âm đầu hoặc vận mẫu (ví dụ z/zh, c/ch, s/sh, n/ng)
    for (const ts of targetSylSet) {
      const tParts = splitInitialFinal(ts);
      for (const ss of spokenSylSet) {
        const sParts = splitInitialFinal(ss);
        const sameFinal = tParts.final && tParts.final === sParts.final;
        const retroflexPair =
          (tParts.initial === "zh" && sParts.initial === "z") ||
          (tParts.initial === "z" && sParts.initial === "zh") ||
          (tParts.initial === "ch" && sParts.initial === "c") ||
          (tParts.initial === "c" && sParts.initial === "ch") ||
          (tParts.initial === "sh" && sParts.initial === "s") ||
          (tParts.initial === "s" && sParts.initial === "sh");
        const nasalPair =
          tParts.initial === sParts.initial &&
          tParts.final.replace(/ng$/, "n") === sParts.final.replace(/ng$/, "n");

        if (retroflexPair || nasalPair || (sameFinal && tParts.initial && sParts.initial)) {
          return { weight: 0.58, status: "near" };
        }
      }
    }

    return { weight: 0, status: "missed" };
  }

  /** Sinh lời khuyên sửa khẩu hình tiếng Việt cụ thể dựa trên âm tiết người học đọc lệch */
  function buildCoachingTips(missedItems) {
    const tips = [];
    const seen = new Set();

    missedItems.forEach((it) => {
      const plain = it.plainSyl || "";
      const parts = splitInitialFinal(plain);

      if (["zh", "ch", "sh", "r"].includes(parts.initial) && !seen.has("retro")) {
        seen.add("retro");
        tips.push(`Âm quặt lưỡi (${parts.initial}- trong "${it.char}"): hãy cong nhẹ đầu lưỡi chạm gần vòm cứng phía trên để không bị lẫn với z/c/s.`);
      }
      if (["p", "t", "k", "q", "c", "ch"].includes(parts.initial) && !seen.has("asp")) {
        seen.add("asp");
        tips.push(`Âm bật hơi (${parts.initial}- trong "${it.char}"): cần bật luồng hơi mạnh hơn ra ngoài khi mở khẩu hình.`);
      }
      if ((["j", "q", "x"].includes(parts.initial) || plain.includes("v") || plain.includes("yu")) && !seen.has("palatal")) {
        seen.add("palatal");
        tips.push(`Âm mặt lưỡi / tròn môi ("${it.char}" – ${it.tonedSyl || plain}): đặt đầu lưỡi sau răng cửa dưới và giữ môi chúm tròn đều.`);
      }
      if (parts.final.endsWith("ng") && !seen.has("ng")) {
        seen.add("ng");
        tips.push(`Vần mũi sau (-ng trong "${it.char}"): mở rộng khoang miệng sau và ngân âm mũi sâu hơn vần -n.`);
      }
    });

    if (tips.length === 0 && missedItems.length > 0) {
      tips.push("Hãy bấm tốc độ 0.7x nghe kỹ độ lên xuống thanh điệu của chữ màu đỏ rồi đọc to, rõ từng âm tiết vừa phải.");
    }
    return tips;
  }

  /** Chấm điểm câu/từ người học vừa đọc bằng Quy hoạch động căn chỉnh chuỗi (Sequence Alignment) */
  function gradePronunciation(targetHanzi, targetPinyin, spokenTranscript) {
    const tChars = extractHanziArray(targetHanzi);
    const tonedSyls = extractPinyinSyllables(targetPinyin, true);
    const plainSyls = extractPinyinSyllables(targetPinyin, false);
    const sChars = extractHanziArray(spokenTranscript);

    if (tChars.length === 0) {
      return { scorePct: 0, badgeLabel: "Chưa có dữ liệu", badgeClass: "badge-bronze", breakdown: [], tips: [] };
    }

    const n = tChars.length;
    const m = sChars.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    const choice = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));

    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        const cmp = compareCharAcoustic(tChars[i], plainSyls[i] || "", sChars[j]);
        const takeMatch = cmp.weight + dp[i + 1][j + 1];
        const skipTarget = dp[i + 1][j];
        const skipSpoken = dp[i][j + 1];

        if (cmp.weight > 0 && takeMatch >= skipTarget && takeMatch >= skipSpoken) {
          dp[i][j] = takeMatch;
          choice[i][j] = { act: "match", cmp, spokenChar: sChars[j] };
        } else if (skipTarget >= skipSpoken) {
          dp[i][j] = skipTarget;
          choice[i][j] = { act: "skipT" };
        } else {
          dp[i][j] = skipSpoken;
          choice[i][j] = { act: "skipS" };
        }
      }
    }

    const breakdown = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      const c = choice[i][j];
      if (!c) break;
      if (c.act === "match") {
        breakdown.push({
          char: tChars[i],
          tonedSyl: tonedSyls[i] || "",
          plainSyl: plainSyls[i] || "",
          status: c.cmp.status,
          weight: c.cmp.weight,
          heardChar: c.spokenChar
        });
        i++;
        j++;
      } else if (c.act === "skipT") {
        breakdown.push({
          char: tChars[i],
          tonedSyl: tonedSyls[i] || "",
          plainSyl: plainSyls[i] || "",
          status: "missed",
          weight: 0,
          heardChar: ""
        });
        i++;
      } else {
        j++;
      }
    }
    while (i < n) {
      breakdown.push({
        char: tChars[i],
        tonedSyl: tonedSyls[i] || "",
        plainSyl: plainSyls[i] || "",
        status: "missed",
        weight: 0,
        heardChar: ""
      });
      i++;
    }

    const rawSum = breakdown.reduce((acc, b) => acc + b.weight, 0);
    // Phạt nhẹ nếu người học nói thừa quá nhiều âm ngoài câu mẫu
    const extraPenalty = m > n + 2 ? Math.min(0.15, (m - n - 2) * 0.04) : 0;
    const scorePct = Math.max(0, Math.min(100, Math.round((rawSum / n - extraPenalty) * 100)));

    let badgeLabel = "Cần luyện thêm";
    let badgeClass = "badge-cinnabar";
    if (scorePct >= 88) {
      badgeLabel = "Phát âm rất chuẩn";
      badgeClass = "badge-jade";
    } else if (scorePct >= 65) {
      badgeLabel = "Khá rõ âm";
      badgeClass = "badge-warning";
    }

    const missed = breakdown.filter((b) => b.status === "missed" || b.status === "near");
    const tips = buildCoachingTips(missed);

    return {
      scorePct,
      badgeLabel,
      badgeClass,
      breakdown,
      tips,
      heardText: sChars.join("")
    };
  }

  function cleanupActiveCapture() {
    if (activeRecognition) {
      try {
        activeRecognition.onresult = null;
        activeRecognition.onend = null;
        activeRecognition.onerror = null;
        activeRecognition.abort();
      } catch (_) {}
      activeRecognition = null;
    }
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try {
        activeRecorder.stop();
      } catch (_) {}
    }
    activeRecorder = null;
    if (activeStream) {
      try {
        activeStream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      activeStream = null;
    }
    if (activeLearnerAudio) {
      try {
        activeLearnerAudio.pause();
      } catch (_) {}
      activeLearnerAudio = null;
    }
  }

  function playRecordedBlob(blobUrl) {
    if (!blobUrl) return Promise.resolve(false);
    if (activeLearnerAudio) {
      try {
        activeLearnerAudio.pause();
      } catch (_) {}
    }
    return new Promise((resolve) => {
      const audio = new Audio(blobUrl);
      activeLearnerAudio = audio;
      audio.onended = () => resolve(true);
      audio.onerror = () => resolve(false);
      const p = audio.play();
      if (p && p.catch) p.catch(() => resolve(false));
    });
  }

  /** Mở hộp thoại Luyện nói, Nghe đối chiếu & Chấm điểm phát âm
   *  @param {Object} item  { hanzi, pinyin, meaningVi, lessonId }
   *  @param {Array}  queue Danh sách câu/từ tùy chọn để bấm Câu trước / Câu tiếp
   */
  function openCoachModal(item, queue) {
    cleanupActiveCapture();
    if (HSKHub.audio && HSKHub.audio.stop) HSKHub.audio.stop();

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    const list = Array.isArray(queue) && queue.length > 0 ? queue : [item];
    let currentIdx = Math.max(
      0,
      list.findIndex((x) => x.hanzi === item.hanzi)
    );

    let overlay = document.getElementById("pronun-coach-modal");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "pronun-coach-modal";
      overlay.className = "modal-overlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-label", "Luyện phát âm tiếng Trung");
      document.body.appendChild(overlay);

      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeCoach();
      });
    }

    let state = {
      isRecording: false,
      liveTranscript: "",
      recordedUrl: null,
      gradeResult: null,
      errorMsg: ""
    };

    function resetStateForItem() {
      cleanupActiveCapture();
      if (state.recordedUrl) {
        try {
          URL.revokeObjectURL(state.recordedUrl);
        } catch (_) {}
      }
      state = {
        isRecording: false,
        liveTranscript: "",
        recordedUrl: null,
        gradeResult: null,
        errorMsg: ""
      };
    }

    function closeCoach() {
      resetStateForItem();
      overlay.classList.remove("is-open");
    }

    async function toggleRecording() {
      const currItem = list[currentIdx];
      if (state.isRecording) {
        // Dừng thu & chấm điểm
        state.isRecording = false;
        if (activeRecognition) {
          try {
            activeRecognition.stop();
          } catch (_) {}
        }
        if (activeRecorder && activeRecorder.state !== "inactive") {
          try {
            activeRecorder.stop();
          } catch (_) {}
        }
        if (activeStream) {
          try {
            activeStream.getTracks().forEach((t) => t.stop());
          } catch (_) {}
          activeStream = null;
        }
        if (SpeechRec && state.liveTranscript) {
          state.gradeResult = gradePronunciation(currItem.hanzi, currItem.pinyin, state.liveTranscript);
        }
        renderModal();
        return;
      }

      // Bắt đầu thu âm mới
      if (HSKHub.audio && HSKHub.audio.stop) HSKHub.audio.stop();
      if (state.recordedUrl) {
        URL.revokeObjectURL(state.recordedUrl);
        state.recordedUrl = null;
      }
      state.liveTranscript = "";
      state.gradeResult = null;
      state.errorMsg = "";

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        state.errorMsg = "Trình duyệt hiện tại không cấp quyền Micro. Hãy mở trang qua HTTPS hoặc localhost trên Chrome / Edge / Safari.";
        renderModal();
        return;
      }

      try {
        activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (_) {
        state.errorMsg = "Chưa mở được Micro. Bạn hãy bấm Cho phép quyền Micro trên thanh địa chỉ trình duyệt nhé.";
        renderModal();
        return;
      }

      state.isRecording = true;

      // 1. Ghi lại giọng thật bằng MediaRecorder để người học nghe lại đối chiếu
      try {
        const chunks = [];
        const rec = new MediaRecorder(activeStream);
        activeRecorder = rec;
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        rec.onstop = () => {
          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
            state.recordedUrl = URL.createObjectURL(blob);
            renderModal();
          }
        };
        rec.start();
      } catch (err) {
        console.warn("[Pronunciation] MediaRecorder fallback:", err);
      }

      // 2. Chạy nhận diện giọng nói tiếng Trung thời gian thực nếu trình duyệt hỗ trợ
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          activeRecognition = rec;
          rec.lang = "zh-CN";
          rec.continuous = false;
          rec.interimResults = true;
          rec.maxAlternatives = 3;

          rec.onresult = (event) => {
            let bestTranscript = "";
            let bestScore = -1;

            for (let r = 0; r < event.results.length; r++) {
              const res = event.results[r];
              for (let a = 0; a < res.length; a++) {
                const cand = res[a].transcript || "";
                const g = gradePronunciation(currItem.hanzi, currItem.pinyin, cand);
                if (g.scorePct > bestScore) {
                  bestScore = g.scorePct;
                  bestTranscript = cand;
                }
              }
            }

            if (bestTranscript) {
              state.liveTranscript = bestTranscript;
              state.gradeResult = gradePronunciation(currItem.hanzi, currItem.pinyin, bestTranscript);
              const liveEl = overlay.querySelector("#pron-live-text");
              if (liveEl) liveEl.textContent = `Đang nghe: ${bestTranscript}`;
            }
          };

          rec.onerror = (ev) => {
            if (ev.error === "no-speech") {
              state.errorMsg = "Chưa nghe rõ giọng đọc. Hãy đưa mic gần hơn và đọc to, rõ chữ nhé.";
            } else if (ev.error === "not-allowed") {
              state.errorMsg = "Quyền Micro đang bị chặn trên trình duyệt.";
            }
          };

          rec.onend = () => {
            if (state.isRecording) {
              state.isRecording = false;
              if (activeRecorder && activeRecorder.state !== "inactive") {
                try {
                  activeRecorder.stop();
                } catch (_) {}
              }
              if (activeStream) {
                try {
                  activeStream.getTracks().forEach((t) => t.stop());
                } catch (_) {}
                activeStream = null;
              }
              if (!state.gradeResult && state.liveTranscript) {
                state.gradeResult = gradePronunciation(currItem.hanzi, currItem.pinyin, state.liveTranscript);
              } else if (!state.liveTranscript && !state.errorMsg) {
                state.errorMsg = "Chưa bắt được âm tiếng Trung. Bạn vẫn có thể bấm 'Nghe giọng bạn' để tự đối chiếu với giọng mẫu!";
              }
              renderModal();
            }
          };

          rec.start();
        } catch (err) {
          console.warn("[Pronunciation] SpeechRecognition error:", err);
        }
      }

      renderModal();
    }

    function renderModal() {
      const curr = list[currentIdx];
      const g = state.gradeResult;

      let breakdownHtml = "";
      if (g && g.breakdown.length > 0) {
        breakdownHtml = `
          <div class="pronun-result-card">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
              <div style="display:flex; align-items:baseline; gap:0.5rem;">
                <span style="font-size:1.85rem; font-weight:800; color:${g.scorePct >= 85 ? "var(--status-success)" : g.scorePct >= 60 ? "var(--status-warning)" : "var(--accent-primary)"};">
                  ${g.scorePct}%
                </span>
                <span class="badge ${g.badgeClass}">${escapeHtml(g.badgeLabel)}</span>
              </div>
              <span style="font-size:0.82rem; color:var(--text-secondary);">
                Máy nhận diện: <strong style="font-family:var(--font-serif-zh);">${escapeHtml(g.heardText || "—")}</strong>
              </span>
            </div>

            <!-- TÔ MÀU TỪNG ÂM TIẾT ĐÚNG / GẦN ĐÚNG / LỆCH -->
            <div class="pronun-chars-row">
              ${g.breakdown
                .map((b) => {
                  const cls =
                    b.status === "exact" || b.status === "homophone"
                      ? "is-char-good"
                      : b.status === "near"
                      ? "is-char-near"
                      : "is-char-miss";
                  return `
                    <div class="pronun-char-box ${cls}">
                      <span class="pronun-char-hz">${escapeHtml(b.char)}</span>
                      <span class="pronun-char-py">${escapeHtml(b.tonedSyl)}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>

            ${
              g.tips && g.tips.length > 0
                ? `<div style="font-size:0.84rem; background:var(--bg-surface); border-left:3px solid var(--accent-primary); padding:0.5rem 0.75rem; border-radius:0 var(--radius-sm) var(--radius-sm) 0; display:flex; flex-direction:column; gap:4px;">
                    <strong>Gợi ý chỉnh phát âm:</strong>
                    ${g.tips.map((t) => `<div>• ${escapeHtml(t)}</div>`).join("")}
                   </div>`
                : `<div style="font-size:0.84rem; color:var(--status-success); font-weight:600;">✓ Các âm tiết đều rõ ràng! Hãy bấm "Đối chiếu Mẫu → Bạn" để kiểm tra thêm độ mượt của thanh điệu.</div>`
            }
          </div>
        `;
      }

      overlay.innerHTML = `
        <div class="detail-dialog" style="max-width: 580px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <span class="seal-tag">发音练习</span>
              <strong style="font-size:1.05rem;">Luyện đọc & Chấm phát âm</strong>
            </div>
            <button type="button" class="btn btn-icon btn-sm" id="pron-close-btn" aria-label="Đóng">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="practice-subcard" style="text-align:center; padding:var(--space-5) var(--space-4);">
            <div style="font-family:var(--font-serif-zh); font-size:2.1rem; font-weight:700; line-height:1.35;">
              ${escapeHtml(curr.hanzi)}
            </div>
            <div style="font-size:1.1rem; font-weight:600; margin-top:4px;">
              ${HSKHub.utils.formatPinyinHtml(curr.pinyin || "")}
            </div>
            ${curr.meaningVi ? `<div style="font-size:0.92rem; color:var(--text-secondary); margin-top:4px;">${escapeHtml(curr.meaningVi)}</div>` : ""}

            <div style="display:flex; justify-content:center; gap:0.5rem; flex-wrap:wrap; margin-top:0.85rem;">
              <button type="button" class="btn btn-secondary btn-sm" id="pron-play-sample">
                Nghe mẫu chuẩn
              </button>
              ${
                state.recordedUrl
                  ? `<button type="button" class="btn btn-secondary btn-sm" id="pron-play-mine">Nghe giọng bạn</button>
                     <button type="button" class="btn btn-bronze btn-sm" id="pron-play-compare">Đối chiếu Mẫu → Bạn</button>`
                  : ""
              }
            </div>
          </div>

          <!-- NÚT MICRO THU ÂM CHÍNH -->
          <div style="display:flex; flex-direction:column; align-items:center; gap:0.5rem;">
            <button type="button" class="btn ${state.isRecording ? "btn-primary is-speaking" : "btn-primary"}" id="pron-mic-btn" style="min-width:210px; min-height:48px; border-radius:999px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                ${
                  state.isRecording
                    ? `<rect x="6" y="6" width="12" height="12" rx="2"></rect>`
                    : `<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                       <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                       <line x1="12" y1="19" x2="12" y2="23"></line>`
                }
              </svg>
              <span>${state.isRecording ? "Đang nghe... Bấm để dừng" : "Bấm Mic để đọc"}</span>
            </button>

            <div id="pron-live-text" style="font-size:0.82rem; color:var(--text-muted); text-align:center;">
              ${
                state.isRecording
                  ? "Hãy đọc to và rõ chữ Hán phía trên..."
                  : !SpeechRec
                  ? "Trình duyệt này hỗ trợ thu âm đối chiếu giọng (mở Chrome / Edge / Safari để chấm điểm từng âm tiết)."
                  : "Nghe mẫu trước rồi bấm Mic đọc theo để hệ thống chấm độ khớp âm."
              }
            </div>
          </div>

          ${
            state.errorMsg
              ? `<div style="font-size:0.84rem; color:var(--accent-primary); background:var(--accent-primary-soft); padding:0.55rem 0.8rem; border-radius:var(--radius-md); text-align:center;">
                  ${escapeHtml(state.errorMsg)}
                 </div>`
              : ""
          }

          ${breakdownHtml}

          ${
            list.length > 1
              ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding-top:0.5rem; border-top:1px solid var(--border-subtle);">
                  <button type="button" class="btn btn-secondary btn-sm" id="pron-prev-btn" ${currentIdx <= 0 ? "disabled" : ""}>← Câu trước</button>
                  <span style="font-size:0.82rem; color:var(--text-muted);">${currentIdx + 1} / ${list.length}</span>
                  <button type="button" class="btn btn-secondary btn-sm" id="pron-next-btn" ${currentIdx >= list.length - 1 ? "disabled" : ""}>Câu tiếp →</button>
                 </div>`
              : ""
          }
        </div>
      `;

      overlay.querySelector("#pron-close-btn").addEventListener("click", closeCoach);
      overlay.querySelector("#pron-play-sample").addEventListener("click", (e) => {
        HSKHub.speak(curr.hanzi, e.currentTarget);
      });
      overlay.querySelector("#pron-mic-btn").addEventListener("click", toggleRecording);

      const mineBtn = overlay.querySelector("#pron-play-mine");
      if (mineBtn) {
        mineBtn.addEventListener("click", () => playRecordedBlob(state.recordedUrl));
      }

      const cmpBtn = overlay.querySelector("#pron-play-compare");
      if (cmpBtn) {
        cmpBtn.addEventListener("click", async () => {
          await HSKHub.speak(curr.hanzi, cmpBtn);
          await new Promise((r) => setTimeout(r, 240));
          await playRecordedBlob(state.recordedUrl);
        });
      }

      const prevBtn = overlay.querySelector("#pron-prev-btn");
      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          if (currentIdx > 0) {
            currentIdx--;
            resetStateForItem();
            renderModal();
          }
        });
      }

      const nextBtn = overlay.querySelector("#pron-next-btn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          if (currentIdx < list.length - 1) {
            currentIdx++;
            resetStateForItem();
            renderModal();
          }
        });
      }
    }

    renderModal();
    overlay.classList.add("is-open");
  }

  HSKHub.pronunciation = {
    openCoachModal,
    gradePronunciation,
    cleanupActiveCapture
  };
})(window);
