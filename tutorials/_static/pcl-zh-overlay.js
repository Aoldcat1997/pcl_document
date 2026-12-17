(function () {
  "use strict";

  var STORAGE_KEY = "pcl-docs-lang";
  var PAGE = window.PCL_ZH_PAGE || "";
  var PAGE_ID = PAGE.replace(/\.html$/i, "");

  /* 首页重定向：中文模式下进入原始英文首页时跳到已翻译的双语首页 */
  function getSavedLang() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }
  var INDEX_REDIRECT = window.PCL_ZH_INDEX_REDIRECT || "";
  if (INDEX_REDIRECT && PAGE === "index.html") {
    if (getSavedLang() !== "en") {
      window.location.replace(INDEX_REDIRECT);
      return;
    }
  }

  var STYLE = [
    ".lang-switch{position:fixed;right:22px;bottom:22px;z-index:1000;display:inline-flex;",
    "border:1px solid rgba(0,0,0,.14);border-radius:999px;background:#fff;",
    "box-shadow:0 4px 14px rgba(0,0,0,.14);overflow:hidden;",
    "font:13px/1 -apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif}",
    ".lang-switch button{appearance:none;border:0;background:transparent;color:#4a5568;",
    "padding:9px 16px;cursor:pointer;font-weight:600;letter-spacing:.02em;transition:background .15s,color .15s}",
    ".lang-switch button+button{border-left:1px solid rgba(0,0,0,.10)}",
    ".lang-switch button:hover{background:#f1f5f9}",
    ".lang-switch button.active{background:#2980b9;color:#fff}",
    ".lang-switch button:focus-visible{outline:2px solid #2980b9;outline-offset:-2px}",
    /* 整段为行内代码的内容（如错误日志）按代码块显示，保持预格式化换行 */
    "p > code:only-child,li > code:only-child{display:block;white-space:pre-wrap;background:#f6f8fa;",
    "border:1px solid #e1e4e8;border-radius:6px;padding:10px 12px;font-size:12.5px;",
    "line-height:1.55;overflow-x:auto}",
    /* 代码块横向滚动，不撑破版面 */
    "div.highlight pre{overflow-x:auto}"
  ].join("");

  function norm(s) {
    return (s || "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
  }

  function hasBlockChild(el) {
    var nodes = el.children;
    for (var i = 0; i < nodes.length; i++) {
      var tag = nodes[i].tagName;
      if (/^(DIV|P|UL|OL|TABLE|BLOCKQUOTE|PRE|SECTION|DL|DT|DD|FIGURE|H1|H2|H3|H4|H5|H6|FORM|ARTICLE|ASIDE|HEADER|FOOTER|NAV)$/.test(tag)) {
        return true;
      }
    }
    return false;
  }

  function parseTSV(text) {
    var map = new Map();
    text.split(/\r?\n/).forEach(function (line) {
      if (!line || line.indexOf("# ") === 0) return;
      var i = line.indexOf("\t");
      if (i < 0) return;
      var k = norm(line.slice(0, i));
      var v = line.slice(i + 1).trim();
      if (k && v) map.set(k, v);
    });
    return map;
  }

  var candidates = [];
  var links = [];
  var map = new Map();
  var origTitle = document.title;

  function collectCandidates() {
    if (!document.body) return;
    var selector = "h1,h2,h3,h4,h5,h6,p,dt,dd,li,td,th,figcaption,caption,div.admonition-title";
    document.querySelectorAll(selector).forEach(function (el) {
      if (el.closest("pre, script, style, .lang-switch")) return;
      // 侧边目录的 li 内含 <a>，单独翻译链接文字以保留链接
      if (el.matches(".local-toc li")) return;
      if (hasBlockChild(el)) return;
      var clone = el.cloneNode(true);
      clone.querySelectorAll("a.headerlink").forEach(function (a) { a.remove(); });
      var key = norm(clone.textContent);
      if (!key) return;
      candidates.push({ el: el, key: key, origHTML: el.innerHTML });
    });
    document.querySelectorAll(".local-toc a, .wy-breadcrumbs a").forEach(function (a) {
      var key = norm(a.textContent);
      if (!key) return;
      links.push({ el: a, key: key, origHTML: a.innerHTML });
    });
  }

  function applyLang(lang) {
    var isZh = lang === "zh";
    document.documentElement.lang = isZh ? "zh-CN" : "en";

    var titleZh = map.get("__title__");
    document.title = isZh && titleZh ? titleZh : origTitle;

    candidates.forEach(function (c) {
      var tr = map.get(c.key);
      if (isZh && tr !== undefined) {
        var anchor = c.el.querySelector(":scope > a.headerlink");
        c.el.innerHTML = tr + (anchor ? " " + anchor.outerHTML : "");
        c.el.dataset.pclTranslated = "1";
      } else if (c.el.dataset.pclTranslated) {
        c.el.innerHTML = c.origHTML;
        delete c.el.dataset.pclTranslated;
      }
    });

    links.forEach(function (c) {
      var tr = map.get(c.key);
      if (isZh && tr !== undefined) {
        c.el.innerHTML = tr;
        c.el.dataset.pclTranslated = "1";
      } else if (c.el.dataset.pclTranslated) {
        c.el.innerHTML = c.origHTML;
        delete c.el.dataset.pclTranslated;
      }
    });

    var q = document.querySelector("#rtd-search-form input[name='q']");
    if (q) {
      q.placeholder = isZh ? "搜索文档" : "Search docs";
      q.setAttribute("aria-label", isZh ? "搜索文档" : "Search docs");
    }

    document.querySelectorAll("a[href]").forEach(function (a) {
      var h = a.getAttribute("href");
      if (h === "index.html") {
        a.setAttribute("href", isZh ? "index.zh-CN.html" : "index.html");
      } else if (h === "index.zh-CN.html" && !isZh) {
        a.setAttribute("href", "index.html");
      }
    });

    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      var active = b.dataset.lang === lang;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });

    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
  }

  function injectUI() {
    var style = document.createElement("style");
    style.textContent = STYLE;
    document.head.appendChild(style);

    var box = document.createElement("div");
    box.className = "lang-switch";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "语言切换 / Language");
    box.innerHTML = '<button type="button" data-lang="zh">中文</button><button type="button" data-lang="en">EN</button>';
    document.body.appendChild(box);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-lang]");
      if (b) applyLang(b.dataset.lang);
    });
  }

  function init() {
    injectUI();
    collectCandidates();
    var saved = getSavedLang();
    var lang = saved === "en" ? "en" : "zh";

    if (!PAGE_ID) {
      applyLang(lang);
      return;
    }

    fetch("_static/pcl-zh/" + encodeURIComponent(PAGE_ID) + ".tsv")
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (text) { if (text) map = parseTSV(text); })
      .catch(function () {})
      .then(function () { applyLang(lang); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
