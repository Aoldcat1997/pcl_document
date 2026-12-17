/*
 * PCL Doxygen API 中文化覆盖层 / PCL Doxygen API Chinese overlay
 * ------------------------------------------------------------------
 * 由 serve_docs.py 在返回 /doxygen-api/*.html 时动态注入，原始 HTML 不被修改。
 *
 * 处理层次（对应《Doxygen API 文档翻译注意事项.md》）：
 *   1) 固定句式层：页面标题、Definition at line / References / Implemented in 等
 *      由 Doxygen 生成的模板句，用规则翻译，不占用每页词条。
 *   2) 词典层：pcl-zh/dict.tsv（跨页高频模板文案，一次翻译全站生效）。
 *   3) 页面层：pcl-zh/<page>.tsv（该页独有的正文：简述、详细说明、参数说明等）。
 *
 * 安全约束：只替换正文容器的文本；签名区域（memproto/memname/paramname/
 * memtemplate/memtitle/mlabels）与代码区域（pre/div.fragment/div.line）不进入
 * 候选集；替换时保留元素内的 <a id>/<a name> 锚点，href、id、name 从不改动。
 */
(function () {
  "use strict";
  if (window.__PCL_DOXY_ZH_READY__) { return; }
  window.__PCL_DOXY_ZH_READY__ = true;

  var LANG_KEY = "pcl-docs-lang";           // 与 tutorials/advanced 共用语言偏好
  var PAGE = (window.PCL_ZH_DOXY_PAGE || (location.pathname.split("/").pop() || ""))
    .replace(/\.html$/i, "");

  /* ------------------------------------------------------------------ 工具 */
  function norm(s) {
    return (s || "").replace(/\u00a0/g, " ").replace(/\u200b/g, "")
      .replace(/\s+/g, " ").trim();
  }

  function hasClass(el, c) {
    return !!(el && el.classList && el.classList.contains(c));
  }

  var BLOCK_TAGS = /^(DIV|P|UL|OL|TABLE|BLOCKQUOTE|PRE|SECTION|DL|DT|DD|FIGURE|H1|H2|H3|H4|H5|H6|FORM|ARTICLE|ASIDE|HEADER|FOOTER|NAV)$/;

  function hasBlockChild(el) {
    for (var i = 0; i < el.children.length; i++) {
      if (BLOCK_TAGS.test(el.children[i].tagName)) { return true; }
    }
    return false;
  }

  var SKIP_ANC = "pre,script,style,.memproto,.memname,.memtemplate,.mlabels," +
    ".compoundTemplParams,.memtitle,.formulaDsp,.memItemLeft,.memItemRight," +
    ".fieldname,.fieldtype,.permalink,.dynheader,dl.author";

  var SKIP_SELF = {
    memtitle: 1, formulaDsp: 1, permalink: 1, mlabels: 1, title: 1, mdescLeft: 1,
    memItemLeft: 1, memItemRight: 1, memTemplItemLeft: 1, memTemplItemRight: 1,
    memTemplParams: 1, fieldname: 1, fieldtype: 1, paramname: 1, paramtype: 1,
    paramdir: 1, paramkey: 1, memname: 1, memtemplate: 1, navelem: 1, overload: 1,
    mlabel: 1, definition: 1, reference: 1, dynheader: 1
  };

  var map = new Map();        // en -> zh
  var elChanges = [];         // {el, orig, zh}
  var txtChanges = [];        // {node, orig, zh}
  var attrChanges = [];       // {el, attr, orig, zh}
  var lang = "zh";

  function setHTML(el, zh) {
    if (el.getAttribute("data-pcl-zh") === "1") { return; }
    elChanges.push({ el: el, orig: el.innerHTML, zh: zh });
    el.innerHTML = zh;
    el.setAttribute("data-pcl-zh", "1");
  }

  function setTextNode(node, zh, dict) {
    if (!node || node.nodeValue === zh) { return; }
    dict.push({ node: node, orig: node.nodeValue, zh: zh });
    node.nodeValue = zh;
  }

  /* ------------------------------------------------------- 1) 固定句式层 */
  var TITLE_SUFFIX = [
    [" Class Template Reference", " 类模板参考"],
    [" Class Reference", " 类参考"],
    [" Struct Template Reference", " 结构体模板参考"],
    [" Struct Reference", " 结构体参考"],
    [" Union Reference", " 联合体参考"],
    [" Namespace Reference", " 命名空间参考"],
    [" File Reference", " 文件参考"],
    [" Directory Reference", " 目录参考"]
  ];

  var TITLE_EXACT = {
    "Class List": "类列表",
    "Class Index": "类索引",
    "Class Hierarchy": "类层次结构",
    "Class Members": "类成员",
    "Class Hierarchy for C": "C 类层次结构",
    "Modules": "模块",
    "Module List": "模块列表",
    "Namespaces": "命名空间",
    "Namespace List": "命名空间列表",
    "Namespace Members": "命名空间成员",
    "Related Pages": "相关页面",
    "Topics": "主题",
    "Todo List": "待办列表",
    "Deprecated List": "已弃用列表",
    "Changelog": "更新日志",
    "PCL API Documentation": "PCL API 文档",
    "File List": "文件列表",
    "File Hierarchy": "文件层次结构",
    "File Members": "文件成员",
    "Directory Hierarchy": "目录层次结构",
    "Directory List": "目录列表",
    "Data Structures": "数据结构",
    "All": "全部",
    "Functions": "函数",
    "Variables": "变量",
    "Typedefs": "类型定义",
    "Enumerations": "枚举",
    "Enumerator": "枚举值",
    "Defines": "宏定义",
    "Macros": "宏",
    "Graph Legend": "图例说明",
    "This browser is not able to show SVG: try Firefox, Chrome, Safari, or Opera instead.":
      "此浏览器无法显示 SVG：请改用 Firefox、Chrome、Safari 或 Opera。"
  };

  function zhTitle(s) {
    s = (s || "").trim();
    var PREF = "Point Cloud Library (PCL):";
    if (s.indexOf(PREF) === 0) {
      return PREF + " " + zhTitle(s.slice(PREF.length));
    }
    for (var i = 0; i < TITLE_SUFFIX.length; i++) {
      var suf = TITLE_SUFFIX[i][0];
      if (s.length > suf.length && s.slice(-suf.length) === suf) {
        return s.slice(0, s.length - suf.length) + TITLE_SUFFIX[i][1];
      }
    }
    var m = /^Module (.+)$/.exec(s);
    if (m) { return "模块 " + m[1]; }
    if (TITLE_EXACT[s]) { return TITLE_EXACT[s]; }
    return s;
  }

  var REL_LIST = [
    ["References ", "引用："],
    ["Referenced by ", "被以下引用："],
    ["Implemented in ", "在以下类中实现："],
    ["Implemented by ", "由以下实现："],
    ["Reimplemented from ", "重新实现自："],
    ["Reimplemented in ", "在以下类中重新实现："],
    ["Inherited by ", "被以下类继承："],
    ["Inherited from ", "继承自："]
  ];

  function localizeSymbolList(el, zhPrefix) {
    var first = true;
    for (var i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType !== 3) { continue; }
      var t = n.nodeValue;
      if (first) {
        first = false;
        setTextNode(n, zhPrefix, txtChanges);
      } else if (/^[,\s]*and\s*$/.test(t) || /^[,\s]+$/.test(t)) {
        setTextNode(n, "、", txtChanges);
      } else if (/^\.\s*$/.test(t)) {
        setTextNode(n, "。", txtChanges);
      }
    }
  }

  function localizeDefinition(el) {
    var as = el.querySelectorAll("a");
    if (as.length >= 2) {
      setHTML(el, "定义位于文件 " + as[1].outerHTML + " 的第 " + as[0].outerHTML + " 行。");
    } else if (as.length === 1) {
      setHTML(el, "定义位于第 " + as[0].outerHTML + " 行。");
    }
  }

  function handleRelation(el, text) {
    if (text.indexOf("Definition at line ") === 0) {
      localizeDefinition(el);
      return true;
    }
    for (var i = 0; i < REL_LIST.length; i++) {
      if (text.indexOf(REL_LIST[i][0]) === 0) {
        localizeSymbolList(el, REL_LIST[i][1]);
        return true;
      }
    }
    return false;
  }

  /* “Pages generated on <date>” 由构建时间生成，按日期格式化，不占词条 */
  var GEN_RE = /^Pages generated on (.+)$/;

  function handleGenerated(el, text) {
    var m = GEN_RE.exec(text);
    if (!m) { return false; }
    var d = new Date(m[1]);
    var zh;
    if (!isNaN(d.getTime())) {
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      zh = "本页生成于 " + d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " +
        d.getDate() + " 日 " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" +
        pad(d.getSeconds());
    } else {
      zh = "本页生成于 " + m[1];
    }
    setHTML(el, zh);
    return true;
  }

  /* -------------------------------------------------------- 2) 正文词条层 */
  var MORE_RE = /^More\.\.\.$|^更多\.\.\.$/;

  function collectChanges() {
    var boxes = document.querySelectorAll("div.contents");
    var cands = [];
    for (var b = 0; b < boxes.length; b++) {
      var list = boxes[b].querySelectorAll(
        "h1,h2,h3,h4,p,li,dt,dd,td.mdescRight,td.fielddoc,div.textblock,td");
      for (var i = 0; i < list.length; i++) { cands.push(list[i]); }
    }
    var fps = document.querySelectorAll("#footer p");
    for (var f = 0; f < fps.length; f++) { cands.push(fps[f]); }

    for (var k = 0; k < cands.length; k++) {
      var el = cands[k];
      if (el.getAttribute("data-pcl-zh") === "1") { continue; }
      if (el.tagName === "TD" && !isTranslatableCell(el)) { continue; }
      if (el.closest(SKIP_ANC)) { continue; }

      /* 固定句式优先：不受签名/标题类排除规则影响 */
      var text = norm(el.textContent);
      if (!text) { continue; }
      if (handleRelation(el, text)) { continue; }
      if (handleGenerated(el, text)) { continue; }

      var skip = false;
      for (var c in SKIP_SELF) {
        if (hasClass(el, c)) { skip = true; break; }
      }
      if (skip) { continue; }
      if (hasBlockChild(el)) { continue; }

      /* 简述单元格末尾的 “More...” 链接由模板重建，不参与键匹配 */
      var more = null;
      var lastIdx = el.children.length - 1;
      var hadBr = false;
      while (lastIdx >= 0 && el.children[lastIdx].tagName === "BR") {
        if (lastIdx === el.children.length - 1) { hadBr = true; }
        lastIdx--;
      }
      var last = lastIdx >= 0 ? el.children[lastIdx] : null;
      if (last && last.tagName === "A" && MORE_RE.test(norm(last.textContent))) {
        more = last;
        more.parentNode.removeChild(more);
        text = norm(el.textContent);
        if (!text) { el.appendChild(more); continue; }
      }

      var zh = map.get(text);
      if (zh === undefined) {
        if (more) { el.appendChild(more); }
        continue;
      }

      /* 保留元素自身的锚点（<a id>/<a name>），避免破坏页内跳转 */
      var anchors = "";
      var kids = el.children;
      for (var a = 0; a < kids.length; a++) {
        var kid = kids[a];
        if (kid.tagName === "A" && (kid.id || kid.getAttribute("name"))) {
          anchors += kid.outerHTML;
        }
      }
      var add = "";
      if (more) {
        var ma = more.cloneNode(true);
        ma.textContent = "更多...";
        add = " " + ma.outerHTML;
      }
      if (hadBr) { add += "<br>"; }
      setHTML(el, anchors + zh + add);
    }
  }

  function isTranslatableCell(td) {
    if (hasClass(td, "mdescRight") || hasClass(td, "fielddoc")) { return true; }
    if (hasClass(td, "paramname") || hasClass(td, "paramtype") ||
        hasClass(td, "paramdir") || hasClass(td, "paramkey")) { return false; }
    var tr = td.parentNode;
    if (!tr || tr.tagName !== "TR" || tr.lastElementChild !== td) { return false; }
    var table = tr.parentNode;
    /* 浏览器会自动插入 <tbody>，需要再上跳一层 */
    if (table && (table.tagName === "TBODY" || table.tagName === "THEAD" ||
        table.tagName === "TFOOT")) {
      table = table.parentNode;
    }
    return !!(table && hasClass(table, "params"));
  }

  /* ------------------------------------------------ 3) 标题 / 导航 / 属性层 */
  function translateTitles() {
    var t = document.querySelector("title");
    if (t) {
      var zh = zhTitle(t.textContent);
      if (zh !== norm(t.textContent)) { setTextNode(t.firstChild, zh, txtChanges); }
    }
    var heads = document.querySelectorAll("div.headertitle > div.title");
    for (var i = 0; i < heads.length; i++) {
      var node = heads[i].firstChild;
      if (node && node.nodeType === 3) {
        var s = norm(node.nodeValue);
        var z = zhTitle(s);
        if (z !== s) { setTextNode(node, z, txtChanges); }
      }
    }
  }

  var DIAGRAM_RULES = [
    [/^Inheritance diagram for (.+):$/, "继承关系图：$1"],
    [/^Collaboration diagram for (.+):$/, "协作关系图：$1"],
    [/^Inheritance graph for (.+)$/, "继承关系图：$1"],
    [/^Collaboration graph for (.+)$/, "协作关系图：$1"],
    [/^Included by dependency graph for (.+):$/, "被包含依赖图：$1"],
    [/^Include dependency graph for (.+):$/, "包含依赖图：$1"]
  ];

  function translateDiagramCaptions() {
    var ds = document.querySelectorAll("div.dynheader");
    for (var i = 0; i < ds.length; i++) {
      for (var j = 0; j < ds[i].childNodes.length; j++) {
        var node = ds[i].childNodes[j];
        if (node.nodeType !== 3) { continue; }
        var s = norm(node.nodeValue);
        for (var r = 0; r < DIAGRAM_RULES.length; r++) {
          if (DIAGRAM_RULES[r][0].test(s)) {
            setTextNode(node, s.replace(DIAGRAM_RULES[r][0], DIAGRAM_RULES[r][1]),
              txtChanges);
            break;
          }
        }
      }
    }
  }

  var NAV_EXACT = {
    "Main Page": "主页", "Related Pages": "相关页面", "Topics": "主题",
    "Modules": "模块", "Namespaces": "命名空间", "Classes": "类", "Class List": "类列表",
    "Class Index": "类索引", "Class Hierarchy": "类层次结构", "Class Members": "类成员",
    "Files": "文件", "File List": "文件列表", "File Members": "文件成员",
    "File Hierarchy": "文件层次结构", "Examples": "示例", "Search": "搜索",
    "All": "全部", "Functions": "函数", "Variables": "变量", "Typedefs": "类型定义",
    "Enumerations": "枚举", "Enumerator": "枚举值", "Defines": "宏定义", "Macros": "宏",
    "Data Structures": "数据结构", "Namespace List": "命名空间列表",
    "Namespace Members": "命名空间成员", "Loading...": "加载中...",
    "Searching...": "搜索中...", "No Matches": "无匹配结果",
    "Todo List": "待办列表", "Deprecated List": "已弃用列表", "Pages": "页面"
  };

  function translateNav() {
    var boxes = document.querySelectorAll("#main-menu, .tabs, .tablist, #nav-tree, .SRStatus");
    for (var i = 0; i < boxes.length; i++) {
      var walker = document.createTreeWalker(boxes[i], NodeFilter.SHOW_TEXT, null);
      var node, batch = [];
      while ((node = walker.nextNode())) { batch.push(node); }
      for (var j = 0; j < batch.length; j++) {
        var s = norm(batch[j].nodeValue);
        if (NAV_EXACT[s]) { setTextNode(batch[j], NAV_EXACT[s], txtChanges); }
      }
    }
    var q = document.querySelector("#MSearchField");
    if (q) {
      if (q.getAttribute("placeholder") === "Search") {
        attrChanges.push({ el: q, attr: "placeholder", orig: "Search", zh: "搜索" });
        q.setAttribute("placeholder", "搜索");
      }
    }
  }

  /* a[title] 悬浮提示：Doxygen 把目标页的简述写进 title，简述已在词典中 */
  function translateTitles2() {
    var as = document.querySelectorAll("a[title]");
    for (var i = 0; i < as.length; i++) {
      var t = norm(as[i].getAttribute("title"));
      if (!t || t === " ") { continue; }
      var zh = map.get(t);
      if (zh === undefined) { continue; }
      zh = zh.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (!zh || zh === t) { continue; }
      attrChanges.push({ el: as[i], attr: "title", orig: as[i].getAttribute("title"), zh: zh });
      as[i].setAttribute("title", zh);
    }
  }

  /* 页头摘要条（List of all members | Public Member Functions ...） */
  function translateSummary() {
    var as = document.querySelectorAll("div.summary a");
    for (var i = 0; i < as.length; i++) {
      var node = as[i].firstChild;
      if (!node || node.nodeType !== 3) { continue; }
      var s = norm(node.nodeValue);
      var zh = map.get(s);
      if (zh !== undefined && zh !== s) { setTextNode(node, zh, txtChanges); }
    }
  }

  /* ------------------------------------------------------------ 语言切换 */
  function applyZh() {
    elChanges = []; txtChanges = []; attrChanges = [];
    translateTitles();
    translateDiagramCaptions();
    translateNav();
    translateSummary();
    collectChanges();
    translateTitles2();
    document.documentElement.lang = "zh-CN";
  }

  function applyEn() {
    for (var i = 0; i < elChanges.length; i++) {
      elChanges[i].el.innerHTML = elChanges[i].orig;
      elChanges[i].el.removeAttribute("data-pcl-zh");
    }
    for (var j = 0; j < txtChanges.length; j++) {
      txtChanges[j].node.nodeValue = txtChanges[j].orig;
    }
    for (var k = 0; k < attrChanges.length; k++) {
      attrChanges[k].el.setAttribute(attrChanges[k].attr, attrChanges[k].orig);
    }
    elChanges = []; txtChanges = []; attrChanges = [];
    document.documentElement.lang = "en";
  }

  function getSavedLang() {
    try { return localStorage.getItem(LANG_KEY); } catch (e) { return null; }
  }

  function updateButtons() {
    var btns = document.querySelectorAll(".lang-switch button");
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute("data-lang") === lang;
      btns[i].className = on ? "active" : "";
      btns[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  var applied = null;   // 当前已应用到 DOM 的语言，null 表示尚未应用

  function applyLang(next) {
    var target = next === "en" ? "en" : "zh";
    if (applied === target) { lang = target; updateButtons(); return; }
    if (target === "zh") { applyZh(); } else { applyEn(); }
    applied = target;
    lang = target;
    updateButtons();
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* 忽略 */ }
  }

  var STYLE = [
    ".lang-switch{position:fixed;right:22px;bottom:22px;z-index:1000;display:inline-flex;",
    "border:1px solid rgba(0,0,0,.14);border-radius:999px;background:#fff;",
    "box-shadow:0 4px 14px rgba(0,0,0,.14);overflow:hidden;",
    "font:13px/1 -apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC',",
    "'Hiragino Sans GB','Microsoft YaHei',sans-serif}",
    ".lang-switch button{appearance:none;border:0;background:transparent;color:#4a5568;",
    "padding:9px 16px;cursor:pointer;font-weight:600;letter-spacing:.02em}",
    ".lang-switch button+button{border-left:1px solid rgba(0,0,0,.10)}",
    ".lang-switch button:hover{background:#f1f5f9}",
    ".lang-switch button.active{background:#2980b9;color:#fff}",
    "div.contents p > code:only-child{display:block;white-space:pre-wrap;background:#f6f8fa;",
    "border:1px solid #e1e4e8;border-radius:6px;padding:10px 12px;font-size:12.5px;",
    "line-height:1.55;overflow-x:auto}"
  ].join("");

  function injectUI() {
    var style = document.createElement("style");
    style.textContent = STYLE;
    document.head.appendChild(style);
    var box = document.createElement("div");
    box.className = "lang-switch";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "语言切换 / Language");
    box.innerHTML = '<button type="button" data-lang="zh">中文</button>' +
      '<button type="button" data-lang="en">EN</button>';
    document.body.appendChild(box);
    box.addEventListener("click", function (ev) {
      var b = ev.target;
      while (b && b !== box && b.tagName !== "BUTTON") { b = b.parentNode; }
      if (b && b.tagName === "BUTTON") { applyLang(b.getAttribute("data-lang")); }
    });
  }

  /* ------------------------------------------------------------ 词典加载 */
  function parseTSV(text, into) {
    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line || line.indexOf("# ") === 0) { continue; }
      var p = line.indexOf("\t");
      if (p < 0) { continue; }
      var k = norm(line.slice(0, p));
      var v = line.slice(p + 1).trim();
      if (k && v) { into.set(k, v); }
    }
    return into;
  }

  function fetchText(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      return r.ok ? r.text() : "";
    }).catch(function () { return ""; });
  }

  function init() {
    injectUI();
    var jobs = [fetchText("pcl-zh/dict.tsv")];
    if (PAGE) { jobs.push(fetchText("pcl-zh/" + encodeURIComponent(PAGE) + ".tsv")); }
    Promise.all(jobs).then(function (texts) {
      for (var i = 0; i < texts.length; i++) {
        if (texts[i]) { parseTSV(texts[i], map); }
      }
      applyLang(getSavedLang() === "en" ? "en" : "zh");
      /* 菜单/导航由 doxygen 的 menu.js 异步构建，稍后再补一次 */
      setTimeout(function () {
        if (lang === "zh") { translateNav(); }
      }, 120);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 0); });
  } else {
    setTimeout(init, 0);
  }
})();
