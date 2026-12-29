/* S7R Code Studio: a small VS Code style editor */
(function () {
  "use strict";
  var S = window.S7R, FS = S.fs, el = S.el, $ = S.$, esc = S.esc;
  var st = S.load("s7r-studio", {});
  var tabs = (st.tabs || ["/readme.md", "/src/hello.js"]).filter(FS.isFile);
  var active = tabs.indexOf(st.active) > -1 ? st.active : tabs[0] || null;
  var fontSize = st.font || 14, wrap = !!st.wrap, view = "explorer", collapsed = {}, selectedDir = "/";
  var drafts = st.drafts || {};
  var code = $("edInput"), hl = $("edHl"), gutter = $("edGutter"), main = $("studio"), side = $("sideBody");

  function persist() { S.store("s7r-studio", { tabs: tabs, active: active, font: fontSize, wrap: wrap, drafts: drafts }); }
  function ext(p) { return (p || "").split(".").pop().toLowerCase(); }
  function lang(p) { var e = ext(p), more = { lua: "Lua", sql: "SQL", coffee: "CoffeeScript", bf: "Brainfuck" }[e] || ((S.cloudLangs || {})[e] || S.langs.local[e] || [])[0]; if (more) return more; return { js: "JavaScript", mjs: "JavaScript", ts: "TypeScript", py: "Python", html: "HTML", htm: "HTML", svg: "HTML", xml: "HTML", css: "CSS", json: "JSON", md: "Markdown" }[e] || "Plain Text"; }
  function text(p) { return Object.prototype.hasOwnProperty.call(drafts, p) ? drafts[p] : FS.read(p) || ""; }
  function dirty(p) { return Object.prototype.hasOwnProperty.call(drafts, p) && drafts[p] !== FS.read(p); }

  /* ---------- highlighting ---------- */
  var KW = "abstract|as|async|await|break|case|catch|class|const|continue|def|default|del|do|elif|else|enum|except|export|extends|False|final|finally|for|from|fun|function|if|implements|import|in|interface|is|lambda|let|new|None|not|null|or|and|package|param|private|public|return|static|super|switch|this|throw|True|try|type|typeof|val|var|void|while|with|yield|true|false|undefined|self|foreach";
  function paint(src, L) {
    var rules;
    if (L === "HTML") rules = [["c", "<!--[\\s\\S]*?-->"], ["s", "\"[^\"\\n]*\"|'[^'\\n]*'"], ["k", "</?[A-Za-z!][\\w-]*|/?>"], ["f", "[\\w-]+(?==)"]];
    else if (L === "CSS") rules = [["c", "/\\*[\\s\\S]*?\\*/"], ["s", "\"[^\"\\n]*\"|'[^'\\n]*'"], ["f", "[\\w-]+(?=\\s*:)"], ["n", "#[0-9a-fA-F]{3,8}\\b|\\b\\d+(\\.\\d+)?(px|rem|em|%|s|vh|vw)?"], ["k", "[.#]?[A-Za-z][\\w-]*(?=[^;{}]*\\{)"]];
    else if (L === "Markdown") rules = [["k", "^#{1,6} .*$"], ["s", "`[^`\\n]*`"], ["f", "\\*\\*[^*\\n]+\\*\\*"], ["n", "^\\s*[-*] "]];
    else if (L === "Plain Text") return esc(src);
    else {
      var comment = L === "Lua" || L === "SQL" ? "--.*$" : /^(Python|Ruby|Shell|R|Perl|CoffeeScript)$/.test(L) ? "#.*$" : L === "Python" ? "#.*$" : L === "PowerShell" ? "<#[\\s\\S]*?#>|#.*$" : L === "JSON" ? "(?!)" : "//.*$|/\\*[\\s\\S]*?\\*/";
      rules = [["c", comment], ["s", "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'|`(?:\\\\.|[^`\\\\])*`"], ["n", "\\b\\d+(?:\\.\\d+)?\\b"], ["k", "\\b(?:" + KW + ")\\b"], ["v", "\\$[A-Za-z_]\\w*"], ["f", "\\b[A-Za-z_]\\w*(?=\\()|\\b[A-Z][a-z]+-[A-Z]\\w+"]];
    }
    var re = new RegExp(rules.map(function (r) { return "(" + r[1].replace(/\((?!\?)/g, "(?:") + ")"; }).join("|"), "gm");
    var out = "", last = 0, m;
    while ((m = re.exec(src))) {
      if (!m[0]) { re.lastIndex++; continue; }
      var g = 1; while (m[g] === undefined) g++;
      out += esc(src.slice(last, m.index)) + '<i class="t-' + rules[g - 1][0] + '">' + esc(m[0]) + "</i>"; last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }

  function refreshCode() {
    var v = code.value;
    hl.innerHTML = (v.length > 60000 ? esc(v) : paint(v, lang(active))) + "\n";
    var n = v.split("\n").length, a = [];
    for (var i = 1; i <= n; i++) a.push(i);
    gutter.textContent = a.join("\n");
    sync();
  }
  function sync() { hl.scrollTop = code.scrollTop; hl.scrollLeft = code.scrollLeft; gutter.scrollTop = code.scrollTop; }
  function cursor() {
    var before = code.value.slice(0, code.selectionStart).split("\n"), sel = code.selectionEnd - code.selectionStart;
    $("sbPos").textContent = "Ln " + before.length + ", Col " + (before[before.length - 1].length + 1) + (sel ? " (" + sel + " selected)" : "");
  }
  function status() {
    $("sbLang").textContent = lang(active);
    var n = tabs.filter(dirty).length;
    $("sbState").textContent = n ? "● " + n + " unsaved" : "✓ saved";
    cursor();
  }

  function renderTabs() {
    var bar = $("edTabs"); bar.textContent = "";
    tabs.forEach(function (p) {
      var t = el("div", "ed-tab" + (p === active ? " is-active" : ""));
      var b = el("button", "ed-tab__name", FS.base(p)); b.type = "button"; b.title = p; b.onclick = function () { open(p); };
      var x = el("button", "ed-tab__close", dirty(p) ? "●" : "×"); x.type = "button"; x.setAttribute("aria-label", "Close " + p); x.onclick = function () { closeTab(p); };
      t.appendChild(b); t.appendChild(x); bar.appendChild(t);
    });
  }
  function renderEditor() {
    var has = !!active;
    $("edEmpty").hidden = has; $("edWrap").hidden = !has;
    $("edCrumb").textContent = has ? "workspace" + active.replace(/\//g, " › ") : "";
    code.value = has ? text(active) : "";
    code.style.fontSize = hl.style.fontSize = gutter.style.fontSize = fontSize + "px";
    $("edWrap").classList.toggle("is-wrap", wrap);
    refreshCode(); renderTabs(); status(); renderSide();
  }
  function open(p) {
    if (!FS.isFile(p)) return;
    if (tabs.indexOf(p) < 0) tabs.push(p);
    active = p; selectedDir = FS.parent(p); code.scrollTop = code.scrollLeft = 0;
    renderEditor(); persist();
  }
  function closeTab(p) {
    if (dirty(p)) return ask("Unsaved changes: " + FS.base(p), null, [["Save", function () { save(p); closeTab(p); }], ["Discard", function () { delete drafts[p]; closeTab(p); }]]);
    delete drafts[p];
    var i = tabs.indexOf(p); if (i > -1) tabs.splice(i, 1);
    if (active === p) active = tabs[Math.max(0, i - 1)] || null;
    renderEditor(); persist();
  }
  function save(p) {
    p = p || active; if (!p) return;
    var v = text(p); delete drafts[p];
    var e = FS.write(p, v); if (e) { drafts[p] = v; S.toast(e); return; }
    renderTabs(); status(); persist();
  }
  function saveAll() { tabs.filter(dirty).forEach(save); S.toast("Saved"); }

  /* ---------- in-page dialog (prompt/confirm are blocked) ---------- */
  function ask(title, value, actions) {
    var d = $("dlg"), inp = $("dlgInput"), row = $("dlgActions");
    $("dlgTitle").textContent = title;
    inp.hidden = value === null; inp.value = value || "";
    row.textContent = "";
    function close() { d.hidden = true; }
    actions.concat([["Cancel", null]]).forEach(function (a, i) {
      var b = el("button", "btn btn--sm " + (i ? "btn--ghost" : "btn--primary"), a[0]); b.type = "button";
      b.onclick = function () { close(); if (a[1]) a[1](inp.value.trim()); }; row.appendChild(b);
    });
    inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); row.firstChild.click(); } };
    d.onkeydown = function (e) { if (e.key === "Escape") close(); };
    d.hidden = false; (value === null ? row.firstChild : inp).focus();
  }
  function mkdirs(p) { var a = p.split("/"); for (var i = 2; i < a.length; i++) { var d = a.slice(0, i).join("/"); if (!FS.isDir(d)) FS.mkdir(d); } }
  function newFile(folder) {
    ask(folder ? "New folder name" : "New file name (e.g. app.js)", "", [["Create", function (name) {
      if (!name) return;
      var p = FS.resolve(selectedDir, name); mkdirs(p);
      if (folder) { var e = FS.mkdir(p); if (e) S.toast(e); else { selectedDir = p; renderSide(); } return; }
      if (!FS.isFile(p)) { var er = FS.write(p, ""); if (er) return S.toast(er); }
      open(p);
    }]]);
  }
  function renameFile() {
    if (!active) return;
    var old = active;
    ask("Rename / move", old, [["Rename", function (name) {
      if (!name) return; var to = FS.resolve(FS.parent(old), name); if (to === old) return;
      if (FS.isFile(to)) return S.toast("A file with this name already exists");
      mkdirs(to); save(old);
      var i = tabs.indexOf(old); var e = FS.move(old, to); if (e) return S.toast(e);
      tabs.splice(i < 0 ? tabs.length : i, 0, to); active = to; renderEditor(); persist();
    }]]);
  }
  function deleteFile() {
    if (!active) return; var p = active;
    ask("Delete " + p + " ?", null, [["Delete", function () { FS.remove(p); }]]);
  }

  /* ---------- sidebar ---------- */
  function renderSide() {
    if (view !== "explorer") return;
    side.textContent = "";
    (function walk(d, depth) {
      var c = FS.list(d);
      c.dirs.concat(c.files).forEach(function (p) {
        var dir = FS.isDir(p);
        var b = el("button", "tree__item" + (p === active ? " is-active" : "") + (dir && p === selectedDir ? " is-dir-sel" : ""), (dir ? (collapsed[p] ? "▸ " : "▾ ") : "  ") + FS.base(p));
        b.type = "button"; b.style.paddingLeft = (8 + depth * 14) + "px";
        b.onclick = function () { if (dir) { collapsed[p] = !collapsed[p]; selectedDir = p; renderSide(); } else open(p); };
        side.appendChild(b);
        if (dir && !collapsed[p]) walk(p, depth + 1);
      });
    })("/", 0);
  }
  function showView(v) {
    view = v;
    main.querySelectorAll("[data-view]").forEach(function (b) { b.classList.toggle("is-active", b.getAttribute("data-view") === v); });
    $("sideTitle").textContent = v === "search" ? "Search" : v === "ext" ? "Extensions" : "Explorer";
    $("sideActions").hidden = v !== "explorer";
    main.classList.remove("side-hidden");
    if (v === "explorer") return renderSide();
    side.textContent = "";
    if (v === "ext") return renderExt();
    var q = el("input", "side-input"); q.type = "search"; q.placeholder = "Search in files"; q.id = "studioSearch"; q.setAttribute("data-nohot", ""); q.setAttribute("aria-label", "Search in files");
    var res = el("div"); side.appendChild(q); side.appendChild(res);
    q.oninput = function () {
      res.textContent = ""; var s = q.value.toLowerCase(), n = 0; if (!s) return;
      FS.files().forEach(function (p) {
        text(p).split("\n").forEach(function (line, i) {
          var at = line.toLowerCase().indexOf(s); if (at < 0 || n >= 200) return; n++;
          var b = el("button", "hit"); b.type = "button"; b.appendChild(el("small", "", p + ":" + (i + 1))); b.appendChild(el("span", "", line.trim().slice(0, 80)));
          b.onclick = function () { open(p); var pos = text(p).split("\n").slice(0, i).join("\n").length + (i ? 1 : 0) + at; select(pos, pos + s.length); };
          res.appendChild(b);
        });
      });
      if (!n) res.appendChild(el("p", "side-note", "No results"));
    };
    q.focus();
  }
  function extCommand(path, name) {
    if (!active) return S.toast("Open a file first");
    var target = active, before = code.value;
    S.ext.call(text(path), name, before, before.slice(code.selectionStart, code.selectionEnd), function (r) {
      if (r.error) { panel("output"); return log("error", name + ": " + r.error); }
      if (active !== target || code.value !== before) return S.toast("The file changed. Run the command again.");
      if (r.result !== null && r.result !== before) insert(r.result, 0, before.length);
      S.toast("Done: " + name);
    });
  }
  function renderExt() {
    side.appendChild(el("p", "side-note", "Every .js file in /extensions is an extension. (VS Code marketplace extensions do not run here.)"));
    var make = el("button", "btn btn--sm btn--ghost side-btn", "Create a sample extension"); make.type = "button";
    make.onclick = function () { if (!FS.isDir("/extensions")) FS.mkdir("/extensions"); var p = "/extensions/sample.js"; if (!FS.isFile(p)) FS.write(p, S.ext.sample); open(p); showView("ext"); };
    side.appendChild(make);
    FS.files().filter(function (p) { return /^\/extensions\/.*\.js$/.test(p); }).forEach(function (p) {
      var box = el("div"); box.appendChild(el("p", "side-note", "🧩 " + FS.base(p))); side.appendChild(box);
      S.ext.list(text(p), function (r) {
        if (r.error) return box.appendChild(el("p", "side-note", "⚠ " + r.error));
        r.names.forEach(function (n) { var b = el("button", "tree__item", "  ▷ " + n); b.type = "button"; b.onclick = function () { extCommand(p, n); }; box.appendChild(b); });
      });
    });
  }
  function select(a, b) {
    code.focus(); code.setSelectionRange(a, b);
    var line = code.value.slice(0, a).split("\n").length;
    code.scrollTop = Math.max(0, (line - 5) * fontSize * 1.6); sync(); cursor();
  }

  /* ---------- editing ---------- */
  function changed() { if (!active) return; drafts[active] = code.value; if (drafts[active] === FS.read(active)) delete drafts[active]; refreshCode(); renderTabs(); status(); persist(); }
  function insert(str, a, b) {
    code.focus(); code.setSelectionRange(a == null ? code.selectionStart : a, b == null ? code.selectionEnd : b);
    var ok = false; try { ok = str ? document.execCommand("insertText", false, str) : document.execCommand("delete"); } catch (e) {}
    if (!ok) { code.setRangeText(str, code.selectionStart, code.selectionEnd, "end"); changed(); }
  }
  function lineRange() { var v = code.value, a = v.lastIndexOf("\n", code.selectionStart - 1) + 1, b = v.indexOf("\n", Math.max(code.selectionEnd - (code.selectionEnd > code.selectionStart ? 1 : 0), a)); return [a, b < 0 ? v.length : b]; }
  function mapLines(fn) { var r = lineRange(), t = fn(code.value.slice(r[0], r[1]).split("\n")).join("\n"); insert(t, r[0], r[1]); code.setSelectionRange(r[0], r[0] + t.length); }
  function toggleComment() {
    var L = lang(active), pre = L === "Lua" || L === "SQL" ? "-- " : /^(Python|PowerShell|Ruby|Shell|R|Perl|CoffeeScript)$/.test(L) ? "# " : L === "HTML" ? "<!-- " : L === "CSS" ? "/* " : "// ", post = L === "HTML" ? " -->" : L === "CSS" ? " */" : "";
    mapLines(function (ls) {
      var all = ls.every(function (l) { return !l.trim() || l.trim().indexOf(pre.trim()) === 0; });
      return ls.map(function (l) {
        if (!l.trim()) return l;
        var ind = l.match(/^\s*/)[0], body = l.slice(ind.length);
        if (all) { body = body.slice(pre.trim().length).replace(/^ /, ""); if (post) body = body.replace(new RegExp("\\s*" + post.trim().replace(/\*/g, "\\*") + "$"), ""); return ind + body; }
        return ind + pre + body + post;
      });
    });
  }
  code.addEventListener("input", changed);
  code.addEventListener("scroll", sync);
  ["keyup", "click", "select"].forEach(function (ev) { code.addEventListener(ev, cursor); });
  var escTab = false;
  code.addEventListener("keydown", function (e) {
    var a = code.selectionStart, b = code.selectionEnd, v = code.value, pairs = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
    if (e.ctrlKey || e.metaKey) { if (e.key === "/") { e.preventDefault(); toggleComment(); } return; }
    if (e.key === "Escape") { escTab = true; return; }
    if (e.key === "Tab") {
      if (escTab) { escTab = false; return; }
      e.preventDefault();
      if (e.shiftKey) mapLines(function (ls) { return ls.map(function (l) { return l.replace(/^ {1,2}|^\t/, ""); }); });
      else if (v.slice(a, b).indexOf("\n") > -1) mapLines(function (ls) { return ls.map(function (l) { return "  " + l; }); });
      else insert("  ");
    } else if (e.key === "Enter") {
      e.preventDefault();
      var line = v.slice(v.lastIndexOf("\n", a - 1) + 1, a), ind = line.match(/^\s*/)[0], deeper = /[{(\[:]\s*$/.test(line);
      var between = deeper && pairs[v[a - 1]] && v[b] === pairs[v[a - 1]];
      insert("\n" + ind + (deeper ? "  " : "") + (between ? "\n" + ind : ""));
      if (between) { var p = a + 1 + ind.length + 2; code.setSelectionRange(p, p); }
    } else if (a === b && /[)\]}"'`]/.test(e.key) && v[a] === e.key) { e.preventDefault(); code.setSelectionRange(a + 1, a + 1); }
    else if (pairs[e.key]) {
      var quote = e.key === pairs[e.key];
      if (a !== b) { e.preventDefault(); var sel = v.slice(a, b); insert(e.key + sel + pairs[e.key]); code.setSelectionRange(a + 1, b + 1); }
      else if (!v[a] || /[\s)\]}]/.test(v[a])) { if (quote && /\w/.test(v[a - 1] || "")) return; e.preventDefault(); insert(e.key + pairs[e.key]); code.setSelectionRange(a + 1, a + 1); }
    }
  });

  /* ---------- find / replace ---------- */
  function showFind() { $("findBar").hidden = false; var s = code.value.slice(code.selectionStart, code.selectionEnd); if (s && s.indexOf("\n") < 0) $("findText").value = s; $("findText").focus(); $("findText").select(); }
  function findNext() {
    var q = $("findText").value.toLowerCase(), v = code.value.toLowerCase(); if (!q) return;
    var i = v.indexOf(q, code.selectionEnd); if (i < 0) i = v.indexOf(q);
    if (i < 0) return S.toast("Not found"); select(i, i + q.length);
  }
  function replaceOne() { var q = $("findText").value.toLowerCase(); if (q && code.value.slice(code.selectionStart, code.selectionEnd).toLowerCase() === q) insert($("replaceText").value); findNext(); }
  function replaceAll() {
    var q = $("findText").value; if (!q) return;
    var rep = $("replaceText").value, n = 0, out = code.value.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), function () { n++; return rep; });
    if (n) insert(out, 0, code.value.length); S.toast(n + " replaced");
  }
  $("findText").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); findNext(); } if (e.key === "Escape") $("findBar").hidden = true; });

  /* ---------- panel: output / preview / terminal ---------- */
  var term = null;
  function panel(name) {
    main.classList.remove("panel-hidden");
    ["output", "input", "preview", "terminal"].forEach(function (n) { $("panel-" + n).hidden = n !== name; });
    main.querySelectorAll("[data-panel]").forEach(function (b) { b.classList.toggle("is-active", b.getAttribute("data-panel") === name); });
    if (name === "terminal") { if (!term) term = S.Terminal($("panel-terminal")); term.focus(); }
  }
  function log(kind, msg) { var o = $("panel-output"); o.appendChild(el("div", "term__out" + (kind === "error" ? " is-err" : kind === "warn" ? " is-warn" : kind === "dim" ? " is-dim" : ""), msg)); o.scrollTop = o.scrollHeight; }
  function inline(s) { return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>"); }
  function markdown(src) {
    var out = [], list = false, pre = false;
    src.split("\n").forEach(function (l) {
      if (/^```/.test(l)) { if (list) { out.push("</ul>"); list = false; } out.push(pre ? "</pre>" : "<pre>"); pre = !pre; return; }
      if (pre) { out.push(esc(l) + "\n"); return; }
      var li = l.match(/^\s*[-*] (.*)/), h = l.match(/^(#{1,4}) (.*)/);
      if (li) { if (!list) { out.push("<ul>"); list = true; } out.push("<li>" + inline(li[1]) + "</li>"); return; }
      if (list) { out.push("</ul>"); list = false; }
      if (h) out.push("<h" + h[1].length + ">" + inline(h[2]) + "</h" + h[1].length + ">");
      else if (l.trim()) out.push("<p>" + inline(l) + "</p>");
    });
    if (list) out.push("</ul>"); if (pre) out.push("</pre>");
    return out.join("");
  }
  function preview(doc) {
    var host = $("panel-preview"); host.textContent = "";
    var f = document.createElement("iframe"); f.setAttribute("sandbox", "allow-scripts"); f.title = "Preview"; f.srcdoc = doc; host.appendChild(f); panel("preview");
  }
  function buildHtml(p) {
    var dir = FS.parent(p);
    function local(ref) { if (/^([a-z]+:|\/\/)/i.test(ref)) return null; var f = FS.resolve(dir, ref); return FS.isFile(f) ? text(f) : null; }
    return text(p)
      .replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi, function (m, ref) { var c = /stylesheet/i.test(m) ? local(ref) : null; return c == null ? m : "<style>" + c + "</style>"; })
      .replace(/<script\b[^>]*src=["']([^"']+)["'][^>]*><\/script>/gi, function (m, ref) { var c = local(ref); return c == null ? m : "<script>" + c.replace(/<\/script/gi, "<\\/script") + "<\/script>"; });
  }
  var stopRun = null;
  function run() {
    if (!active) return S.toast("Open a file first");
    if (stopRun) stopRun(); stopRun = null;
    var L = lang(active), v = text(active), out = $("panel-output");
    if (L === "HTML") return preview(buildHtml(active));
    if (L === "Markdown") return preview("<meta charset='utf-8'><style>body{font-family:system-ui;background:#fff;color:#1a1020;padding:12px 18px;line-height:1.6}pre{background:#f3ecfa;padding:10px}</style>" + markdown(v));
    if (L === "CSS") return preview("<style>" + v + "</style><h1>Heading</h1><p>Sample paragraph with <a href='#'>a link</a>.</p><button>Button</button><ul><li>One</li><li>Two</li></ul>");
    panel("output"); out.textContent = "";
    log("dim", "› run " + active);
    var x = ext(active);
    if (S.langs.runnable[x]) { stopRun = S.runCode(x, v, $("stdin").value, log, function () { stopRun = null; log("dim", "› finished"); }); return; }
    if (L === "JSON") { try { JSON.parse(v); log("log", "✓ Valid JSON"); } catch (e) { log("error", e.message); } return; }
    var loc = S.langs.local[x];
    if (!loc) return log("warn", L + " has no runner here. These run: JS, TS, Python, Lua, SQL, CoffeeScript, Brainfuck, HTML, CSS, Markdown, JSON.");
    log("warn", loc[0] + " needs a compiler that cannot run in a web page. Download the file and run it on your PC:");
    log("log", loc[1].replace(/FILE/g, FS.base(active)));
  }
  function format() {
    if (!active) return;
    var out;
    if (lang(active) === "JSON") { try { out = JSON.stringify(JSON.parse(code.value), null, 2) + "\n"; } catch (e) { return S.toast("Invalid JSON"); } }
    else out = code.value.replace(/[ \t]+$/gm, "").replace(/\n*$/, "\n");
    if (out !== code.value) insert(out, 0, code.value.length); S.toast("Formatted");
  }

  var aiCtl = null;
  function askAI() {
    if (!active) return S.toast("Open a file first");
    panel("output"); var o = $("panel-output"); o.textContent = "";
    var box = el("div", "term__out", "AI is thinking…"); o.appendChild(box);
    if (aiCtl) aiCtl.abort(); aiCtl = new AbortController();
    S.ai("Explain this file briefly, point out bugs and show fixes. Plain text only. File: " + active + "\n\n" + code.value.slice(0, 60000), function (t) { box.textContent = t; o.scrollTop = 0; }, aiCtl.signal)
      .catch(function (e) { box.textContent = "⚠ " + e.message; });
  }
  var ACTIONS = {
    stop: function () { if (stopRun) { stopRun(); stopRun = null; } else S.toast("Nothing is running"); },
    ai: askAI,
    run: run, save: function () { save(); }, saveAll: saveAll, newFile: function () { newFile(false); }, newFolder: function () { newFile(true); },
    rename: renameFile, remove: deleteFile, format: format, find: showFind, findNext: findNext, replace: replaceOne, replaceAll: replaceAll,
    closeFind: function () { $("findBar").hidden = true; },
    comment: function () { if (active) toggleComment(); },
    wrap: function () { wrap = !wrap; renderEditor(); persist(); },
    bigger: function () { fontSize = Math.min(24, fontSize + 1); renderEditor(); persist(); },
    smaller: function () { fontSize = Math.max(11, fontSize - 1); renderEditor(); persist(); },
    copy: function () { if (active) S.copyText(code.value, "File copied"); },
    download: function () { if (active) S.download(FS.base(active), code.value); },
    upload: function () { $("fileOpen").click(); },
    sidebar: function () { main.classList.toggle("side-hidden"); },
    panel: function () { main.classList.toggle("panel-hidden"); },
    terminal: function () { panel("terminal"); },
    full: function () { main.classList.toggle("is-full"); document.body.classList.toggle("no-scroll", main.classList.contains("is-full")); },
    palette: function () { S.palette(commands(), "Type a command…"); },
    files: function () { S.palette(FS.files().map(function (p) { return { label: p, run: function () { open(p); } }; }), "File name…"); }
  };
  function commands() {
    return (window.claude ? [["AI: explain / fix file", "ai"]] : []).concat([["Run file", "run", "F5"], ["Stop program", "stop"], ["Save", "save", "Ctrl+S"], ["Save all", "saveAll"], ["New file", "newFile"], ["New folder", "newFolder"], ["Open file from computer", "upload"], ["Go to file", "files", "Ctrl+P"], ["Find / Replace", "find", "Ctrl+F"], ["Toggle comment", "comment", "Ctrl+/"], ["Format document", "format"], ["Rename file", "rename"], ["Delete file", "remove"], ["Copy file contents", "copy"], ["Download file", "download"], ["Toggle word wrap", "wrap"], ["Bigger font", "bigger"], ["Smaller font", "smaller"], ["Toggle sidebar", "sidebar", "Ctrl+B"], ["Toggle panel", "panel"], ["Open terminal", "terminal"], ["Full screen editor", "full"]])
      .map(function (c) { return { label: c[0], hint: c[2], run: ACTIONS[c[1]] }; })
      .concat(S.themes.map(function (t) { return { label: "Color theme: " + t.name, run: function () { S.applyTheme(t.id); } }; }));
  }
  main.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act],[data-view],[data-panel]"); if (!b) return;
    if (b.dataset.act) ACTIONS[b.dataset.act]();
    else if (b.dataset.view) showView(b.dataset.view);
    else panel(b.dataset.panel);
  });
  $("fileOpen").addEventListener("change", function (e) {
    var f = e.target.files[0]; e.target.value = ""; if (!f) return;
    if (f.size > 300000) return S.toast("The file is larger than 300 KB");
    var r = new FileReader();
    r.onload = function () { var p = FS.resolve("/", f.name); if (FS.isFile(p)) p = FS.resolve("/", "copy-" + Date.now().toString(36) + "-" + f.name); var er = FS.write(p, r.result); if (er) return S.toast(er); open(p); };
    r.readAsText(f);
  });
  document.addEventListener("keydown", function (e) {
    if (location.hash !== "#studio") return;
    var k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    var inTerm = e.target.classList && e.target.classList.contains("term__input");
    if (e.key === "F5" && !e.ctrlKey) { e.preventDefault(); run(); }
    else if (e.key === "F1") { e.preventDefault(); ACTIONS.palette(); }
    else if (mod && e.shiftKey && k === "p") { e.preventDefault(); ACTIONS.palette(); }
    else if (mod && k === "p") { e.preventDefault(); ACTIONS.files(); }
    else if (mod && k === "s") { e.preventDefault(); save(); }
    else if (mod && k === "f") { e.preventDefault(); showFind(); }
    else if (mod && k === "b" && !inTerm) { e.preventDefault(); ACTIONS.sidebar(); }
    else if (e.key === "Escape" && main.classList.contains("is-full") && e.target !== code) ACTIONS.full();
  });

  FS.onChange(function (why, path) {
    if (why === "reset") { tabs = ["/readme.md"]; active = tabs[0]; drafts = {}; selectedDir = "/"; }
    else if (why === "write") delete drafts[path];
    tabs = tabs.filter(FS.isFile);
    Object.keys(drafts).forEach(function (p) { if (!FS.isFile(p)) delete drafts[p]; });
    if (tabs.indexOf(active) < 0) active = tabs[0] || null;
    if (!FS.isDir(selectedDir)) selectedDir = "/";
    if (why !== "write" || path === active) renderEditor(); else renderTabs();
    persist();
  });
  S.openInStudio = function (p) { location.hash = "studio"; open(p); };
  S.leaveStudio = function () { if (main.classList.contains("is-full")) ACTIONS.full(); };
  if (window.innerWidth < 720) main.classList.add("side-hidden");
  renderEditor();
})();
