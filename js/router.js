/* ==========================================================================
   ROUTER.JS – Bộ điều hướng SPA bằng Hash (#/dashboard, #/vocabulary?lesson=L02)
   Hoạt động 100% tĩnh trên GitHub Pages mà không cần cấu hình máy chủ.
   ========================================================================== */

(function (window) {
  "use strict";

  const routes = {};
  let currentRoute = { path: "/dashboard", query: {} };

  /** Phân tích chuỗi location.hash thành { path, query } */
  function parseHash(hashStr) {
    const raw = (hashStr || "#/dashboard").replace(/^#/, "");
    const [pathPart, queryPart] = raw.split("?");
    const cleanPath = pathPart && pathPart.startsWith("/") ? pathPart : "/dashboard";

    const query = {};
    if (queryPart) {
      const params = new URLSearchParams(queryPart);
      params.forEach((val, key) => {
        query[key] = val;
      });
    }
    return { path: cleanPath, query };
  }

  /** Đăng ký hàm hiển thị (handler) cho một đường dẫn */
  function register(path, meta, renderFn) {
    routes[path] = {
      path,
      titleVi: meta.titleVi,
      titleZh: meta.titleZh,
      render: renderFn
    };
  }

  /** Chuyển trang bằng mã JavaScript */
  function navigate(hashTarget) {
    window.location.hash = hashTarget.startsWith("#") ? hashTarget : "#" + hashTarget;
  }

  /** Xử lý mỗi khi URL hash thay đổi */
  function handleRouteChange() {
    const parsed = parseHash(window.location.hash);
    const matched = routes[parsed.path] || routes["/dashboard"];
    if (!matched) return;

    currentRoute = { path: matched.path, query: parsed.query };

    // 1. Cập nhật trạng thái active trên thanh Sidebar và Thanh điều hướng đáy Mobile
    document.querySelectorAll(".nav-link[data-route], .mobile-tab-link[data-route]").forEach((link) => {
      const isMatch = link.getAttribute("data-route") === matched.path;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    // 2. Cập nhật tiêu đề trên thanh Topbar và thẻ <title>
    const titleEl = document.getElementById("topbar-page-title");
    if (titleEl) {
      titleEl.innerHTML = `${matched.titleVi} <span class="topbar-zh-sub">· ${matched.titleZh}</span>`;
    }
    document.title = `${matched.titleVi} – MELODY`;

    // 3. Đóng menu ngăn kéo di động, modal chi tiết từ vựng, popover & dừng đọc hội thoại nếu đang mở
    if (window.HSKHub && typeof window.HSKHub.closeMobileSidebar === "function") {
      window.HSKHub.closeMobileSidebar();
    }
    if (window.HSKHub && window.HSKHub.reading && typeof window.HSKHub.reading.stopSequentialPlayback === "function") {
      window.HSKHub.reading.stopSequentialPlayback();
    }
    if (window.HSKHub && window.HSKHub.pronunciation && typeof window.HSKHub.pronunciation.cleanupActiveCapture === "function") {
      window.HSKHub.pronunciation.cleanupActiveCapture();
    }
    if (window.HSKHub && window.HSKHub.game && typeof window.HSKHub.game.stopActiveGame === "function") {
      window.HSKHub.game.stopActiveGame();
    }
    const pronModal = document.getElementById("pronun-coach-modal");
    if (pronModal) pronModal.classList.remove("is-open");
    if (window.HSKHub && window.HSKHub.utils && typeof window.HSKHub.utils.closeWordPopover === "function") {
      window.HSKHub.utils.closeWordPopover();
    }
    const detailModal = document.getElementById("vocab-detail-modal");
    if (detailModal) detailModal.classList.remove("is-open");

    // 4. Gọi hàm vẽ giao diện của phân hệ tương ứng
    const container = document.getElementById("app-view");
    if (container) {
      matched.render(container, parsed.query);
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  /** Khởi chạy bộ lắng nghe sự kiện hashchange */
  function start() {
    window.addEventListener("hashchange", handleRouteChange);
    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/dashboard");
    }
    handleRouteChange();
  }

  window.HSKHub = window.HSKHub || {};
  window.HSKHub.router = {
    register,
    navigate,
    start,
    getCurrentRoute: () => currentRoute
  };
})(window);
