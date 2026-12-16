/* ==========================================================================
   WRITING.JS – Phân hệ Luyện viết Hán tự (2 Chế độ chuyên biệt & 2 Bố cục)
   1. Chế độ "Tập viết có mẫu" (trace):
      - Tích hợp sẵn 100% Chấm thứ tự bút thuận + Tự động khớp nét Khải thư
        (Auto-Snap), Gợi ý mũi tên 1 nét và Hoạt ảnh biểu diễn bút thuận.
   2. Chế độ "Tự viết nhớ từ" (recall):
      - Ẩn mặt chữ, nhìn nghĩa tiếng Việt tự tay viết thoải mái không gò bó
        thứ tự nét giữa chừng; viết xong bấm "Kiểm tra từ" để chấm độ khớp
        tổng thể của toàn bộ các chữ Hán trong từ!
   - Hỗ trợ cả Chuột (PC) & Cảm ứng (Điện thoại) và chuyển đổi giữa 2 bố cục:
     "Cả từ (nhiều ô cạnh nhau)" ↔ "1 Ô lớn từng chữ".
   ========================================================================== */

(function (window) {
  "use strict";

  const HSKHub = (window.HSKHub = window.HSKHub || {});
  const SAVED_WRITINGS_KEY = "hsk1_hub_saved_writings";

  let strokesDbCache = null;
  let strokesLoadingPromise = null;

  function escapeHtml(str) {
    return HSKHub.utils.escapeHtml(str);
  }

  /** Tải dữ liệu nét chữ theo đường dẫn của cấp độ hiện tại (hỗ trợ mở rộng HSK 1–4) */
  function resetStrokesCache() {
    strokesDbCache = null;
    strokesLoadingPromise = null;
  }

  function ensureStrokesLoaded() {
    if (strokesDbCache) return Promise.resolve(strokesDbCache);
    if (strokesLoadingPromise) return strokesLoadingPromise;
    const activeCourse = HSKHub.utils && HSKHub.utils.getActiveCourse ? HSKHub.utils.getActiveCourse() : null;
    const strokesUrl =
      (activeCourse && activeCourse.dataFiles && activeCourse.dataFiles.strokes) || "./data/strokes.json";

    strokesLoadingPromise = fetch(strokesUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Không tải được ${strokesUrl}`);
        return res.json();
      })
      .then((doc) => {
        strokesDbCache = doc.characters || {};
        return strokesDbCache;
      })
      .catch((err) => {
        console.warn("[Writing] Không tải được dữ liệu nét chữ:", err);
        strokesDbCache = {};
        return strokesDbCache;
      });
    return strokesLoadingPromise;
  }

  /** Tách các ký tự chữ Hán trong một mục từ vựng */
  function extractHanziChars(word) {
    const source = word.hanzi || "";
    let chars = Array.from(source).filter((ch) => /[\u4e00-\u9fff]/.test(ch));
    if (chars.length === 0 && word.variants && word.variants.length > 0) {
      for (const v of word.variants) {
        const vc = Array.from(v.hanzi || "").filter((ch) => /[\u4e00-\u9fff]/.test(ch));
        if (vc.length > 0) {
          chars = vc;
          break;
        }
      }
    }
    return chars;
  }

  /* ========================================================================
     1. THUẬT TOÁN HÌNH HỌC:
        A) Chấm từng nét theo Bút thuận (dùng cho chế độ Tập viết có mẫu)
        B) Chấm tổng thể cả chữ/từ không phụ thuộc thứ tự nét (dùng cho Tự viết)
     ======================================================================== */

  function rawMedianToNorm(medianPts) {
    return medianPts.map((pt) => ({
      x: pt[0] / 1024,
      y: (900 - pt[1]) / 1024
    }));
  }

  function polylineLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return len;
  }

  function resamplePolyline(pts, count) {
    if (!pts || pts.length === 0) return [];
    if (pts.length === 1) return Array.from({ length: count }, () => ({ x: pts[0].x, y: pts[0].y }));

    const totalLen = polylineLength(pts);
    if (totalLen < 1e-5) return Array.from({ length: count }, () => ({ x: pts[0].x, y: pts[0].y }));

    const step = totalLen / (count - 1);
    const result = [{ x: pts[0].x, y: pts[0].y }];
    let acc = 0;
    let prev = pts[0];
    let i = 1;

    while (i < pts.length && result.length < count) {
      const curr = pts[i];
      const segLen = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      if (acc + segLen >= step) {
        const t = (step - acc) / (segLen || 1);
        const newPt = {
          x: prev.x + t * (curr.x - prev.x),
          y: prev.y + t * (curr.y - prev.y)
        };
        result.push(newPt);
        prev = newPt;
        acc = 0;
      } else {
        acc += segLen;
        prev = curr;
        i++;
      }
    }
    while (result.length < count) {
      const last = pts[pts.length - 1];
      result.push({ x: last.x, y: last.y });
    }
    return result;
  }

  /** Chia nhỏ đường vẽ theo bước cố định để so khớp đám mây điểm 2D */
  function densifyStroke(pts, step) {
    if (!pts || pts.length === 0) return [];
    const out = [{ x: pts[0].x, y: pts[0].y }];
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const n = Math.max(1, Math.ceil(d / (step || 0.02)));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        out.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t });
      }
    }
    return out;
  }

  function avgPointDistance(ptsA, ptsB) {
    const n = Math.min(ptsA.length, ptsB.length);
    if (n === 0) return 999;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += Math.hypot(ptsA[i].x - ptsB[i].x, ptsA[i].y - ptsB[i].y);
    }
    return sum / n;
  }

  /** [Chế độ Tập viết có mẫu] Chấm từng nét theo đúng thứ tự & chiều bút */
  function evaluateGuidedStroke(userPoints, charStrokeData, strokeIdx) {
    const medians = charStrokeData.medians;
    const targetNorm = rawMedianToNorm(medians[strokeIdx]);
    const expLen = polylineLength(targetNorm);
    const userLen = polylineLength(userPoints);

    const isShortDot = expLen < 0.14;
    if (userLen < (isShortDot ? 0.018 : 0.038)) {
      return { valid: false, reason: "too_short", message: "Nét quá ngắn, hãy kéo rõ nét hơn nhé." };
    }

    const N = 24;
    const uRes = resamplePolyline(userPoints, N);
    const mRes = resamplePolyline(targetNorm, N);
    const uRev = uRes.slice().reverse();

    const forwardDist = avgPointDistance(uRes, mRes);
    const reverseDist = avgPointDistance(uRev, mRes);

    const uVec = { x: uRes[N - 1].x - uRes[0].x, y: uRes[N - 1].y - uRes[0].y };
    const mVec = { x: mRes[N - 1].x - mRes[0].x, y: mRes[N - 1].y - mRes[0].y };
    const dot = uVec.x * mVec.x + uVec.y * mVec.y;
    const mag = Math.hypot(uVec.x, uVec.y) * Math.hypot(mVec.x, mVec.y);
    const cosSim = mag > 1e-5 ? dot / mag : 1;

    if ((reverseDist < forwardDist * 0.84 && reverseDist < 0.19) || (cosSim < -0.32 && forwardDist > 0.12)) {
      return {
        valid: false,
        reason: "reversed",
        message: `Ngược chiều bút ở nét ${strokeIdx + 1}! Hãy kéo theo hướng mũi tên.`
      };
    }

    const startDist = Math.hypot(uRes[0].x - mRes[0].x, uRes[0].y - mRes[0].y);
    const endDist = Math.hypot(uRes[N - 1].x - mRes[N - 1].x, uRes[N - 1].y - mRes[N - 1].y);
    const lenRatio = expLen > 0.02 ? userLen / expLen : 1;

    const maxAvgDist = isShortDot ? 0.21 : 0.175;
    const maxStartDist = isShortDot ? 0.25 : 0.245;
    const maxEndDist = isShortDot ? 0.26 : 0.265;
    const minLenRatio = isShortDot ? 0.25 : 0.42;
    const maxLenRatio = isShortDot ? 3.2 : 2.35;

    if (
      forwardDist <= maxAvgDist &&
      startDist <= maxStartDist &&
      endDist <= maxEndDist &&
      lenRatio >= minLenRatio &&
      lenRatio <= maxLenRatio &&
      cosSim >= -0.05
    ) {
      return { valid: true, targetResampled: mRes, userResampled: uRes };
    }

    for (let j = 0; j < medians.length; j++) {
      if (j === strokeIdx) continue;
      const otherRes = resamplePolyline(rawMedianToNorm(medians[j]), N);
      if (avgPointDistance(uRes, otherRes) < 0.135) {
        if (j > strokeIdx) {
          return {
            valid: false,
            reason: "wrong_order",
            message: `Sai thứ tự nét! Bạn vừa viết nét ${j + 1}, hãy viết nét ${strokeIdx + 1} trước nhé.`
          };
        }
        return {
          valid: false,
          reason: "already_written",
          message: `Nét ${j + 1} đã viết xong, tiếp theo là nét ${strokeIdx + 1}.`
        };
      }
    }

    return {
      valid: false,
      reason: "off_track",
      message: `Chưa khớp vị trí nét ${strokeIdx + 1}. Thử lại hoặc bấm "Gợi ý 1 nét" nhé!`
    };
  }

  /** [Chế độ Tự viết nhớ từ] Chấm tổng thể hình dáng chữ Hán (KHÔNG phụ thuộc thứ tự nét) */
  function evaluateWholeCharacterShape(freehandStrokes, charStrokeData) {
    if (!freehandStrokes || freehandStrokes.length === 0) {
      return { passed: false, score: 0, reason: "empty" };
    }
    if (!charStrokeData || !charStrokeData.medians || charStrokeData.medians.length === 0) {
      return { passed: true, score: 100, reason: "no_ref" };
    }

    const userPolylines = freehandStrokes
      .map((s) => s.points || [])
      .filter((pts) => pts.length > 0);

    const uRawPts = [];
    userPolylines.forEach((pts) => {
      densifyStroke(pts, 0.02).forEach((p) => uRawPts.push(p));
    });

    if (uRawPts.length < 3) {
      return { passed: false, score: 0, reason: "too_little_ink" };
    }

    const targetPolylines = charStrokeData.medians.map((m) => rawMedianToNorm(m));
    const tPts = [];
    targetPolylines.forEach((pts) => {
      densifyStroke(pts, 0.02).forEach((p) => tPts.push(p));
    });

    // Căn chỉnh tâm và tỷ lệ đồng nhất (Isotropic Bounding-Box Alignment)
    // để người học viết chữ hơi nhỏ/lớn hoặc hơi lệch tâm ô vẫn được chấm công bằng
    let uMinX = 1, uMaxX = 0, uMinY = 1, uMaxY = 0;
    uRawPts.forEach((p) => {
      if (p.x < uMinX) uMinX = p.x;
      if (p.x > uMaxX) uMaxX = p.x;
      if (p.y < uMinY) uMinY = p.y;
      if (p.y > uMaxY) uMaxY = p.y;
    });

    let tMinX = 1, tMaxX = 0, tMinY = 1, tMaxY = 0;
    tPts.forEach((p) => {
      if (p.x < tMinX) tMinX = p.x;
      if (p.x > tMaxX) tMaxX = p.x;
      if (p.y < tMinY) tMinY = p.y;
      if (p.y > tMaxY) tMaxY = p.y;
    });

    const uCx = (uMinX + uMaxX) / 2;
    const uCy = (uMinY + uMaxY) / 2;
    const tCx = (tMinX + tMaxX) / 2;
    const tCy = (tMinY + tMaxY) / 2;

    const uSpan = Math.max(uMaxX - uMinX, uMaxY - uMinY, 0.08);
    const tSpan = Math.max(tMaxX - tMinX, tMaxY - tMinY, 0.08);
    const scale = Math.max(0.55, Math.min(1.85, tSpan / uSpan));

    const uAligned = uRawPts.map((p) => ({
      x: (p.x - uCx) * scale + tCx,
      y: (p.y - uCy) * scale + tCy
    }));

    // Kiểm tra tổng lượng nét mực (tránh tô đen cả ô hoặc mới viết 1 nửa chữ)
    const userTotalLen = userPolylines.reduce((acc, pts) => acc + polylineLength(pts), 0) * scale;
    const targetTotalLen = Math.max(
      0.05,
      targetPolylines.reduce((acc, pts) => acc + polylineLength(pts), 0)
    );
    const lenRatio = userTotalLen / targetTotalLen;
    if (lenRatio < 0.48 || lenRatio > 1.85) {
      return { passed: false, score: Math.round(Math.min(lenRatio, 1 / lenRatio) * 55), reason: "length_mismatch" };
    }

    // Tính Độ phủ chữ chuẩn (Coverage) & Độ chính xác nét vẽ (Precision) với bán kính dung sai 0.105
    const TOL = 0.105;
    let coveredTargetPts = 0;
    for (const tp of tPts) {
      let minD = 999;
      for (const up of uAligned) {
        const d = Math.hypot(tp.x - up.x, tp.y - up.y);
        if (d < minD) {
          minD = d;
          if (d <= TOL) break;
        }
      }
      if (minD <= TOL) coveredTargetPts++;
    }
    const coverage = coveredTargetPts / tPts.length;

    let accurateUserPts = 0;
    for (const up of uAligned) {
      let minD = 999;
      for (const tp of tPts) {
        const d = Math.hypot(up.x - tp.x, up.y - tp.y);
        if (d < minD) {
          minD = d;
          if (d <= TOL) break;
        }
      }
      if (minD <= TOL) accurateUserPts++;
    }
    const precision = accurateUserPts / uAligned.length;

    // Kiểm tra số nét chuẩn được viết đủ (tránh viết 王 thay vì 玉, hoặc 十 thay vì 牛)
    let strokesCoveredCount = 0;
    for (const tStroke of targetPolylines) {
      const denseT = densifyStroke(tStroke, 0.02);
      let hit = 0;
      for (const tp of denseT) {
        for (const up of uAligned) {
          if (Math.hypot(tp.x - up.x, tp.y - up.y) <= TOL * 1.05) {
            hit++;
            break;
          }
        }
      }
      if (hit / denseT.length >= 0.52) strokesCoveredCount++;
    }

    const totalTargetStrokes = targetPolylines.length;
    const requiredStrokes =
      totalTargetStrokes <= 6
        ? totalTargetStrokes
        : totalTargetStrokes <= 10
        ? totalTargetStrokes - 1
        : totalTargetStrokes - 2;

    const f1 = (2 * coverage * precision) / Math.max(coverage + precision, 1e-6);
    const passed =
      strokesCoveredCount >= requiredStrokes &&
      coverage >= 0.70 &&
      precision >= 0.66 &&
      f1 >= 0.70;

    return {
      passed,
      score: Math.round(f1 * 100),
      strokesCoveredCount,
      totalTargetStrokes
    };
  }

  /* ========================================================================
     2. KẾT XUẤT CANVAS MỄ TỰ CÁCH (米字格)
     ======================================================================== */

  function applyHanziSvgTransform(ctx, cssSize) {
    ctx.translate(0, cssSize * (900 / 1024));
    ctx.scale(cssSize / 1024, -cssSize / 1024);
  }

  function drawPolyline(ctx, pts, cssSize, color, widthPx) {
    if (!pts || pts.length === 0) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = widthPx;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x * cssSize, pts[0].y * cssSize, widthPx / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(pts[0].x * cssSize, pts[0].y * cssSize);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = ((pts[i].x + pts[i + 1].x) / 2) * cssSize;
        const midY = ((pts[i].y + pts[i + 1].y) / 2) * cssSize;
        ctx.quadraticCurveTo(pts[i].x * cssSize, pts[i].y * cssSize, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x * cssSize, last.y * cssSize);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDirectionalHintMedian(ctx, medianNorm, cssSize) {
    if (!medianNorm || medianNorm.length < 2) return;
    ctx.save();
    ctx.strokeStyle = "#2D6A4F";
    ctx.fillStyle = "#2D6A4F";
    ctx.lineWidth = Math.max(2.5, cssSize * 0.016);
    ctx.lineCap = "round";
    ctx.setLineDash([6, 4]);

    ctx.beginPath();
    ctx.moveTo(medianNorm[0].x * cssSize, medianNorm[0].y * cssSize);
    for (let i = 1; i < medianNorm.length; i++) {
      ctx.lineTo(medianNorm[i].x * cssSize, medianNorm[i].y * cssSize);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(medianNorm[0].x * cssSize, medianNorm[0].y * cssSize, Math.max(4.5, cssSize * 0.025), 0, Math.PI * 2);
    ctx.fill();

    const p2 = medianNorm[medianNorm.length - 1];
    const p1 = medianNorm[Math.max(0, medianNorm.length - 2)];
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const headLen = Math.max(9, cssSize * 0.048);

    ctx.beginPath();
    ctx.moveTo(p2.x * cssSize, p2.y * cssSize);
    ctx.lineTo(
      p2.x * cssSize - headLen * Math.cos(angle - Math.PI / 6),
      p2.y * cssSize - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      p2.x * cssSize - headLen * Math.cos(angle + Math.PI / 6),
      p2.y * cssSize - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderMizigeCell(canvas, cssSize, opts) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.round(cssSize * dpr) || canvas.height !== Math.round(cssSize * dpr)) {
      canvas.width = Math.round(cssSize * dpr);
      canvas.height = Math.round(cssSize * dpr);
      canvas.style.width = `${cssSize}px`;
      canvas.style.height = `${cssSize}px`;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = !opts.exportLight && document.documentElement.getAttribute("data-theme") === "dark";
    const bgFill = isDark ? "#201D1A" : "#FFFDF8";
    const gridColor = isDark ? "rgba(222, 100, 100, 0.26)" : "rgba(168, 50, 50, 0.22)";

    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, cssSize, cssSize);

    ctx.save();
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(cssSize / 2, 0);
    ctx.lineTo(cssSize / 2, cssSize);
    ctx.moveTo(0, cssSize / 2);
    ctx.lineTo(cssSize, cssSize / 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(cssSize, cssSize);
    ctx.moveTo(cssSize, 0);
    ctx.lineTo(0, cssSize);
    ctx.stroke();
    ctx.restore();

    const strokeData = opts.strokeData;
    const inkPrimary =
      opts.brushColor === "cinnabar" ? "#A83232" : isDark ? "#F3EDE2" : "#262421";
    const outlineGhost = opts.isCompareOverlay
      ? isDark ? "rgba(222, 100, 100, 0.34)" : "rgba(168, 50, 50, 0.28)"
      : isDark ? "rgba(243, 237, 226, 0.14)" : "rgba(38, 36, 33, 0.13)";

    // Bóng chữ Hán mẫu (luôn hiện ở Tập viết có mẫu; chỉ hiện khi bấm Đối chiếu / sau khi chấm sai ở Tự viết)
    if (opts.showGuideChar) {
      if (strokeData && strokeData.strokes && typeof Path2D !== "undefined") {
        ctx.save();
        applyHanziSvgTransform(ctx, cssSize);
        ctx.fillStyle = outlineGhost;
        for (const svgPath of strokeData.strokes) {
          ctx.fill(new Path2D(svgPath));
        }
        ctx.restore();
      } else if (opts.char) {
        ctx.save();
        ctx.font = `700 ${Math.round(cssSize * 0.74)}px "Noto Serif SC", "Songti SC", serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = outlineGhost;
        ctx.fillText(opts.char, cssSize / 2, cssSize * 0.53);
        ctx.restore();
      }
    }

    // CHẾ ĐỘ 1: TẬP VIẾT CÓ MẪU (Tích hợp sẵn Chấm bút thuận & Tự khớp nét Khải thư)
    if (opts.isTraceGuided && strokeData && strokeData.strokes && typeof Path2D !== "undefined") {
      const doneCount = opts.completedCount || 0;

      ctx.save();
      applyHanziSvgTransform(ctx, cssSize);
      ctx.fillStyle = inkPrimary;
      for (let i = 0; i < Math.min(doneCount, strokeData.strokes.length); i++) {
        ctx.fill(new Path2D(strokeData.strokes[i]));
      }

      if (opts.morphState && opts.morphState.strokeIdx < strokeData.strokes.length) {
        ctx.globalAlpha = Math.min(1, opts.morphState.progress * 1.15);
        ctx.fill(new Path2D(strokeData.strokes[opts.morphState.strokeIdx]));
      }

      if (opts.hintStrokeIdx != null && opts.hintStrokeIdx < strokeData.strokes.length) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(45, 106, 79, 0.28)";
        ctx.fill(new Path2D(strokeData.strokes[opts.hintStrokeIdx]));
      }

      if (opts.demoActiveStrokeIdx != null && opts.demoActiveStrokeIdx < strokeData.strokes.length) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#A83232";
        ctx.fill(new Path2D(strokeData.strokes[opts.demoActiveStrokeIdx]));
      }
      ctx.restore();

      if (opts.hintStrokeIdx != null && strokeData.medians[opts.hintStrokeIdx]) {
        drawDirectionalHintMedian(ctx, rawMedianToNorm(strokeData.medians[opts.hintStrokeIdx]), cssSize);
      }

      if (opts.morphState) {
        const { userRes, targetRes, progress } = opts.morphState;
        const tweenPts = userRes.map((p, idx) => ({
          x: p.x + (targetRes[idx].x - p.x) * progress,
          y: p.y + (targetRes[idx].y - p.y) * progress
        }));
        const alpha = Math.max(0, 1 - progress * 0.85);
        const baseCol =
          opts.brushColor === "cinnabar"
            ? `rgba(168,50,50,${alpha})`
            : isDark
            ? `rgba(243,237,226,${alpha})`
            : `rgba(38,36,33,${alpha})`;
        drawPolyline(ctx, tweenPts, cssSize, baseCol, opts.brushWidthRatio * cssSize);
      }

      if (opts.rejectedPoints && opts.rejectedPoints.length > 0) {
        drawPolyline(ctx, opts.rejectedPoints, cssSize, "rgba(210, 45, 45, 0.82)", opts.brushWidthRatio * cssSize);
      }

      if (opts.livePoints && opts.livePoints.length > 0) {
        drawPolyline(ctx, opts.livePoints, cssSize, inkPrimary, opts.brushWidthRatio * cssSize);
      }
      return;
    }

    // CHẾ ĐỘ 2: TỰ VIẾT NHỚ TỪ (Viết tự do không chặn nét, chấm tổng thể đúng từ)
    const freeStrokes = opts.freehandStrokes || [];
    for (const st of freeStrokes) {
      const col = st.color === "cinnabar" ? "#A83232" : isDark ? "#F3EDE2" : "#262421";
      drawPolyline(ctx, st.points, cssSize, col, (st.widthRatio || 0.044) * cssSize);
    }
  }

  /* ========================================================================
     3. LƯU TRỮ BÀI VIẾT TẠM THỜI
     ======================================================================== */

  function loadSavedWritings() {
    try {
      const raw = window.localStorage.getItem(SAVED_WRITINGS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveWritingSnapshot(entry) {
    try {
      const list = loadSavedWritings();
      list.unshift(entry);
      const trimmed = list.slice(0, 8);
      window.localStorage.setItem(SAVED_WRITINGS_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch (_) {
      return loadSavedWritings();
    }
  }

  function deleteWritingSnapshot(id) {
    const list = loadSavedWritings().filter((item) => item.id !== id);
    try {
      window.localStorage.setItem(SAVED_WRITINGS_KEY, JSON.stringify(list));
    } catch (_) {}
    return list;
  }

  /* ========================================================================
     4. GIAO DIỆN TRANG LUYỆN VIẾT CHÍNH (#/writing)
     ======================================================================== */

  async function renderWritingPage(container, query) {
    const strokesMap = await ensureStrokesLoaded();
    const writableVocab = HSKHub.state.vocabulary.filter((w) => extractHanziChars(w).length > 0);
    const defaultLesson =
      (query && query.lesson) || HSKHub.storage.getSummaryStats().lastActiveLesson || "L02";

    const state = {
      lesson: defaultLesson,
      search: "",
      filteredWords: [],
      selectedWord: null,
      chars: [],
      activeCharIndex: 0,
      studyMode: "trace",       // 'trace' (Tập viết có mẫu = Chấm bút thuận & Tự khớp) | 'recall' (Tự viết = Chấm đúng từ)
      layoutMode: "both_row",   // 'both_row' (Nhiều ô cạnh nhau) | 'single_focus' (1 Ô lớn)
      showAnswerCompare: false,
      showPinyinHint: false,
      brushColor: "ink",
      brushWidthRatio: 0.044,
      charStates: [],           // [{ char, strokeData, totalStrokes, completedCount, missCount, showHint, freehandStrokes, checkResult }]
      wordChecked: false,
      wordPassed: false,
      feedbackMsg: "",
      feedbackTone: "neutral",
      demoTimer: null
    };

    function stopDemoAnimation() {
      if (state.demoTimer) {
        clearInterval(state.demoTimer);
        state.demoTimer = null;
      }
    }

    function initCharStatesForWord(chars) {
      return chars.map((ch) => ({
        char: ch,
        strokeData: strokesMap[ch] || null,
        totalStrokes: strokesMap[ch] ? strokesMap[ch].strokes.length : 0,
        completedCount: 0,
        missCount: 0,
        showHint: false,
        demoActiveStrokeIdx: null,
        freehandStrokes: [],
        checkResult: null // null | { passed: boolean, score: number }
      }));
    }

    function resetFeedbackForCurrentMode() {
      const firstTotal = state.charStates[0] ? state.charStates[0].totalStrokes : 0;
      if (state.studyMode === "trace") {
        state.feedbackMsg = `Tập viết có mẫu: Hãy viết chữ "${state.chars[0]}" từ nét 1/${firstTotal} (viết đúng nét sẽ tự khớp chữ chuẩn).`;
      } else {
        state.feedbackMsg = `Tự viết nhớ từ: Hãy tự viết đầy đủ ${state.chars.length} chữ Hán vào ô trống rồi bấm "Kiểm tra từ".`;
      }
      state.feedbackTone = "neutral";
    }

    function selectWord(word, shouldRender) {
      if (!word) return;
      stopDemoAnimation();
      const isSame = state.selectedWord && state.selectedWord.id === word.id;
      state.selectedWord = word;
      if (!isSame) {
        state.chars = extractHanziChars(word);
        state.activeCharIndex = 0;
        state.charStates = initCharStatesForWord(state.chars);
        state.showAnswerCompare = false;
        state.showPinyinHint = false;
        state.wordChecked = false;
        state.wordPassed = false;
        resetFeedbackForCurrentMode();
      }
      if (shouldRender !== false) {
        renderWordListSidebar();
        renderWritingStage();
      }
    }

    function updateFilteredWords(preferredWordId) {
      const q = state.search.trim().toLowerCase();
      const qPlain = HSKHub.vocabulary.stripPinyinTones(q);

      state.filteredWords = writableVocab.filter((w) => {
        if (state.lesson !== "ALL" && !(w.appearInLessons || [w.lessonId]).includes(state.lesson)) return false;
        if (q) {
          const hit =
            w.hanzi.toLowerCase().includes(q) ||
            HSKHub.vocabulary.stripPinyinTones(w.pinyin).includes(qPlain) ||
            w.meaningVi.toLowerCase().includes(q) ||
            HSKHub.vocabulary.stripPinyinTones(w.meaningVi).includes(qPlain);
          if (!hit) return false;
        }
        return true;
      });

      let target = null;
      if (preferredWordId) {
        target = writableVocab.find((w) => w.id === preferredWordId);
        if (target && !state.filteredWords.includes(target)) {
          state.lesson = target.lessonId;
          state.filteredWords = writableVocab.filter((w) => w.appearInLessons.includes(state.lesson));
        }
      }
      if (!target) {
        target =
          state.filteredWords.find((w) => state.selectedWord && w.id === state.selectedWord.id) ||
          state.filteredWords[0] ||
          writableVocab[0];
      }
      selectWord(target, false);
    }

    container.innerHTML = `
      <div class="module-page">
        <div class="module-banner">
          <div>
            <h2 class="module-banner-title">
              <span>Luyện viết Hán tự</span>
              <span class="module-banner-zh">笔顺与默写</span>
            </h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              <strong>Tập viết có mẫu:</strong> chấm đúng bút thuận & tự khớp từng nét chữ Khải thư.
              <strong>Tự viết nhớ từ:</strong> tự tay viết cả từ theo nghĩa rồi bấm kiểm tra đúng từ.
            </p>
          </div>
        </div>

        <div class="writing-layout">
          <aside class="book-card writing-sidebar-card" style="padding: var(--space-4); display:flex; flex-direction:column; gap:var(--space-3);">
            <div class="writing-filter-row" style="display:flex; flex-direction:column; gap:var(--space-2);">
              <select id="wr-lesson-select" class="select-control" aria-label="Chọn bài học luyện viết">
                <option value="ALL" ${state.lesson === "ALL" ? "selected" : ""}>Tất cả ${HSKHub.state.lessons.length} bài</option>
                ${HSKHub.state.lessons
                  .map(
                    (l) =>
                      `<option value="${l.id}" ${state.lesson === l.id ? "selected" : ""}>Bài ${l.number}: ${escapeHtml(l.titleZh)}</option>`
                  )
                  .join("")}
              </select>

              <input type="search" id="wr-search-input" class="input-control" placeholder="Tìm nhanh từ cần viết..." aria-label="Tìm từ luyện viết" />
            </div>

            <div class="writing-word-list" id="wr-word-list" role="listbox" aria-label="Danh sách từ vựng luyện viết"></div>
          </aside>

          <div class="book-card writing-stage-card" id="wr-stage"></div>
        </div>

        <section class="book-card" id="wr-saved-section" style="display:none;"></section>
      </div>
    `;

    const lessonSelect = container.querySelector("#wr-lesson-select");
    const searchInput = container.querySelector("#wr-search-input");
    const wordListEl = container.querySelector("#wr-word-list");
    const stageEl = container.querySelector("#wr-stage");
    const savedSectionEl = container.querySelector("#wr-saved-section");

    function renderWordListSidebar() {
      if (state.filteredWords.length === 0) {
        wordListEl.innerHTML = `<p style="font-size:0.86rem; color:var(--text-muted); text-align:center; padding:1rem;">Không có từ khớp tìm kiếm.</p>`;
        return;
      }
      wordListEl.innerHTML = state.filteredWords
        .map((w) => {
          const selected = state.selectedWord && state.selectedWord.id === w.id;
          const hideHanzi = state.studyMode === "recall";
          const pinyinFormatted = HSKHub.utils.formatPinyinHtml
            ? HSKHub.utils.formatPinyinHtml(w.pinyin)
            : escapeHtml(w.pinyin);
          return `
            <button type="button" class="writing-word-item ${selected ? "is-selected" : ""}" data-pick-word="${w.id}">
              <div>
                <div style="font-weight:700; font-family:${hideHanzi ? "inherit" : "var(--font-serif-zh)"}; font-size:${hideHanzi ? "0.92rem" : "1.12rem"};">
                  ${hideHanzi ? escapeHtml(w.meaningVi) : escapeHtml(w.hanzi)}
                </div>
                <div style="font-size:0.78rem; color:var(--text-secondary);">
                  ${hideHanzi ? escapeHtml(w.posLabelVi) : `${pinyinFormatted} · ${escapeHtml(w.meaningVi)}`}
                </div>
              </div>
              <span class="badge badge-bronze">${extractHanziChars(w).length} chữ</span>
            </button>
          `;
        })
        .join("");

      wordListEl.querySelectorAll("[data-pick-word]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const wid = btn.getAttribute("data-pick-word");
          const found = writableVocab.find((v) => v.id === wid);
          if (found) selectWord(found, true);
        });
      });
      const activeChip = wordListEl.querySelector(".writing-word-item.is-selected");
      if (activeChip && typeof activeChip.scrollIntoView === "function" && window.innerWidth <= 960) {
        activeChip.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
      }
    }

    function computeRowBoxSize(charCount) {
      const vw = Math.min(window.innerWidth || 375, 1100);
      const stageInner = stageEl && stageEl.clientWidth ? stageEl.clientWidth - 32 : vw - 56;
      const avail = Math.max(250, stageInner);
      if (vw <= 560) {
        if (charCount === 1) return Math.min(248, avail - 8);
        if (charCount === 2) return Math.max(118, Math.min(156, Math.floor((avail - 20) / 2)));
        return Math.max(100, Math.min(132, Math.floor((avail - 28) / Math.min(charCount, 3))));
      }
      return charCount === 1 ? 260 : charCount <= 3 ? 196 : 164;
    }

    function updateFeedbackBannerDom() {
      const banner = stageEl.querySelector("#wr-feedback-bar");
      if (!banner) return;
      const colors = {
        neutral: { bg: "var(--bg-app)", border: "var(--border-strong)", text: "var(--text-secondary)" },
        success: { bg: "var(--status-success-bg)", border: "var(--status-success)", text: "var(--status-success)" },
        error: { bg: "var(--accent-primary-soft)", border: "var(--accent-primary)", text: "var(--accent-primary)" }
      };
      const c = colors[state.feedbackTone] || colors.neutral;
      banner.style.backgroundColor = c.bg;
      banner.style.borderColor = c.border;
      banner.style.color = c.text;
      banner.textContent = state.feedbackMsg;
    }

    function renderWritingStage() {
      const word = state.selectedWord;
      if (!word) return;

      const idxInList = state.filteredWords.findIndex((w) => w.id === word.id);
      const isRecall = state.studyMode === "recall";
      const isTraceGuided = !isRecall;
      const showGuide = !isRecall || state.showAnswerCompare;
      const pinyinHtml = HSKHub.utils.formatPinyinHtml
        ? HSKHub.utils.formatPinyinHtml(word.pinyin)
        : escapeHtml(word.pinyin);

      stageEl.innerHTML = `
        <!-- THANH CHỌN 2 CHẾ ĐỘ HỌC & 2 BỐ CỤC Ô -->
        <div class="writing-toolbar">
          <div style="display:flex; gap:6px; flex-wrap:wrap;" role="group" aria-label="Chế độ luyện viết">
            <button type="button" class="btn ${!isRecall ? "btn-primary" : "btn-secondary"} btn-sm" id="wr-mode-trace">
              Tập viết có mẫu
            </button>
            <button type="button" class="btn ${isRecall ? "btn-primary" : "btn-secondary"} btn-sm" id="wr-mode-recall">
              Tự viết nhớ từ
            </button>
          </div>

          <div style="display:flex; gap:6px; flex-wrap:wrap;" role="group" aria-label="Kiểu bố cục ô viết">
            <button type="button" class="btn ${state.layoutMode === "both_row" ? "btn-bronze" : "btn-secondary"} btn-sm" id="wr-layout-row">
              Cả từ
            </button>
            <button type="button" class="btn ${state.layoutMode === "single_focus" ? "btn-bronze" : "btn-secondary"} btn-sm" id="wr-layout-single">
              1 Ô lớn
            </button>
          </div>
        </div>

        <!-- THÔNG TIN TỪ ĐANG LUYỆN VIẾT -->
        <div class="writing-prompt-banner">
          <div>
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span class="seal-tag">Bài ${HSKHub.utils.getLessonNumber(word.lessonId)}</span>
              <span class="badge badge-bronze">${escapeHtml(word.posLabelVi)}</span>
              ${
                !isRecall || state.showAnswerCompare || state.wordPassed
                  ? `<span style="font-family:var(--font-serif-zh); font-size:1.8rem; font-weight:700; margin-left:4px;">${escapeHtml(word.hanzi)}</span>`
                  : `<span class="badge badge-cinnabar">Hãy tự viết ${state.chars.length} chữ Hán của từ này</span>`
              }
            </div>

            <div style="font-size:1.12rem; font-weight:700; margin-top:4px;">
              Nghĩa: ${escapeHtml(word.meaningVi)}
            </div>

            <div style="font-size:0.98rem; font-weight:600; margin-top:2px;">
              ${
                !isRecall || state.showPinyinHint || state.showAnswerCompare || state.wordPassed
                  ? `Pinyin: ${pinyinHtml}`
                  : `<button type="button" class="goal-pill" id="wr-reveal-pinyin">Hiện gợi ý Pinyin</button>`
              }
            </div>
          </div>

          <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="wr-speak-btn">Phát âm</button>
            ${
              isTraceGuided
                ? `<button type="button" class="btn btn-bronze btn-sm" id="wr-hint-stroke-btn">Gợi ý 1 nét</button>
                   <button type="button" class="btn btn-secondary btn-sm" id="wr-demo-anim-btn">Xem mẫu bút thuận</button>`
                : `<button type="button" class="btn btn-primary btn-sm" id="wr-check-word-btn">✓ Kiểm tra từ</button>
                   <button type="button" class="btn ${state.showAnswerCompare ? "btn-bronze" : "btn-secondary"} btn-sm" id="wr-compare-btn">
                    ${state.showAnswerCompare ? "Ẩn đáp án mẫu" : "Xem đáp án mẫu"}
                   </button>`
            }
          </div>
        </div>

        <!-- THANH PHẢN HỒI TRẠNG THÁI -->
        <div id="wr-feedback-bar" role="status" aria-live="polite" style="padding:0.55rem 0.9rem; border-radius:var(--radius-md); border:1px solid var(--border-strong); font-size:0.88rem; font-weight:600; text-align:center;"></div>

        <!-- THANH CHUYỂN TỪNG CHỮ (KHI Ở CHẾ ĐỘ 1 Ô LỚN) -->
        ${
          state.layoutMode === "single_focus" && state.chars.length > 1
            ? `<div class="char-stepper-tabs" role="tablist" aria-label="Chọn chữ Hán trong từ">
                ${state.charStates
                  .map((cs, idx) => {
                    let mark = "";
                    if (isTraceGuided && cs.totalStrokes > 0 && cs.completedCount >= cs.totalStrokes) mark = " ✓";
                    if (isRecall && cs.checkResult) mark = cs.checkResult.passed ? " ✓" : " ✗";
                    const label =
                      !isRecall || state.showAnswerCompare || state.wordPassed
                        ? `${idx + 1}. ${cs.char}${mark}`
                        : `Ô ${idx + 1}/${state.chars.length}${mark}`;
                    return `<button type="button" class="char-step-btn ${state.activeCharIndex === idx ? "is-active" : ""}" data-step-char="${idx}">${escapeHtml(label)}</button>`;
                  })
                  .join("")}
               </div>`
            : ""
        }

        <!-- CÁC Ô MỄ TỰ CÁCH -->
        <div class="canvas-boxes-row" id="wr-canvas-row"></div>

        <!-- CÔNG CỤ MỰC, LÙI NÉT, XÓA, LƯU -->
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; padding-top:0.5rem; border-top:1px solid var(--border-subtle);">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="font-size:0.82rem; color:var(--text-muted);">Màu mực:</span>
            <button type="button" class="goal-pill ${state.brushColor === "ink" ? "is-active" : ""}" data-brush-color="ink">Đen mực</button>
            <button type="button" class="goal-pill ${state.brushColor === "cinnabar" ? "is-active" : ""}" data-brush-color="cinnabar">Đỏ son</button>
          </div>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="wr-undo-btn">Lùi 1 nét</button>
            <button type="button" class="btn btn-secondary btn-sm" id="wr-clear-btn">Viết lại từ đầu</button>
            ${
              isRecall
                ? `<button type="button" class="btn btn-primary btn-sm" id="wr-check-word-bottom-btn">✓ Kiểm tra từ vừa viết</button>`
                : ""
            }
            <button type="button" class="btn btn-bronze btn-sm" id="wr-save-btn">Lưu ảnh chữ viết</button>
          </div>
        </div>

        <div class="writing-nav-footer" style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="wr-prev-word" ${idxInList <= 0 ? "disabled" : ""}>← Từ trước</button>
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <span style="font-size:0.84rem; color:var(--text-muted);">Từ ${idxInList >= 0 ? idxInList + 1 : 1} / ${state.filteredWords.length}</span>
            <button type="button" class="btn btn-bronze btn-sm" id="wr-random-word" title="Chọn ngẫu nhiên 1 từ bất kỳ để luyện viết">Ngẫu nhiên</button>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="wr-next-word" ${idxInList >= state.filteredWords.length - 1 ? "disabled" : ""}>Từ tiếp →</button>
        </div>
      `;

      updateFeedbackBannerDom();

      const canvasRow = stageEl.querySelector("#wr-canvas-row");
      const indicesToRender =
        state.layoutMode === "single_focus" ? [state.activeCharIndex] : state.chars.map((_, i) => i);

      const stageAvail = stageEl && stageEl.clientWidth ? stageEl.clientWidth - 32 : (window.innerWidth || 375) - 64;
      const boxSize =
        state.layoutMode === "single_focus"
          ? Math.min(300, Math.max(216, stageAvail - 8))
          : computeRowBoxSize(state.chars.length);

      const redrawCallbacks = {};

      indicesToRender.forEach((charIdx) => {
        const cs = state.charStates[charIdx];
        const unit = document.createElement("div");
        unit.className = "canvas-char-unit";

        const wrapper = document.createElement("div");
        wrapper.className = "mizige-wrapper";

        const caption = document.createElement("span");
        caption.style.fontSize = "0.8rem";
        caption.style.fontWeight = "600";

        const canvas = document.createElement("canvas");
        canvas.className = "mizige-canvas";
        canvas.setAttribute("aria-label", `Ô luyện viết chữ thứ ${charIdx + 1}`);
        wrapper.appendChild(canvas);

        function updateCellStatusStyle() {
          if (isTraceGuided) {
            const done = cs.totalStrokes > 0 && cs.completedCount >= cs.totalStrokes;
            wrapper.style.borderColor = done ? "var(--status-success)" : "var(--accent-primary)";
            caption.style.color = done ? "var(--status-success)" : "var(--text-secondary)";
            caption.textContent = done
              ? `✓ ${cs.char} (${cs.totalStrokes}/${cs.totalStrokes} nét)`
              : `${cs.char} · Nét ${cs.completedCount}/${cs.totalStrokes}`;
          } else {
            // Chế độ Tự viết nhớ từ
            if (cs.checkResult) {
              if (cs.checkResult.passed) {
                wrapper.style.borderColor = "var(--status-success)";
                caption.style.color = "var(--status-success)";
                caption.textContent = `✓ Đúng chữ ${cs.char}`;
              } else {
                wrapper.style.borderColor = "var(--accent-primary)";
                caption.style.color = "var(--accent-primary)";
                caption.textContent =
                  cs.checkResult.reason === "empty"
                    ? `✗ Ô ${charIdx + 1} chưa viết`
                    : `✗ Chưa khớp chữ "${cs.char}"`;
              }
            } else {
              wrapper.style.borderColor = "var(--accent-primary)";
              caption.style.color = "var(--text-secondary)";
              caption.textContent =
                state.showAnswerCompare
                  ? `Ô ${charIdx + 1}: ${cs.char}`
                  : `Ô chữ ${charIdx + 1}/${state.chars.length}${cs.freehandStrokes.length > 0 ? ` (${cs.freehandStrokes.length} nét)` : ""}`;
            }
          }
        }

        let livePoints = null;
        let rejectedPoints = null;
        let morphState = null;

        function redrawCell() {
          updateCellStatusStyle();
          const showCellCompare =
            isRecall && (state.showAnswerCompare || (cs.checkResult && !cs.checkResult.passed));
          renderMizigeCell(canvas, boxSize, {
            char: cs.char,
            strokeData: cs.strokeData,
            showGuideChar: isTraceGuided ? true : showCellCompare,
            isCompareOverlay: showCellCompare,
            isTraceGuided: isTraceGuided && Boolean(cs.strokeData),
            completedCount: cs.completedCount,
            hintStrokeIdx: isTraceGuided && cs.showHint ? cs.completedCount : null,
            demoActiveStrokeIdx: cs.demoActiveStrokeIdx,
            morphState,
            rejectedPoints,
            livePoints,
            freehandStrokes: cs.freehandStrokes,
            brushColor: state.brushColor,
            brushWidthRatio: state.brushWidthRatio
          });
        }

        redrawCallbacks[charIdx] = redrawCell;
        redrawCell();

        let isDrawing = false;
        let activePtr = null;

        function normPt(e) {
          const rect = canvas.getBoundingClientRect();
          return {
            x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
          };
        }

        canvas.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.preventDefault();
          stopDemoAnimation();
          cs.demoActiveStrokeIdx = null;
          state.activeCharIndex = charIdx;

          if (isTraceGuided && cs.strokeData && cs.completedCount >= cs.totalStrokes) {
            state.feedbackMsg = `Chữ "${cs.char}" đã hoàn thành đủ ${cs.totalStrokes} nét!`;
            state.feedbackTone = "success";
            updateFeedbackBannerDom();
            return;
          }

          // Ở chế độ Tự viết: nếu người học viết tiếp sau khi vừa bấm Kiểm tra thì xóa nhãn kết quả cũ để họ sửa tự nhiên
          if (isRecall && cs.checkResult) {
            cs.checkResult = null;
            state.wordChecked = false;
            state.wordPassed = false;
          }

          isDrawing = true;
          activePtr = e.pointerId;
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch (_) {}

          const p0 = normPt(e);
          if (isTraceGuided && cs.strokeData) {
            livePoints = [p0];
          } else {
            cs.freehandStrokes.push({
              color: state.brushColor,
              widthRatio: state.brushWidthRatio,
              points: [p0]
            });
          }
          redrawCell();
        });

        canvas.addEventListener("pointermove", (e) => {
          if (!isDrawing || e.pointerId !== activePtr) return;
          e.preventDefault();
          const pt = normPt(e);

          if (isTraceGuided && cs.strokeData && livePoints) {
            const prev = livePoints[livePoints.length - 1];
            if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.004) {
              livePoints.push(pt);
              redrawCell();
            }
          } else if (cs.freehandStrokes.length > 0) {
            const cur = cs.freehandStrokes[cs.freehandStrokes.length - 1].points;
            const prev = cur[cur.length - 1];
            if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.004) {
              cur.push(pt);
              redrawCell();
            }
          }
        });

        function handleStrokeEnd(e) {
          if (!isDrawing || (activePtr !== null && e.pointerId !== activePtr)) return;
          isDrawing = false;
          activePtr = null;
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch (_) {}

          // Ở chế độ Tự viết nhớ từ: KHÔNG bắt bẻ từng nét giữa chừng, giữ nguyên nét vừa vẽ
          if (!isTraceGuided || !cs.strokeData) {
            redrawCell();
            return;
          }

          const drawn = livePoints ? livePoints.slice() : [];
          livePoints = null;

          const strokeIdx = cs.completedCount;
          const check = evaluateGuidedStroke(drawn, cs.strokeData, strokeIdx);

          if (check.valid) {
            cs.missCount = 0;
            cs.showHint = false;
            const startTs = performance.now();
            const duration = 155;

            function stepMorph(now) {
              const t = Math.min(1, (now - startTs) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              morphState = {
                strokeIdx,
                userRes: check.userResampled,
                targetRes: check.targetResampled,
                progress: eased
              };
              redrawCell();

              if (t < 1) {
                requestAnimationFrame(stepMorph);
              } else {
                morphState = null;
                cs.completedCount++;
                redrawCell();
                onGuidedStrokeSuccess(charIdx);
              }
            }
            requestAnimationFrame(stepMorph);
          } else {
            if (check.reason !== "too_short") {
              cs.missCount++;
              if (cs.missCount >= 2) cs.showHint = true;
            }
            state.feedbackMsg = check.message + (cs.showHint ? " (Đã bật mũi tên gợi ý nét đúng)" : "");
            state.feedbackTone = "error";
            updateFeedbackBannerDom();

            rejectedPoints = drawn;
            redrawCell();
            setTimeout(() => {
              rejectedPoints = null;
              redrawCell();
            }, 260);
          }
        }

        canvas.addEventListener("pointerup", handleStrokeEnd);
        canvas.addEventListener("pointercancel", handleStrokeEnd);

        unit.appendChild(wrapper);
        unit.appendChild(caption);
        canvasRow.appendChild(unit);
      });

      function onGuidedStrokeSuccess(charIdx) {
        const cs = state.charStates[charIdx];
        if (cs.completedCount < cs.totalStrokes) {
          state.feedbackMsg = `✓ Chuẩn nét ${cs.completedCount}/${cs.totalStrokes}! Viết tiếp nét ${cs.completedCount + 1} nào.`;
          state.feedbackTone = "success";
          updateFeedbackBannerDom();
          return;
        }

        const allCharsDone = state.charStates.every((c) => c.totalStrokes > 0 && c.completedCount >= c.totalStrokes);
        if (allCharsDone) {
          HSKHub.storage.recordStudyActivity("word", 1);
          HSKHub.utils.refreshTopbarStreak();
          HSKHub.speak(word.hanzi);
          state.feedbackMsg = `Tuyệt vời! Bạn đã tập viết hoàn chỉnh từ "${word.hanzi}" (${word.pinyin}) đúng chuẩn bút thuận!`;
          state.feedbackTone = "success";
          updateFeedbackBannerDom();
          if (state.layoutMode === "single_focus" && state.chars.length > 1) {
            renderWritingStage();
          }
        } else {
          const nextIdx = state.charStates.findIndex((c) => c.completedCount < c.totalStrokes);
          if (nextIdx !== -1) {
            state.activeCharIndex = nextIdx;
            const nextCs = state.charStates[nextIdx];
            state.feedbackMsg = `✓ Đã xong chữ "${cs.char}"! Viết tiếp chữ "${nextCs.char}" (Nét 1/${nextCs.totalStrokes}).`;
            state.feedbackTone = "success";
            updateFeedbackBannerDom();
            setTimeout(() => {
              renderWritingStage();
            }, state.layoutMode === "single_focus" ? 450 : 80);
          }
        }
      }

      /** [Chế độ Tự viết nhớ từ] Chấm tổng thể cả từ khi người học bấm "Kiểm tra từ" */
      function verifySelfWrittenWord() {
        const anyWritten = state.charStates.some((cs) => cs.freehandStrokes.length > 0);
        if (!anyWritten) {
          state.feedbackMsg = "Bạn chưa viết chữ nào vào ô. Hãy viết từ rồi bấm Kiểm tra nhé!";
          state.feedbackTone = "error";
          updateFeedbackBannerDom();
          return;
        }

        let allPassed = true;
        const failedIndices = [];

        state.charStates.forEach((cs, idx) => {
          const res = evaluateWholeCharacterShape(cs.freehandStrokes, cs.strokeData);
          cs.checkResult = res;
          if (!res.passed) {
            allPassed = false;
            failedIndices.push(idx + 1);
          }
        });

        state.wordChecked = true;
        state.wordPassed = allPassed;

        if (allPassed) {
          const prog = HSKHub.storage.recordVocabAnswer(word.id, true);
          HSKHub.utils.refreshTopbarStreak();
          HSKHub.speak(word.hanzi);
          state.feedbackMsg = `✓ Chính xác! Bạn đã tự viết đúng từ "${word.hanzi}" (${word.pinyin}) · Tiến độ nhớ từ: ${prog.correctStreak}/3.`;
          state.feedbackTone = "success";
        } else {
          state.feedbackMsg = `✗ Chưa đúng hoàn toàn từ "${word.hanzi}" (Ô ${failedIndices.join(", ")} chưa khớp). Đã hiện bóng chữ đỏ mờ ở ô sai để bạn đối chiếu!`;
          state.feedbackTone = "error";
        }

        renderWritingStage();
      }

      // Gắn sự kiện các nút điều khiển
      stageEl.querySelector("#wr-mode-trace").addEventListener("click", () => {
        stopDemoAnimation();
        state.studyMode = "trace";
        state.showAnswerCompare = false;
        state.wordChecked = false;
        state.wordPassed = false;
        resetFeedbackForCurrentMode();
        renderWordListSidebar();
        renderWritingStage();
      });

      stageEl.querySelector("#wr-mode-recall").addEventListener("click", () => {
        stopDemoAnimation();
        state.studyMode = "recall";
        state.showAnswerCompare = false;
        state.showPinyinHint = false;
        state.wordChecked = false;
        state.wordPassed = false;
        state.charStates.forEach((cs) => {
          cs.checkResult = null;
        });
        resetFeedbackForCurrentMode();
        renderWordListSidebar();
        renderWritingStage();
      });

      stageEl.querySelector("#wr-layout-row").addEventListener("click", () => {
        state.layoutMode = "both_row";
        renderWritingStage();
      });

      stageEl.querySelector("#wr-layout-single").addEventListener("click", () => {
        state.layoutMode = "single_focus";
        renderWritingStage();
      });

      const spkBtn = stageEl.querySelector("#wr-speak-btn");
      spkBtn.addEventListener("click", () => HSKHub.speak(word.hanzi, spkBtn));

      const checkTopBtn = stageEl.querySelector("#wr-check-word-btn");
      if (checkTopBtn) checkTopBtn.addEventListener("click", verifySelfWrittenWord);

      const checkBottomBtn = stageEl.querySelector("#wr-check-word-bottom-btn");
      if (checkBottomBtn) checkBottomBtn.addEventListener("click", verifySelfWrittenWord);

      const hintBtn = stageEl.querySelector("#wr-hint-stroke-btn");
      if (hintBtn) {
        hintBtn.addEventListener("click", () => {
          const cs = state.charStates[state.activeCharIndex];
          if (!cs || !cs.strokeData) return;
          if (cs.completedCount >= cs.totalStrokes) {
            HSKHub.utils.showToast("Chữ này đã hoàn thành đủ tất cả các nét!");
            return;
          }
          cs.showHint = true;
          state.feedbackMsg = `Gợi ý nét ${cs.completedCount + 1}/${cs.totalStrokes}: Đặt bút ở chấm tròn xanh và kéo theo hướng mũi tên!`;
          state.feedbackTone = "neutral";
          updateFeedbackBannerDom();
          if (redrawCallbacks[state.activeCharIndex]) redrawCallbacks[state.activeCharIndex]();
        });
      }

      const demoBtn = stageEl.querySelector("#wr-demo-anim-btn");
      if (demoBtn) {
        demoBtn.addEventListener("click", () => {
          stopDemoAnimation();
          const idx = state.activeCharIndex;
          const cs = state.charStates[idx];
          if (!cs || !cs.strokeData) return;

          const savedDone = cs.completedCount;
          cs.completedCount = 0;
          cs.showHint = false;
          let step = 0;

          state.feedbackMsg = `Đang biểu diễn mẫu bút thuận chữ "${cs.char}" (${cs.totalStrokes} nét)...`;
          state.feedbackTone = "neutral";
          updateFeedbackBannerDom();

          cs.demoActiveStrokeIdx = 0;
          if (redrawCallbacks[idx]) redrawCallbacks[idx]();

          state.demoTimer = setInterval(() => {
            step++;
            if (step < cs.totalStrokes) {
              cs.completedCount = step;
              cs.demoActiveStrokeIdx = step;
              if (redrawCallbacks[idx]) redrawCallbacks[idx]();
            } else {
              stopDemoAnimation();
              cs.demoActiveStrokeIdx = null;
              cs.completedCount = savedDone;
              state.feedbackMsg = `Đã biểu diễn xong ${cs.totalStrokes} nét! Giờ bạn hãy viết theo nhé.`;
              updateFeedbackBannerDom();
              if (redrawCallbacks[idx]) redrawCallbacks[idx]();
            }
          }, 520);
        });
      }

      const pyBtn = stageEl.querySelector("#wr-reveal-pinyin");
      if (pyBtn) {
        pyBtn.addEventListener("click", () => {
          state.showPinyinHint = true;
          renderWritingStage();
        });
      }

      const cmpBtn = stageEl.querySelector("#wr-compare-btn");
      if (cmpBtn) {
        cmpBtn.addEventListener("click", () => {
          state.showAnswerCompare = !state.showAnswerCompare;
          renderWritingStage();
        });
      }

      stageEl.querySelectorAll("[data-step-char]").forEach((btn) => {
        btn.addEventListener("click", () => {
          stopDemoAnimation();
          state.activeCharIndex = Number(btn.getAttribute("data-step-char"));
          renderWritingStage();
        });
      });

      stageEl.querySelectorAll("[data-brush-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.brushColor = btn.getAttribute("data-brush-color");
          renderWritingStage();
        });
      });

      stageEl.querySelector("#wr-undo-btn").addEventListener("click", () => {
        stopDemoAnimation();
        const cs = state.charStates[state.activeCharIndex];
        if (!cs) return;
        if (isTraceGuided && cs.strokeData) {
          if (cs.completedCount > 0) {
            cs.completedCount--;
            cs.showHint = false;
            state.feedbackMsg = `Đã lùi về nét ${cs.completedCount + 1}/${cs.totalStrokes}.`;
            state.feedbackTone = "neutral";
          }
        } else {
          let targetCs = cs;
          if (targetCs.freehandStrokes.length === 0) {
            for (let i = state.charStates.length - 1; i >= 0; i--) {
              if (state.charStates[i].freehandStrokes.length > 0) {
                targetCs = state.charStates[i];
                break;
              }
            }
          }
          if (targetCs.freehandStrokes.length > 0) {
            targetCs.freehandStrokes.pop();
            targetCs.checkResult = null;
            state.wordPassed = false;
          }
        }
        renderWritingStage();
      });

      stageEl.querySelector("#wr-clear-btn").addEventListener("click", () => {
        stopDemoAnimation();
        if (state.layoutMode === "single_focus") {
          const cs = state.charStates[state.activeCharIndex];
          if (isTraceGuided) {
            cs.completedCount = 0;
            cs.missCount = 0;
            cs.showHint = false;
          } else {
            cs.freehandStrokes = [];
            cs.checkResult = null;
            state.wordPassed = false;
          }
        } else {
          state.charStates = initCharStatesForWord(state.chars);
          state.activeCharIndex = 0;
          state.wordChecked = false;
          state.wordPassed = false;
        }
        resetFeedbackForCurrentMode();
        renderWritingStage();
      });

      stageEl.querySelector("#wr-save-btn").addEventListener("click", () => {
        const hasAnyContent = state.charStates.some(
          (c) => (isTraceGuided ? c.completedCount > 0 : c.freehandStrokes.length > 0)
        );
        if (!hasAnyContent) {
          HSKHub.utils.showToast("Hãy viết chữ trước khi lưu ảnh nhé!");
          return;
        }

        const cell = 156;
        const composite = document.createElement("canvas");
        composite.width = cell * state.chars.length;
        composite.height = cell;
        const cctx = composite.getContext("2d");

        state.charStates.forEach((cs, idx) => {
          const temp = document.createElement("canvas");
          renderMizigeCell(temp, cell, {
            char: cs.char,
            strokeData: cs.strokeData,
            showGuideChar: false,
            isTraceGuided: isTraceGuided && Boolean(cs.strokeData),
            completedCount: cs.completedCount,
            freehandStrokes: cs.freehandStrokes,
            brushColor: state.brushColor,
            brushWidthRatio: state.brushWidthRatio,
            exportLight: true
          });
          cctx.drawImage(temp, 0, 0, temp.width, temp.height, idx * cell, 0, cell, cell);
        });

        saveWritingSnapshot({
          id: "W_" + Date.now(),
          wordId: word.id,
          hanzi: word.hanzi,
          pinyin: word.pinyin,
          dataUrl: composite.toDataURL("image/png"),
          savedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
        });

        HSKHub.utils.showToast(`Đã lưu ảnh chữ viết "${word.hanzi}"!`);
        renderSavedGallery();
      });

      stageEl.querySelector("#wr-prev-word").addEventListener("click", () => {
        if (idxInList > 0) selectWord(state.filteredWords[idxInList - 1], true);
      });
      const rndBtn = stageEl.querySelector("#wr-random-word");
      if (rndBtn) {
        rndBtn.addEventListener("click", () => {
          if (state.filteredWords.length <= 1) return;
          const others = state.filteredWords.filter((w) => w.id !== word.id);
          const picked = others[Math.floor(Math.random() * others.length)];
          if (picked) selectWord(picked, true);
        });
      }
      stageEl.querySelector("#wr-next-word").addEventListener("click", () => {
        if (idxInList < state.filteredWords.length - 1) selectWord(state.filteredWords[idxInList + 1], true);
      });
    }

    function renderSavedGallery() {
      const items = loadSavedWritings();
      if (items.length === 0) {
        savedSectionEl.style.display = "none";
        return;
      }
      savedSectionEl.style.display = "block";
      savedSectionEl.innerHTML = `
        <div class="section-header">
          <div class="section-title-group">
            <h3 class="section-title">Bài viết đã lưu tạm gần đây</h3>
            <span class="section-title-zh">书写记录</span>
          </div>
          <span class="badge badge-bronze">${items.length} bản lưu</span>
        </div>
        <div class="saved-writings-grid">
          ${items
            .map(
              (it) => `
            <div class="saved-writing-card">
              <img src="${it.dataUrl}" alt="Chữ viết ${escapeHtml(it.hanzi)}" />
              <div>
                <strong style="font-family:var(--font-serif-zh); font-size:1.05rem;">${escapeHtml(it.hanzi)}</strong>
                <div style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(it.pinyin)} · ${escapeHtml(it.savedAt)}</div>
              </div>
              <div style="display:flex; gap:6px;">
                <a href="${it.dataUrl}" download="hanzi-${escapeHtml(it.hanzi)}.png" class="goal-pill" style="text-decoration:none;">Tải ảnh</a>
                <button type="button" class="goal-pill" data-del-writing="${it.id}">Xóa</button>
              </div>
            </div>`
            )
            .join("")}
        </div>
      `;
      savedSectionEl.querySelectorAll("[data-del-writing]").forEach((btn) => {
        btn.addEventListener("click", () => {
          deleteWritingSnapshot(btn.getAttribute("data-del-writing"));
          renderSavedGallery();
        });
      });
    }

    lessonSelect.addEventListener("change", () => {
      state.lesson = lessonSelect.value;
      const course = HSKHub.utils.getActiveCourse();
      HSKHub.storage.setLastActiveLesson(state.lesson, course.id);
      if (HSKHub.utils.refreshCourseAndLessonChrome) HSKHub.utils.refreshCourseAndLessonChrome();
      updateFilteredWords(null);
      renderWordListSidebar();
      renderWritingStage();
    });

    searchInput.addEventListener("input", () => {
      state.search = searchInput.value;
      updateFilteredWords(null);
      renderWordListSidebar();
      renderWritingStage();
    });

    updateFilteredWords(query && query.word ? query.word : null);
    renderWordListSidebar();
    renderWritingStage();
    renderSavedGallery();
  }

  HSKHub.writing = {
    renderWritingPage,
    ensureStrokesLoaded,
    resetStrokesCache
  };
})(window);
