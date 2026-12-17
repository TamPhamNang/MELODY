/* ==========================================================================
   STORAGE.JS – Quản lý dữ liệu cá nhân bằng LocalStorage
   Phân tách độc lập với dữ liệu kiến thức JSON để khi cập nhật bài học mới
   không bao giờ làm mất tiến độ học tập của người dùng.
   ========================================================================== */

(function (window) {
  "use strict";

  const SCHEMA_VERSION = "1.0.0";
  const PREFIX = "hsk1_hub_";

  const KEYS = {
    meta: PREFIX + "meta",
    vocabularyProgress: PREFIX + "vocabularyProgress",
    grammarProgress: PREFIX + "grammarProgress",
    readingProgress: PREFIX + "readingProgress",
    exerciseHistory: PREFIX + "exerciseHistory",
    reviewList: PREFIX + "reviewList",
    favorites: PREFIX + "favorites",
    notebook: PREFIX + "notebook",
    settings: PREFIX + "settings"
  };

  /* Giá trị khởi tạo mặc định cho người học mới */
  const DEFAULTS = {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      activeCourseId: "hsk1",
      activeBookId: "B01",
      activeLessonsByCourse: {
        hsk1: "L02"
      },
      activeLessonsByBook: {
        B01: "L02"
      },
      lastActiveLesson: "L02",
      lastRoute: "/dashboard",
      streak: {
        current: 0,
        longest: 0,
        lastStudyDate: null
      },
      dailyLog: {} // Map theo ngày "YYYY-MM-DD": { wordsStudied: 0, exercisesDone: 0 }
    },
    vocabularyProgress: {}, // vocabId -> { status: 'new'|'learning'|'mastered'|'review', correctStreak: 0, wrongCount: 0, nextReviewAt: null, updatedAt: null }
    grammarProgress: {},    // grammarId -> { completed: boolean, updatedAt: number }
    readingProgress: {},    // readingId -> { completed: boolean, quizScore: number|null, updatedAt: number }
    exerciseHistory: [],    // [{ id, exerciseId, lessonId, score, total, timestamp }]
    reviewList: [],         // [{ type: 'vocab'|'grammar'|'exercise', itemId, priority, dueAt }]
    favorites: {
      vocabulary: [],
      grammar: []
    },
    notebook: {
      customSentences: [],
      wrongAnswers: [],
      notes: []
    },
    settings: {
      theme: "light",          // 'light' (Giấy ngà) hoặc 'dark' (Đêm mực tàu)
      dailyGoalWords: 10,      // Mục tiêu số từ mỗi ngày
      ttsLang: "zh-CN",        // Giọng đọc tiếng Trung mặc định
      ttsRate: 1.0             // Tốc độ đọc (1.0 hoặc 0.7)
    }
  };

  /** Lấy chuỗi ngày hôm nay theo giờ địa phương YYYY-MM-DD */
  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  /** Đọc an toàn một khóa từ LocalStorage */
  function readKey(keyName) {
    const storageKey = KEYS[keyName];
    const fallback = JSON.parse(JSON.stringify(DEFAULTS[keyName]));
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(fallback)) {
        return Object.assign(fallback, parsed);
      }
      return parsed;
    } catch (err) {
      console.warn(`[Storage] Không đọc được khóa ${storageKey}, dùng mặc định:`, err);
      return fallback;
    }
  }

  /** Ghi an toàn một khóa xuống LocalStorage */
  function writeKey(keyName, value) {
    try {
      window.localStorage.setItem(KEYS[keyName], JSON.stringify(value));
      return true;
    } catch (err) {
      console.error(`[Storage] Lỗi ghi LocalStorage cho ${keyName}:`, err);
      return false;
    }
  }

  /** Đảm bảo toàn bộ cấu trúc khởi tạo tồn tại ngay lần mở web đầu tiên */
  function init() {
    Object.keys(KEYS).forEach((keyName) => {
      if (window.localStorage.getItem(KEYS[keyName]) === null) {
        writeKey(keyName, DEFAULTS[keyName]);
      }
    });
    const meta = readKey("meta");
    if (!meta.schemaVersion) {
      meta.schemaVersion = SCHEMA_VERSION;
      writeKey("meta", meta);
    }
  }

  /** Lấy và cập nhật Cài đặt giao diện */
  function getSettings() {
    return readKey("settings");
  }

  function updateSettings(partial) {
    const current = getSettings();
    const next = Object.assign({}, current, partial);
    writeKey("settings", next);
    return next;
  }

  /** Quản lý cấp độ HSK và bài học đang chọn (hỗ trợ mở rộng HSK 1, 2, 3, 4...) */
  function getMeta() {
    return readKey("meta");
  }

  function getActiveCourseId() {
    const meta = getMeta();
    return meta.activeCourseId || "hsk1";
  }

  function setActiveCourseId(courseId) {
    const meta = getMeta();
    meta.activeCourseId = courseId;
    if (!meta.activeLessonsByCourse) meta.activeLessonsByCourse = {};
    if (meta.activeLessonsByCourse[courseId]) {
      meta.lastActiveLesson = meta.activeLessonsByCourse[courseId];
    }
    writeKey("meta", meta);
    return meta;
  }

  function getActiveLessonForCourse(courseId) {
    const meta = getMeta();
    const cid = courseId || meta.activeCourseId || "hsk1";
    if (meta.activeLessonsByCourse && meta.activeLessonsByCourse[cid]) {
      return meta.activeLessonsByCourse[cid];
    }
    return cid === "hsk1" ? (meta.lastActiveLesson || "L02") : null;
  }

  function getActiveBookId() {
    const meta = getMeta();
    return meta.activeBookId || "B01";
  }

  function setActiveBookId(bookId) {
    const meta = getMeta();
    const cid = meta.activeCourseId || "hsk1";
    meta.activeBookId = bookId;
    if (!meta.activeLessonsByBook) meta.activeLessonsByBook = {};
    if (meta.activeLessonsByBook[bookId]) {
      meta.lastActiveLesson = meta.activeLessonsByBook[bookId];
      if (!meta.activeLessonsByCourse) meta.activeLessonsByCourse = {};
      meta.activeLessonsByCourse[cid] = meta.activeLessonsByBook[bookId];
    }
    writeKey("meta", meta);
    return meta;
  }

  function setLastActiveLesson(lessonId, courseId) {
    const meta = getMeta();
    const cid = courseId || meta.activeCourseId || "hsk1";
    const bid = meta.activeBookId || "B01";
    meta.lastActiveLesson = lessonId;
    if (!meta.activeLessonsByCourse) meta.activeLessonsByCourse = {};
    meta.activeLessonsByCourse[cid] = lessonId;
    if (!meta.activeLessonsByBook) meta.activeLessonsByBook = {};
    meta.activeLessonsByBook[bid] = lessonId;
    writeKey("meta", meta);
    return meta;
  }

  /** Ghi nhận hoạt động học tập trong ngày & cập nhật chuỗi ngày học (Streak) */
  function recordStudyActivity(type, amount) {
    const meta = getMeta();
    const today = getTodayKey();
    if (!meta.dailyLog) meta.dailyLog = {};
    if (!meta.dailyLog[today]) {
      meta.dailyLog[today] = { wordsStudied: 0, exercisesDone: 0 };
    }

    if (type === "word") {
      meta.dailyLog[today].wordsStudied += (amount || 1);
    } else if (type === "exercise") {
      meta.dailyLog[today].exercisesDone += (amount || 1);
    }

    // Tính toán chuỗi ngày học liên tiếp (Streak)
    const lastDate = meta.streak.lastStudyDate;
    if (lastDate !== today) {
      if (lastDate) {
        const prev = new Date(lastDate + "T00:00:00");
        const curr = new Date(today + "T00:00:00");
        const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
        meta.streak.current = diffDays === 1 ? (meta.streak.current + 1) : 1;
      } else {
        meta.streak.current = 1;
      }
      if (meta.streak.current > (meta.streak.longest || 0)) {
        meta.streak.longest = meta.streak.current;
      }
      meta.streak.lastStudyDate = today;
    }

    writeKey("meta", meta);
    return meta;
  }

  /** Tổng hợp số liệu tiến độ để hiển thị trên Dashboard & Statistics */
  function getSummaryStats() {
    const meta = getMeta();
    const settings = getSettings();
    const vocabProg = readKey("vocabularyProgress");
    const grammarProg = readKey("grammarProgress");
    const readingProg = readKey("readingProgress");
    const exerciseHist = readKey("exerciseHistory");
    const reviewList = readKey("reviewList");

    // Tự động tính theo kho dữ liệu cấp độ đang nạp (HSK 1, 2, 3, 4) nếu đã tải xong
    const st = window.HSKHub && window.HSKHub.state;
    const hasCourseData = Boolean(st && st.loaded);

    let vocabEntries = Object.values(vocabProg);
    let completedGrammar = Object.values(grammarProg).filter((g) => g && g.completed).length;
    let completedReading = Object.values(readingProg).filter((r) => r && r.completed).length;

    if (hasCourseData) {
      vocabEntries = (st.vocabulary || []).map((w) => vocabProg[w.id]).filter(Boolean);
      completedGrammar = (st.grammar || []).filter((g) => grammarProg[g.id] && grammarProg[g.id].completed).length;
      completedReading = (st.reading || []).filter((r) => readingProg[r.id] && readingProg[r.id].completed).length;
    }

    const learnedWords = vocabEntries.filter((v) => v.status && v.status !== "new").length;
    const masteredWords = vocabEntries.filter((v) => v.status === "mastered").length;
    const reviewWords = vocabEntries.filter((v) => v.status === "review").length;

    const today = getTodayKey();
    const todayLog = (meta.dailyLog && meta.dailyLog[today]) || { wordsStudied: 0, exercisesDone: 0 };
    const activeCourseId = meta.activeCourseId || "hsk1";
    const activeLesson = getActiveLessonForCourse(activeCourseId) || meta.lastActiveLesson || "L02";

    return {
      activeCourseId,
      lastActiveLesson: activeLesson,
      streakCurrent: (meta.streak && meta.streak.current) || 0,
      streakLongest: (meta.streak && meta.streak.longest) || 0,
      dailyGoalWords: settings.dailyGoalWords || 10,
      todayWordsStudied: todayLog.wordsStudied || 0,
      learnedWords,
      masteredWords,
      reviewWords,
      completedGrammar,
      completedReading,
      recentExercises: Array.isArray(exerciseHist) ? exerciseHist.slice(-5).reverse() : [],
      totalExercisesDone: Array.isArray(exerciseHist) ? exerciseHist.length : 0,
      reviewQueueCount: (Array.isArray(reviewList) ? reviewList.length : 0) + reviewWords
    };
  }

  /** Xuất toàn bộ dữ liệu cá nhân ra chuỗi JSON để người học tải về sao lưu */
  function exportBackupData() {
    const payload = {
      app: "MELODY",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: {}
    };
    Object.keys(KEYS).forEach((keyName) => {
      payload.data[keyName] = readKey(keyName);
    });
    return JSON.stringify(payload, null, 2);
  }

  /** Nhập dữ liệu sao lưu từ file JSON do người học tải lên */
  function importBackupData(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object" || !parsed.data) {
      throw new Error("File sao lưu không đúng định dạng của MELODY.");
    }
    Object.keys(KEYS).forEach((keyName) => {
      if (parsed.data[keyName] !== undefined) {
        writeKey(keyName, parsed.data[keyName]);
      }
    });
    return true;
  }

  /** Quản lý trạng thái học từ vựng & thuật toán SRS cơ bản
   *  Quy tắc: KHÔNG đánh dấu 'mastered' (Đã thuộc) chỉ sau 1 lần đúng.
   *  Phải trả lời đúng liên tiếp >= 3 lần mới chuyển sang 'mastered'.
   */
  function getVocabEntry(vocabId) {
    const all = readKey("vocabularyProgress");
    return (
      all[vocabId] || {
        status: "new",
        correctStreak: 0,
        wrongCount: 0,
        nextReviewAt: null,
        updatedAt: null
      }
    );
  }

  function recordVocabAnswer(vocabId, isCorrect) {
    const all = readKey("vocabularyProgress");
    const prev = all[vocabId] || {
      status: "new",
      correctStreak: 0,
      wrongCount: 0,
      nextReviewAt: null,
      updatedAt: null
    };
    const wasNew = prev.status === "new";
    const now = Date.now();
    const intervalsDays = [1, 3, 7, 14, 30];

    if (isCorrect) {
      prev.correctStreak = (prev.correctStreak || 0) + 1;
      prev.status = prev.correctStreak >= 3 ? "mastered" : "learning";
      const dayIdx = Math.min(intervalsDays.length - 1, prev.correctStreak - 1);
      prev.nextReviewAt = now + intervalsDays[dayIdx] * 24 * 60 * 60 * 1000;

      // Xóa khỏi danh sách ưu tiên ôn lại nếu đã làm đúng
      const rev = readKey("reviewList").filter((r) => !(r.type === "vocab" && r.itemId === vocabId));
      writeKey("reviewList", rev);
    } else {
      prev.correctStreak = 0;
      prev.wrongCount = (prev.wrongCount || 0) + 1;
      prev.status = "review";
      prev.nextReviewAt = now;

      // Đẩy vào danh sách cần ôn tập với mức ưu tiên tăng dần
      const rev = readKey("reviewList");
      const existing = rev.find((r) => r.type === "vocab" && r.itemId === vocabId);
      if (existing) {
        existing.priority = prev.wrongCount;
        existing.dueAt = now;
      } else {
        rev.push({ type: "vocab", itemId: vocabId, priority: prev.wrongCount, dueAt: now });
      }
      writeKey("reviewList", rev);
    }

    prev.updatedAt = now;
    all[vocabId] = prev;
    writeKey("vocabularyProgress", all);

    // Ghi nhận tiến độ học từ trong ngày & cập nhật chuỗi ngày học
    recordStudyActivity("word", wasNew || isCorrect ? 1 : 0);
    return prev;
  }

  function setVocabManualStatus(vocabId, status) {
    const all = readKey("vocabularyProgress");
    const prev = getVocabEntry(vocabId);
    prev.status = status;
    if (status === "mastered" && prev.correctStreak < 3) prev.correctStreak = 3;
    if (status === "new") prev.correctStreak = 0;
    prev.updatedAt = Date.now();
    all[vocabId] = prev;
    writeKey("vocabularyProgress", all);
    if (status !== "new") recordStudyActivity("word", 0);
    return prev;
  }

  /** Quản lý danh sách Yêu thích (Từ vựng & Ngữ pháp) */
  function isFavorite(category, itemId) {
    const favs = readKey("favorites");
    const list = favs[category] || [];
    return list.includes(itemId);
  }

  function toggleFavorite(category, itemId) {
    const favs = readKey("favorites");
    const list = Array.isArray(favs[category]) ? favs[category] : [];
    const idx = list.indexOf(itemId);
    let added = false;
    if (idx === -1) {
      list.push(itemId);
      added = true;
    } else {
      list.splice(idx, 1);
    }
    favs[category] = list;
    writeKey("favorites", favs);
    return added;
  }

  /** Quản lý trạng thái hoàn thành Chủ điểm Ngữ pháp */
  function isGrammarCompleted(grammarId) {
    const gp = readKey("grammarProgress");
    return Boolean(gp[grammarId] && gp[grammarId].completed);
  }

  function toggleGrammarCompleted(grammarId) {
    const gp = readKey("grammarProgress");
    const nextState = !(gp[grammarId] && gp[grammarId].completed);
    gp[grammarId] = { completed: nextState, updatedAt: Date.now() };
    writeKey("grammarProgress", gp);
    if (nextState) recordStudyActivity("exercise", 0);
    return nextState;
  }

  /** Quản lý tiến độ Luyện đọc Hội thoại (readingProgress) */
  function getReadingEntry(readingId) {
    const rp = readKey("readingProgress");
    return (
      rp[readingId] || {
        completed: false,
        quizScore: null,
        quizTotal: null,
        updatedAt: null
      }
    );
  }

  function setReadingCompleted(readingId, completed, quizScore, quizTotal) {
    const rp = readKey("readingProgress");
    const prev = getReadingEntry(readingId);
    rp[readingId] = {
      completed: Boolean(completed),
      quizScore: quizScore !== undefined ? quizScore : prev.quizScore,
      quizTotal: quizTotal !== undefined ? quizTotal : prev.quizTotal,
      updatedAt: Date.now()
    };
    writeKey("readingProgress", rp);
    if (completed) recordStudyActivity("exercise", 0);
    return rp[readingId];
  }

  /** Ghi nhận lịch sử làm bài luyện tập & câu trả lời sai */
  function recordExerciseAttempt(attempt) {
    const list = readKey("exerciseHistory");
    const hist = Array.isArray(list) ? list : [];
    const entry = {
      id: "EXH_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      exerciseId: attempt.exerciseId,
      lessonId: attempt.lessonId || "ALL",
      titleVi: attempt.titleVi || attempt.exerciseId,
      type: attempt.type || "mixed",
      score: Number(attempt.score) || 0,
      total: Number(attempt.total) || 1,
      timestamp: Date.now()
    };
    hist.push(entry);
    // Giữ tối đa 200 lượt gần nhất để LocalStorage luôn gọn nhẹ
    if (hist.length > 200) hist.splice(0, hist.length - 200);
    writeKey("exerciseHistory", hist);
    recordStudyActivity("exercise", 1);
    return entry;
  }

  function addWrongAnswerLog(item) {
    const nb = readKey("notebook");
    if (!Array.isArray(nb.wrongAnswers)) nb.wrongAnswers = [];
    const keyMatch = `${item.exerciseId || ""}::${item.prompt || ""}`;
    const existingIdx = nb.wrongAnswers.findIndex(
      (x) => `${x.exerciseId || ""}::${x.prompt || ""}` === keyMatch
    );
    const entry = {
      id: existingIdx >= 0 ? nb.wrongAnswers[existingIdx].id : "WA_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      exerciseId: item.exerciseId || "",
      lessonId: item.lessonId || "L02",
      titleVi: item.titleVi || "Bài luyện tập",
      prompt: item.prompt || "",
      userAnswer: item.userAnswer || "",
      correctAnswer: item.correctAnswer || "",
      explanationVi: item.explanationVi || "",
      wrongCount: existingIdx >= 0 ? (nb.wrongAnswers[existingIdx].wrongCount || 1) + 1 : 1,
      updatedAt: Date.now()
    };
    if (existingIdx >= 0) {
      nb.wrongAnswers[existingIdx] = entry;
    } else {
      nb.wrongAnswers.unshift(entry);
      if (nb.wrongAnswers.length > 150) nb.wrongAnswers.length = 150;
    }
    writeKey("notebook", nb);

    // Đẩy vào reviewList để nhắc ôn tập
    if (item.exerciseId) {
      const rev = readKey("reviewList");
      const rList = Array.isArray(rev) ? rev : [];
      const found = rList.find((r) => r.type === "exercise" && r.itemId === item.exerciseId);
      if (found) {
        found.priority = (found.priority || 1) + 1;
        found.dueAt = Date.now();
      } else {
        rList.push({
          type: "exercise",
          itemId: item.exerciseId,
          priority: 1,
          dueAt: Date.now()
        });
      }
      writeKey("reviewList", rList);
    }
    return entry;
  }

  function removeWrongAnswerLog(logId) {
    const nb = readKey("notebook");
    const target = (nb.wrongAnswers || []).find((x) => x.id === logId);
    nb.wrongAnswers = (nb.wrongAnswers || []).filter((x) => x.id !== logId);
    writeKey("notebook", nb);
    if (target && target.exerciseId) {
      const stillHas = nb.wrongAnswers.some((x) => x.exerciseId === target.exerciseId);
      if (!stillHas) {
        const rev = (readKey("reviewList") || []).filter(
          (r) => !(r.type === "exercise" && r.itemId === target.exerciseId)
        );
        writeKey("reviewList", rev);
      }
    }
  }

  /** Quản lý Sổ tay Cá nhân (Câu tự đặt & Ghi chú riêng) */
  function getNotebook() {
    return readKey("notebook");
  }

  function saveCustomSentence(data) {
    const nb = readKey("notebook");
    if (!Array.isArray(nb.customSentences)) nb.customSentences = [];
    const now = Date.now();
    if (data.id) {
      const idx = nb.customSentences.findIndex((s) => s.id === data.id);
      if (idx >= 0) {
        nb.customSentences[idx] = Object.assign({}, nb.customSentences[idx], {
          lessonId: data.lessonId || nb.customSentences[idx].lessonId || "L02",
          hanzi: String(data.hanzi || "").trim(),
          pinyin: String(data.pinyin || "").trim(),
          meaningVi: String(data.meaningVi || "").trim(),
          updatedAt: now
        });
        writeKey("notebook", nb);
        return nb.customSentences[idx];
      }
    }
    const created = {
      id: "CS_" + now + "_" + Math.random().toString(36).slice(2, 5),
      lessonId: data.lessonId || "L02",
      hanzi: String(data.hanzi || "").trim(),
      pinyin: String(data.pinyin || "").trim(),
      meaningVi: String(data.meaningVi || "").trim(),
      createdAt: now,
      updatedAt: now
    };
    nb.customSentences.unshift(created);
    writeKey("notebook", nb);
    return created;
  }

  function deleteCustomSentence(id) {
    const nb = readKey("notebook");
    nb.customSentences = (nb.customSentences || []).filter((s) => s.id !== id);
    writeKey("notebook", nb);
  }

  function savePersonalNote(data) {
    const nb = readKey("notebook");
    if (!Array.isArray(nb.notes)) nb.notes = [];
    const now = Date.now();
    if (data.id) {
      const idx = nb.notes.findIndex((n) => n.id === data.id);
      if (idx >= 0) {
        nb.notes[idx] = Object.assign({}, nb.notes[idx], {
          lessonId: data.lessonId || nb.notes[idx].lessonId || "ALL",
          title: String(data.title || "").trim(),
          content: String(data.content || "").trim(),
          updatedAt: now
        });
        writeKey("notebook", nb);
        return nb.notes[idx];
      }
    }
    const created = {
      id: "NT_" + now + "_" + Math.random().toString(36).slice(2, 5),
      lessonId: data.lessonId || "ALL",
      title: String(data.title || "").trim(),
      content: String(data.content || "").trim(),
      createdAt: now,
      updatedAt: now
    };
    nb.notes.unshift(created);
    writeKey("notebook", nb);
    return created;
  }

  function deletePersonalNote(id) {
    const nb = readKey("notebook");
    nb.notes = (nb.notes || []).filter((n) => n.id !== id);
    writeKey("notebook", nb);
  }

  /** Lấy danh sách ID từ vựng đến hạn cần ôn tập theo lịch SRS */
  function getDueReviewVocabIds() {
    const vp = readKey("vocabularyProgress");
    const now = Date.now();
    return Object.keys(vp)
      .filter((vid) => {
        const e = vp[vid];
        if (!e || e.status === "new") return false;
        if (e.status === "review") return true;
        if (e.nextReviewAt && e.nextReviewAt <= now) return true;
        return false;
      })
      .sort((a, b) => (vp[b].wrongCount || 0) - (vp[a].wrongCount || 0));
  }

  /** Đặt lại toàn bộ tiến độ học tập về mặc định (giữ lại chế độ giao diện Sáng/Tối) */
  function resetAllProgress() {
    const currentSettings = getSettings();
    Object.keys(KEYS).forEach((keyName) => {
      writeKey(keyName, JSON.parse(JSON.stringify(DEFAULTS[keyName])));
    });
    updateSettings({
      theme: currentSettings.theme,
      ttsRate: currentSettings.ttsRate,
      toneColors: currentSettings.toneColors
    });
    window.localStorage.removeItem("hsk1_hub_saved_writings");
    return true;
  }

  window.HSKHub = window.HSKHub || {};
  window.HSKHub.storage = {
    SCHEMA_VERSION,
    init,
    readKey,
    writeKey,
    getSettings,
    updateSettings,
    getMeta,
    getActiveCourseId,
    setActiveCourseId,
    getActiveBookId,
    setActiveBookId,
    getActiveLessonForCourse,
    setLastActiveLesson,
    recordStudyActivity,
    getSummaryStats,
    exportBackupData,
    importBackupData,
    getTodayKey,
    getVocabEntry,
    recordVocabAnswer,
    setVocabManualStatus,
    isFavorite,
    toggleFavorite,
    isGrammarCompleted,
    toggleGrammarCompleted,
    getReadingEntry,
    setReadingCompleted,
    recordExerciseAttempt,
    addWrongAnswerLog,
    removeWrongAnswerLog,
    getNotebook,
    saveCustomSentence,
    deleteCustomSentence,
    savePersonalNote,
    deletePersonalNote,
    getDueReviewVocabIds,
    resetAllProgress
  };
})(window);
