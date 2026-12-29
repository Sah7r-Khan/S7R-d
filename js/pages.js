/* S7R pages: router, command palette, services, guides, project dialog */
(function () {
  "use strict";
  var S = window.S7R, el = S.el, $ = S.$;
  var PAGES = { home: "Home", projects: "Projects", services: "Services", tools: "Tools", media: "Media", videos: "Videos", studio: "Code Studio", terminal: "Terminal", guides: "Guides", contact: "Contact" };
  var ANCHORS = { top: "home", about: "home", focus: "home", stack: "home" };
  var baseTitle = document.title, term = null;

  function route(first) {
    var h = location.hash.slice(1);
    if (h === "main") return;
    if (/^(home|projects|contact|about|focus|stack|top)$/.test(h)) { location.href = "index.html" + (h === "home" || h === "top" ? "" : "#" + h); return; }
    if (!h) h = "tools";
    var page = PAGES[h] ? h : "tools";
    document.querySelectorAll("[data-page]").forEach(function (s) { s.hidden = s.dataset.page !== page; });
    document.querySelectorAll(".nav__links a").forEach(function (a) { var on = a.getAttribute("href") === "#" + page; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    document.body.setAttribute("data-view-page", page);
    document.querySelectorAll(".tabbar a").forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + page); });
    document.title = page === "home" ? baseTitle : PAGES[page] + " · S7R-d";
    if (page !== "studio") S.leaveStudio();
    if (page !== "media") S.leaveMedia();
    if (page === "terminal") { if (!term) term = S.Terminal($("mainTerm")); term.focus(); }
    var target = null;
    if (target) target.scrollIntoView(); else if (!first || h) window.scrollTo({ top: 0, behavior: "instant" });
    window.dispatchEvent(new Event("scroll"));
  }
  window.addEventListener("hashchange", function () { route(false); });
  $("termChips").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b && term) { term.run(b.textContent); } });

  /* ---------- command palette ---------- */
  var pal = $("palette"), palIn = $("palInput"), palList = $("palList"), items = [], shown = [], idx = 0, back = null;
  function draw() {
    var q = palIn.value.toLowerCase().trim();
    shown = items.filter(function (i) { return q.split(/\s+/).every(function (w) { return i.label.toLowerCase().indexOf(w) > -1; }); }).slice(0, 60);
    idx = Math.min(idx, Math.max(0, shown.length - 1)); palList.textContent = "";
    shown.forEach(function (it, n) {
      var b = el("button", "pal__item" + (n === idx ? " is-active" : "")); b.type = "button";
      b.appendChild(el("span", "", it.label)); if (it.hint) b.appendChild(el("kbd", "", it.hint));
      b.onclick = function () { pick(n); }; palList.appendChild(b);
    });
    if (!shown.length) palList.appendChild(el("p", "side-note", "No results"));
    var a = palList.querySelector(".is-active"); if (a) a.scrollIntoView({ block: "nearest" });
  }
  function closePal() { pal.hidden = true; if (back && back.focus) back.focus({ preventScroll: true }); }
  function pick(n) { var it = shown[n]; if (!it) return; closePal(); it.run(); }
  S.palette = function (list, hint) { back = document.activeElement; items = list; idx = 0; palIn.value = ""; palIn.placeholder = hint || "Search…"; pal.hidden = false; draw(); palIn.focus(); };
  function siteItems() {
    return Object.keys(PAGES).map(function (k) { return { label: "Page: " + PAGES[k], run: function () { location.hash = k; } }; })
      .concat(S.tools.map(function (t) { return { label: "Tool: " + t.title, run: function () { location.hash = "tools"; S.showTool(t.id); } }; }))
      .concat(S.projects.map(function (p) { return { label: "Project: " + p.name, run: function () { S.project(p); } }; }))
      .concat(S.themes.map(function (t) { return { label: "Theme: " + t.name, run: function () { S.applyTheme(t.id); } }; }));
  }
  $("tabSearch").onclick = function () { $("searchBtn").click(); };
  $("searchBtn").onclick = function () { S.palette(siteItems(), "Page, tool, project, theme…"); };
  palIn.oninput = function () { idx = 0; draw(); };
  palIn.onkeydown = function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); idx = Math.min(idx + 1, shown.length - 1); draw(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); idx = Math.max(idx - 1, 0); draw(); }
    else if (e.key === "Enter") { e.preventDefault(); pick(idx); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePal(); }
    else if (e.key === "Tab") e.preventDefault();
  };
  pal.addEventListener("click", function (e) { if (e.target === pal) closePal(); });
  document.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("searchBtn").click(); } });

  /* ---------- project dialog ---------- */
  var modal = $("projModal"), opener = null;
  S.project = function (p) {
    opener = document.activeElement;
    var url = S.gh + p.repo, cmd = "git clone " + url + ".git";
    $("pmTitle").textContent = p.icon + " " + p.name; $("pmDesc").textContent = p.desc;
    $("pmTags").textContent = ""; p.tags.forEach(function (t) { $("pmTags").appendChild(el("span", "chip", t)); });
    $("pmCmd").textContent = cmd; $("pmRepo").href = url;
    $("pmCopy").onclick = function () { S.copyText(cmd, "Clone command copied"); };
    modal.hidden = false; $("pmClose").focus();
  };
  function closeModal() { modal.hidden = true; if (opener && opener.focus) opener.focus({ preventScroll: true }); }
  $("pmClose").onclick = closeModal;
  modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  modal.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  /* ---------- services + request builder ---------- */
  var SERVICES = [
    ["📱", "Android & ADB utilities", "Device control, screen mirroring and desktop helpers.", ["ADB automation", "scrcpy integration", "Desktop UI"]],
    ["📊", "Telecom analytics", "Call-record analysis, risk scoring and dashboards, for authorised data.", ["Data ingestion", "Graph analysis", "API + dashboard"]],
    ["🪟", "Windows automation", "PowerShell scripts, launchers and customization tools.", ["Dry-run mode", "Safe uninstall", "Script checking"]],
    ["📁", "Document workflows", "Filing, OCR and repair for office and legal records.", ["Year/Month/Date filing", "OCR", "Original file safe"]],
    ["🛍️", "Web & storefronts", "Lightweight websites and Shopify storefronts.", ["Responsive", "No-build option", "Catalog sync"]]
  ];
  SERVICES.forEach(function (s) {
    var c = el("article", "focus__item"); c.appendChild(el("div", "ic", s[0])); c.appendChild(el("h3", "", s[1])); c.appendChild(el("p", "", s[2]));
    var ch = el("div", "chips"); s[3].forEach(function (x) { ch.appendChild(el("span", "chip", x)); }); c.appendChild(ch); $("serviceGrid").appendChild(c);
    var o = el("option", "", s[1]); o.value = s[1]; $("reqType").appendChild(o);
  });
  $("reqForm").onsubmit = function (e) {
    e.preventDefault();
    var msg = "Assalam o alaikum Saghir,\n\nName: " + $("reqName").value.trim() + "\nKaam: " + $("reqType").value + "\nDetail: " + $("reqText").value.trim();
    $("reqOut").textContent = msg; $("reqResult").hidden = false;
    $("reqWa").href = "https://wa.me/923119270763?text=" + encodeURIComponent(msg);
    $("reqMail").href = "mailto:sgramdkhn@gmail.com?subject=" + encodeURIComponent("Project request — " + $("reqType").value) + "&body=" + encodeURIComponent(msg);
  };
  $("reqCopy").onclick = function () { S.copyText($("reqOut").textContent, "Message copied"); };

  /* ---------- guides ---------- */
  var GUIDES = [
    ["ADB essentials", "Only on your own device or one you have permission for.", [["adb devices -l", "Connected devices"], ["adb shell getprop ro.build.version.release", "Android version"], ["adb install -r app.apk", "APK install / update"], ["adb logcat -c", "Clear logs"], ["adb tcpip 5555", "Turn on Wi-Fi debugging (trusted network only)"], ["adb usb", "Wapas USB mode"]]],
    ["Git daily flow", "Everyday commands.", [["git status", "What changed"], ["git switch -c feature/name", "New branch"], ["git add -p", "Stage in parts"], ["git commit -m \"message\"", "Commit"], ["git pull --rebase", "Update with a clean history"], ["git restore --staged file", "Unstage"]]],
    ["Safer PowerShell", "Check before you run.", [["Get-Help Remove-Item -Examples", "Command samjhein"], ["Remove-Item .\\tmp -Recurse -WhatIf", "Dry run, nothing is deleted"], ["Get-FileHash .\\setup.exe", "Verify a download"], ["Get-ExecutionPolicy -List", "Show script policy"], ["Copy-Item a.ps1 a.ps1.bak", "Back up before editing"]]],
    ["Keyboard shortcuts", "For this site.", [["Ctrl + K", "Site search"], ["F1", "Studio command palette"], ["Ctrl + P", "Studio: open a file"], ["F5", "Studio: run"], ["Tab", "Terminal: auto-complete"], ["Esc, Tab", "Move focus out of the editor"]]]
  ];
  GUIDES.forEach(function (g, i) {
    var d = el("details", "guide"); if (!i) d.open = true;
    var s = el("summary"); s.appendChild(el("strong", "", g[0])); s.appendChild(el("small", "", g[1])); d.appendChild(s);
    g[2].forEach(function (r) {
      var row = el("div", "guide__row"); row.appendChild(el("code", "", r[0])); row.appendChild(el("span", "", r[1]));
      if (g[0] !== "Keyboard shortcuts") { var b = el("button", "contact-card__copy", "⧉"); b.type = "button"; b.setAttribute("aria-label", "Copy " + r[0]); b.onclick = function () { S.copyText(r[0], "Command copied"); }; row.appendChild(b); }
      d.appendChild(row);
    });
    $("guideList").appendChild(d);
  });

  route(true);
})();
