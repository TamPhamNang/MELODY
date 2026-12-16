/* ==========================================================================
   AUDIO.JS – Bộ phát âm tiếng Trung đa tầng chuẩn GitHub Pages
   - Tầng 1 (Chính): Phát file .mp3 tĩnh cục bộ từ ./assets/audio/*.mp3
     (Hoạt động 100% trên mọi trình duyệt, Webview, điện thoại & máy Windows
      chưa cài gói ngôn ngữ tiếng Trung, hỗ trợ chỉnh tốc độ 1.0x / 0.7x).
   - Tầng 2 (Dự phòng câu tự đặt): Ghép đọc nối tiếp các cụm từ / chữ Hán
     từ kho .mp3 cục bộ để luôn có tiếng kể cả khi offline hoặc thiếu voice OS.
   - Tầng 3 (Dự phòng cuối): Web Speech API khi thiết bị có cài sẵn giọng zh-*.
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});

  let manifestClips = {};
  const blobUrlCache = new Map();
  let currentAudio = null;
  let activeButtonEl = null;
  let sequenceAborted = false;

  /** Chuẩn hóa chuỗi tiếng Trung đồng nhất 100% với script tạo file MP3 */
  function cleanForChineseSpeech(raw) {
    let s = String(raw == null ? "" : raw).trim();
    s = s.replace(/^Cấp\s*\d+\s*\([^)]*\)\s*:\s*/, "");
    s = s.replace(/^\[[^\]]+\]\s*/, "");
    s = s.replace(/[（(]\s*=[^）)]*[）)]/g, "");
    s = s.replace(/\s*(?:→|—|~|／|\/)\s*/g, "，");
    s = s.replace(/\s+/g, " ").replace(/^[ ，,]+|[ ，,]+$/g, "");
    return s;
  }

  /** Nạp bảng ánh xạ văn bản -> file .mp3 từ ./data/audio-manifest.json */
  async function loadManifest() {
    try {
      const res = await fetch("./data/audio-manifest.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const doc = await res.json();
      manifestClips = doc.clips || {};
      return manifestClips;
    } catch (err) {
      console.warn("[Audio] Chưa tải được audio-manifest.json:", err);
      manifestClips = {};
      return manifestClips;
    }
  }

  function clearActiveButton() {
    if (activeButtonEl) {
      activeButtonEl.classList.remove("is-speaking");
      activeButtonEl = null;
    }
  }

  function setActiveButton(btnEl) {
    clearActiveButton();
    if (btnEl && btnEl.classList) {
      activeButtonEl = btnEl;
      activeButtonEl.classList.add("is-speaking");
    }
  }

  /** Dừng mọi âm thanh đang phát */
  function stop() {
    sequenceAborted = true;
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (_) {}
      currentAudio = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    clearActiveButton();
  }

  /** Tải file MP3 thành Blob URL trong bộ nhớ đệm để phát tức thì 0ms và tránh lỗi Range trên http.server */
  async function resolveBlobUrl(relPath) {
    const cleanRel = relPath.replace(/^\.?\//, "");
    if (blobUrlCache.has(cleanRel)) {
      return blobUrlCache.get(cleanRel);
    }
    const res = await fetch("./" + cleanRel);
    if (!res.ok) throw new Error(`HTTP ${res.status} khi tải ${cleanRel}`);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    blobUrlCache.set(cleanRel, objUrl);
    return objUrl;
  }

  /** Phát một file MP3 đơn lẻ và trả về Promise hoàn thành */
  async function playSingleMp3(relPath, playbackRate) {
    const srcUrl = await resolveBlobUrl(relPath);
    return new Promise((resolve, reject) => {
      const audio = new Audio(srcUrl);
      currentAudio = audio;
      audio.volume = 1.0;
      audio.muted = false;

      // Giữ nguyên cao độ tự nhiên khi giảm tốc độ xuống 0.7x
      if ("preservesPitch" in audio) audio.preservesPitch = true;
      if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = true;
      audio.playbackRate = playbackRate || 1.0;

      audio.addEventListener("ended", () => {
        if (currentAudio === audio) currentAudio = null;
        resolve(true);
      });
      audio.addEventListener("error", (e) => {
        if (currentAudio === audio) currentAudio = null;
        reject(e);
      });

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err) => {
          if (currentAudio === audio) currentAudio = null;
          reject(err);
        });
      }
    });
  }

  /** Tách câu người dùng tự nhập thành các từ/chữ dài nhất có sẵn trong kho MP3 */
  function segmentIntoKnownClips(cleanText) {
    const segments = [];
    let i = 0;
    const maxLen = Math.min(8, cleanText.length);

    while (i < cleanText.length) {
      const ch = cleanText[i];
      // Bỏ qua dấu câu / khoảng trắng
      if (!/[\u4e00-\u9fffA-Za-z0-9]/.test(ch)) {
        i++;
        continue;
      }
      let matched = null;
      const limit = Math.min(maxLen, cleanText.length - i);
      for (let len = limit; len >= 1; len--) {
        const sub = cleanText.slice(i, i + len);
        if (manifestClips[sub]) {
          matched = sub;
          break;
        }
      }
      if (matched) {
        segments.push(manifestClips[matched]);
        i += matched.length;
      } else {
        i++;
      }
    }
    return segments;
  }

  /** Hàm phát âm chính dùng chung trên toàn bộ ứng dụng */
  async function speak(rawText, triggerEl) {
    const clean = cleanForChineseSpeech(rawText);
    if (!clean) return false;

    stop();
    sequenceAborted = false;

    // Tự tìm nút vừa được bấm nếu người gọi không truyền trực tiếp triggerEl
    const targetBtn =
      triggerEl ||
      (document.activeElement &&
      document.activeElement.tagName === "BUTTON" &&
      (document.activeElement.hasAttribute("data-speak") ||
        document.activeElement.hasAttribute("data-speak-word") ||
        document.activeElement.id.includes("speak") ||
        document.activeElement.id.includes("listen"))
        ? document.activeElement
        : null);

    setActiveButton(targetBtn);

    const settings = HSKHub.storage ? HSKHub.storage.getSettings() : {};
    const rate = settings.ttsRate && settings.ttsRate < 0.8 ? 0.7 : 1.0;

    // TẦNG 1: Khớp trực tiếp 100% với file MP3 của từ hoặc cả câu
    const directClip = manifestClips[clean];
    if (directClip) {
      try {
        await playSingleMp3(directClip, rate);
        clearActiveButton();
        return true;
      } catch (err) {
        console.warn("[Audio] Không phát được MP3 trực tiếp:", directClip, err);
      }
    }

    // TẦNG 2: Câu tự đặt mới → ghép mượt các từ / chữ Hán có sẵn trong kho MP3 tĩnh
    const stitchedClips = segmentIntoKnownClips(clean);
    if (stitchedClips.length > 0) {
      try {
        for (const clipPath of stitchedClips) {
          if (sequenceAborted) break;
          await playSingleMp3(clipPath, rate);
        }
        clearActiveButton();
        return true;
      } catch (err) {
        console.warn("[Audio] Lỗi khi phát chuỗi ghép MP3:", err);
      }
    }

    // TẦNG 3: Dự phòng Web Speech API chỉ khi thiết bị thực sự có cài giọng tiếng Trung (zh-*)
    if ("speechSynthesis" in window) {
      const voices = window.speechSynthesis.getVoices() || [];
      const zhVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("zh"));
      if (zhVoice) {
        return new Promise((resolve) => {
          const utter = new SpeechSynthesisUtterance(clean);
          utter.voice = zhVoice;
          utter.lang = zhVoice.lang;
          utter.rate = rate;
          utter.onend = () => {
            clearActiveButton();
            resolve(true);
          };
          utter.onerror = () => {
            clearActiveButton();
            resolve(false);
          };
          window.speechSynthesis.speak(utter);
        });
      }
    }

    clearActiveButton();
    if (HSKHub.utils && HSKHub.utils.showToast) {
      HSKHub.utils.showToast("Chưa có dữ liệu âm thanh cho ký tự này.");
    }
    return false;
  }

  HSKHub.audio = {
    loadManifest,
    speak,
    stop,
    cleanForChineseSpeech,
    getClipCount: () => Object.keys(manifestClips).length
  };
})(window);
