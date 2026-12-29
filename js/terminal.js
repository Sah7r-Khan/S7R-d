/* S7R terminal: a simulated shell over the virtual file system */
(function () {
  "use strict";
  var S = window.S7R, FS = S.fs, el = S.el;
  var PAGES = ["home", "projects", "services", "tools", "media", "studio", "terminal", "guides", "contact"];
  var history = S.load("s7r-history", []);
  if (!Array.isArray(history)) history = [];

  function Terminal(host) {
    var cwd = "/", prev = "/", hpos = history.length, started = Date.now();
    var screen = el("div", "term__screen"), form = el("form", "term__line"), prompt = el("label", "term__prompt"), input = el("input", "term__input");
    input.setAttribute("data-nohot", ""); input.autocomplete = "off"; input.spellcheck = false; input.setAttribute("autocapitalize", "off"); input.setAttribute("aria-label", "Terminal command");
    screen.setAttribute("aria-live", "polite");
    form.appendChild(prompt); form.appendChild(input); host.appendChild(screen); host.appendChild(form);

    function setPrompt() { prompt.textContent = "s7r@studio:" + (cwd === "/" ? "~" : "~" + cwd) + "$"; }
    function print(text, cls) { var n = el("div", "term__out" + (cls ? " " + cls : ""), text); screen.appendChild(n); while (screen.childNodes.length > 600) screen.removeChild(screen.firstChild); screen.scrollTop = screen.scrollHeight; return n; }
    function link(label, href) { var n = print(""), a = el("a", "term__link", label); a.href = href; if (/^https/.test(href)) { a.target = "_blank"; a.rel = "noopener"; } n.appendChild(a); screen.scrollTop = screen.scrollHeight; }
    function R(p) { return FS.resolve(cwd, p); }
    function fail(cmd, msg) { var e = new Error(cmd + ": " + msg); e.shell = true; throw e; }
    function need(a, cmd, usage) { if (!a.length) fail(cmd, "usage: " + usage); }
    function content(cmd, args, stdin) {
      if (!args.length) { if (stdin != null) return stdin; fail(cmd, "give a file name"); }
      return args.map(function (f) { var c = FS.read(R(f)); if (c == null) fail(cmd, f + ": no such file"); return c; }).join("\n");
    }
    function lines(t) { var a = t.split("\n"); if (a.length && a[a.length - 1] === "") a.pop(); return a; }
    function count(args) { var n = 10; if (args[0] === "-n") { n = Math.max(0, parseInt(args[1], 10) || 0); args = args.slice(2); } return { n: n, args: args }; }
    function sha(t) {
      if (!window.crypto || !crypto.subtle) return Promise.resolve("sha256: not available in this browser");
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); });
    }
    function calc(src) {
      var t = src.match(/\d+\.?\d*|\.\d+|\*\*|[-+*\/%()]/g) || [], i = 0;
      if (t.join("") !== src.replace(/\s+/g, "")) fail("calc", "only numbers and + - * / % ** ( )");
      function prim() { var x = t[i++]; if (x === "(") { var v = add(); if (t[i++] !== ")") fail("calc", "bracket missing"); return v; } if (x === "-") return -prim(); if (x === "+") return prim(); var n = parseFloat(x); if (isNaN(n)) fail("calc", "invalid expression"); return n; }
      function pow() { var v = prim(); if (t[i] === "**") { i++; return Math.pow(v, pow()); } return v; }
      function mul() { var v = pow(); while (t[i] === "*" || t[i] === "/" || t[i] === "%") { var o = t[i++], r = pow(); v = o === "*" ? v * r : o === "/" ? v / r : v % r; } return v; }
      function add() { var v = mul(); while (t[i] === "+" || t[i] === "-") { var o = t[i++], r = mul(); v = o === "+" ? v + r : v - r; } return v; }
      var res = add(); if (i !== t.length) fail("calc", "invalid expression"); return String(res);
    }

    function runFile(f, stdin) {
      var p = R(f); if (!FS.isFile(p)) fail("run", "no such file: " + f);
      var ext = p.split(".").pop().toLowerCase();
      if (!S.langs.runnable[ext]) fail("run", S.langs.local[ext] ? "needs your own computer: " + S.langs.local[ext][1].replace(/FILE/g, FS.base(p)) : "unsupported file type, see: langs");
      return new Promise(function (res) {
        S.runCode(ext, FS.read(p), stdin, function (type, text) { print(text, type === "error" ? "is-err" : type === "dim" ? "is-dim" : ""); }, function () { res(""); });
      });
    }

    var CMDS = {
      run: ["run a code file in any supported language", function (a) { need(a, "run", "run <file> [input...]"); return runFile(a[0], a.slice(1).join("\n")); }],
      python: ["run a Python file", function (a) { need(a, "python", "python <file.py>"); return runFile(a[0], a.slice(1).join("\n")); }],
      langs: ["languages you can run", function () {
        var got = S.load("s7r-installed", []), c = S.cloudLangs;
        return "In your browser (install <ext>):\n  " + ["js", "ts", "py", "lua", "sql", "coffee", "bf"].map(function (k) { return k + (k === "js" || got.indexOf(k) > -1 ? " [installed]" : ""); }).join("  ") +
          "\n\nCompiled online (ready, no install):\n  " + Object.keys(c).map(function (k) { return k + "=" + c[k][0]; }).join("  ");
      }],
      install: ["download a language runtime: install py", function (a) {
        need(a, "install", "install <py|ts|lua|sql|coffee|bf>");
        var k = { python: "py", typescript: "ts" }[a[0]] || a[0];
        if (S.cloudLangs[k]) return S.cloudLangs[k][0] + " runs online, nothing to install. Use: run file." + k;
        var probe = { py: "print('ok')", ts: "console.log('ok')", lua: "print('ok')", sql: "select 1", coffee: "console.log 'ok'", bf: "+" }[k];
        if (!probe) fail("install", "unknown language, see: langs");
        return new Promise(function (res) {
          var bad = false;
          S.runCode(k, probe, "", function (type, text) { if (type === "error") { bad = true; print(text, "is-err"); } else if (type === "dim") print(text, "is-dim"); }, function () {
            if (!bad) { var got = S.load("s7r-installed", []); if (got.indexOf(k) < 0) { got.push(k); S.store("s7r-installed", got); } }
            res(bad ? "install failed" : k + " is ready");
          });
        });
      }],
      ext: ["extensions: ext list | install <url> | run <name> <file> | remove <name>", async function (a) {
        var dir = "/extensions/", sub = a[0];
        if (sub === "install") {
          var url; try { url = new URL(a[1]); } catch (e) { fail("ext", "give an https:// link to a .js file"); }
          if (url.protocol !== "https:") fail("ext", "only https links are allowed");
          url = url.href.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\//, "https://raw.githubusercontent.com/$1/");
          var res; try { res = await fetch(url); } catch (e) { fail("ext", "download failed (the site may block other websites)"); }
          if (!res.ok) fail("ext", "download failed: " + res.status);
          var src = await res.text(); if (src.length > 200000) fail("ext", "file is too large");
          var file = (url.split("/").pop().split("?")[0] || "extension").replace(/[^\w.-]/g, "_"); if (!/\.js$/.test(file)) file += ".js";
          if (!window.confirm("Install " + file + " from " + url + "?\nIt can read the files you run it on. Only install code you trust.")) return "cancelled";
          if (!FS.isDir("/extensions")) FS.mkdir("/extensions");
          var err = FS.write(dir + file, src); if (err) fail("ext", err);
          return "installed " + file + ". Its commands: ext list";
        }
        var files = FS.isDir("/extensions") ? FS.list("/extensions").files.filter(function (p) { return /\.js$/.test(p); }) : [];
        var names = function (p) { return new Promise(function (r) { S.ext.list(FS.read(p), function (d) { r(d.names || []); }); }); };
        if (!sub || sub === "list") {
          var lines = [];
          for (var i = 0; i < files.length; i++) lines.push(FS.base(files[i]) + ": " + ((await names(files[i])).join(", ") || "(no commands)"));
          return lines.join("\n") || "no extensions. Try: ext install <url>";
        }
        if (sub === "remove") { var p = dir + String(a[1]).replace(/\.js$/, "") + ".js"; if (!FS.isFile(p)) fail("ext", "not installed"); FS.remove(p); return "removed"; }
        if (sub === "run") {
          var cmd = a.slice(1, -1).join(" "), target = R(a[a.length - 1] || "");
          if (!cmd || !FS.isFile(target)) fail("ext", "ext run <command name> <file>");
          for (var j = 0; j < files.length; j++) if ((await names(files[j])).indexOf(cmd) > -1) {
            var out = await new Promise(function (r) { S.ext.call(FS.read(files[j]), cmd, FS.read(target), "", r); });
            if (out.error) fail("ext", out.error);
            return out.result == null ? "done" : out.result;
          }
          fail("ext", "no such command, see: ext list");
        }
        fail("ext", "ext list | install <url> | run <name> <file> | remove <name>");
      }],
      help: ["list of commands", function () { return Object.keys(CMDS).map(function (k) { return (k + "            ").slice(0, 12) + CMDS[k][0]; }).join("\n") + "\n\nPipes |   Redirect > >>   Chain ; &&   Tab = complete   ↑↓ = history   Ctrl+L = clear"; }],
      man: ["details of one command", function (a) { need(a, "man", "man <command>"); if (!CMDS[a[0]]) fail("man", "unknown command"); return a[0] + " — " + CMDS[a[0]][0]; }],
      ls: ["list files [-l]", function (a) {
        var l = a.indexOf("-l") > -1, args = a.filter(function (x) { return x.charAt(0) !== "-"; }), d = R(args[0] || ".");
        if (FS.isFile(d)) return FS.base(d);
        if (!FS.isDir(d)) fail("ls", "no such directory");
        var c = FS.list(d), items = c.dirs.map(function (p) { return FS.base(p) + "/"; }).concat(c.files.map(function (p) { return l ? (FS.base(p) + "                        ").slice(0, 24) + FS.read(p).length + " chars" : FS.base(p); }));
        return items.join(l ? "\n" : "   ");
      }],
      cd: ["change folder", function (a) { var d = a[0] === "-" ? prev : R(a[0]); if (!FS.isDir(d)) fail("cd", "no such directory: " + a[0]); prev = cwd; cwd = d; setPrompt(); }],
      pwd: ["current folder", function () { return cwd; }],
      tree: ["folder tree", function (a) {
        var root = R(a[0] || "."), out = [root];
        if (!FS.isDir(root)) fail("tree", "no such directory");
        (function walk(d, pre) { var c = FS.list(d), all = c.dirs.concat(c.files); all.forEach(function (p, i) { var last = i === all.length - 1; out.push(pre + (last ? "└── " : "├── ") + FS.base(p)); if (FS.isDir(p)) walk(p, pre + (last ? "    " : "│   ")); }); })(root, "");
        return out.join("\n");
      }],
      find: ["find files by name", function (a) { var q = (a[0] || "").toLowerCase(); return FS.files().filter(function (p) { return p.toLowerCase().indexOf(q) > -1; }).join("\n"); }],
      cat: ["read a file", function (a, s) { return content("cat", a, s); }],
      head: ["first lines [-n N]", function (a, s) { var c = count(a); return lines(content("head", c.args, s)).slice(0, c.n).join("\n"); }],
      tail: ["last lines [-n N]", function (a, s) { var c = count(a); return c.n ? lines(content("tail", c.args, s)).slice(-c.n).join("\n") : ""; }],
      wc: ["count lines, words, chars", function (a, s) { var t = content("wc", a, s); return lines(t).length + " lines  " + (t.trim() ? t.trim().split(/\s+/).length : 0) + " words  " + t.length + " chars"; }],
      grep: ["text search [-i]", function (a, s) {
        var ci = a[0] === "-i"; if (ci) a = a.slice(1); need(a, "grep", "grep [-i] <text> [file]");
        var q = ci ? a[0].toLowerCase() : a[0];
        return lines(content("grep", a.slice(1), s)).filter(function (l) { return (ci ? l.toLowerCase() : l).indexOf(q) > -1; }).join("\n");
      }],
      sort: ["sort lines", function (a, s) { return lines(content("sort", a, s)).sort().join("\n"); }],
      uniq: ["remove duplicate lines", function (a, s) { return lines(content("uniq", a, s)).filter(function (l, i, all) { return i === 0 || l !== all[i - 1]; }).join("\n"); }],
      echo: ["print text", function (a) { return a.join(" "); }],
      touch: ["new empty file", function (a) { need(a, "touch", "touch <file>"); a.forEach(function (f) { var p = R(f); if (!FS.isFile(p)) { var e = FS.write(p, ""); if (e) fail("touch", e); } }); }],
      mkdir: ["new folder", function (a) { need(a, "mkdir", "mkdir <name>"); a.forEach(function (d) { var e = FS.mkdir(R(d)); if (e) fail("mkdir", e); }); }],
      rm: ["delete (folder: -r)", function (a) {
        var r = /^-r/.test(a[0] || ""); if (r) a = a.slice(1); need(a, "rm", "rm [-r] <path>");
        a.forEach(function (f) { var p = R(f); if (FS.isDir(p) && !r) fail("rm", f + " is a folder, use rm -r"); var e = FS.remove(p); if (e) fail("rm", e); });
        if (!FS.isDir(cwd)) { cwd = "/"; setPrompt(); }
      }],
      mv: ["move or rename", function (a) { if (a.length !== 2) fail("mv", "usage: mv <from> <to>"); var e = FS.move(R(a[0]), R(a[1])); if (e) fail("mv", e); }],
      cp: ["copy a file", function (a) { if (a.length !== 2) fail("cp", "usage: cp <from> <to>"); var t = content("cp", [a[0]]), d = R(a[1]); if (FS.isDir(d)) d = FS.resolve(d, FS.base(R(a[0]))); var e = FS.write(d, t); if (e) fail("cp", e); }],
      code: ["open a file in Code Studio", function (a) { need(a, "code", "code <file>"); var p = R(a[0]); if (!FS.isFile(p)) { var e = FS.write(p, ""); if (e) fail("code", e); } S.openInStudio(p); return "opened " + p; }],
      node: ["run a JavaScript file", function (a) {
        need(a, "node", "node <file.js>"); var t = content("node", [a[0]]);
        return new Promise(function (res) { S.runJS(t, function (k, m) { print(m, k === "error" ? "is-err" : k === "warn" ? "is-warn" : ""); }, function () { res(""); }); });
      }],
      js: ["JavaScript expression", function (a) {
        need(a, "js", "js '<expression>'");
        return new Promise(function (res) { S.runJS("console.log(" + a.join(" ") + ")", function (k, m) { print(m, k === "error" ? "is-err" : ""); }, function () { res(""); }); });
      }],
      calc: ["calculator", function (a) { need(a, "calc", "calc '2*(3+4)'"); return calc(a.join(" ")); }],
      base64: ["encode [-d decode]", function (a, s) {
        var d = a[0] === "-d"; if (d) a = a.slice(1); var t = a.length ? a.join(" ") : s; if (t == null) fail("base64", "give some text");
        try { if (d) return new TextDecoder().decode(Uint8Array.from(atob(t.trim()), function (c) { return c.charCodeAt(0); })); var b = ""; new TextEncoder().encode(t).forEach(function (x) { b += String.fromCharCode(x); }); return btoa(b); }
        catch (e) { fail("base64", "invalid input"); }
      }],
      sha256: ["SHA-256 hash", function (a, s) { var t = a.length ? a.join(" ") : s; if (t == null) fail("sha256", "give some text"); return sha(t); }],
      uuid: ["random UUID", function () { var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; var h = Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, "0"); }).join(""); return h.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5"); }],
      date: ["date/time (PKT)", function () { return new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "full", timeStyle: "medium" }) + " PKT"; }],
      uptime: ["terminal session time", function () { var s = Math.floor((Date.now() - started) / 1000); return Math.floor(s / 60) + "m " + (s % 60) + "s"; }],
      whoami: ["user", function () { return "visitor"; }],
      about: ["about S7R-d", function () { return "Saghir Ahmad — S7R-d [Built Different]\nAndroid & ADB tooling, telecom analytics, Windows automation, document workflows.\nPeshawar, Pakistan"; }],
      neofetch: ["system card", function () { return "  ⚡ S7R-d\n  ──────────────\n  OS:     S7R Web Shell (simulated)\n  Theme:  " + document.documentElement.getAttribute("data-theme") + "\n  Files:  " + FS.files().length + "\n  Repos:  " + S.projects.length + " featured\n  Screen: " + window.innerWidth + "×" + window.innerHeight; }],
      projects: ["list of projects", function (a) { var q = a.join(" ").toLowerCase(); S.projects.forEach(function (p) { if (!q || (p.name + p.tags.join(" ") + p.focus.join(" ")).toLowerCase().indexOf(q) > -1) link(p.icon + " " + p.repo + "  [" + p.lang + "]", S.gh + p.repo); }); }],
      contact: ["contact links", function () { link("WhatsApp: +923119270763", "https://wa.me/923119270763"); link("Email: sgramdkhn@gmail.com", "mailto:sgramdkhn@gmail.com"); link("GitHub: Sah7r-Khan", S.gh); }],
      open: ["open a page: open tools", function (a) { if (PAGES.indexOf(a[0]) < 0) fail("open", "pages: " + PAGES.join(", ")); location.hash = a[0]; }],
      theme: ["change theme", function (a) { var ids = S.themes.map(function (t) { return t.id; }); if (ids.indexOf(a[0]) < 0) return "themes: " + ids.join(", "); S.applyTheme(a[0]); return "theme: " + a[0]; }],
      history: ["past commands [-c clear]", function (a) { if (a[0] === "-c") { history.length = 0; hpos = 0; S.store("s7r-history", history); return; } return history.map(function (h, i) { return (i + 1) + "  " + h; }).join("\n"); }],
      clear: ["clear the screen", function () { screen.textContent = ""; }],
      reset: ["restore the starting files (reset --yes)", function (a) { if (a[0] !== "--yes") return "All your files will be erased. Confirm: reset --yes"; FS.reset(); cwd = "/"; setPrompt(); return "files reset"; }]
    };

    /* tokenizer: quotes + operators */
    function lex(s) {
      var out = [], cur = "", q = "", has = false;
      function push() { if (has) out.push({ w: cur }); cur = ""; has = false; }
      for (var i = 0; i < s.length; i++) {
        var c = s[i];
        if (q) { if (c === q) q = ""; else cur += c; continue; }
        if (c === '"' || c === "'") { q = c; has = true; continue; }
        if (/\s/.test(c)) { push(); continue; }
        var two = s.substr(i, 2);
        if (two === ">>" || two === "&&") { push(); out.push({ op: two }); i++; continue; }
        if (c === "|" || c === ">" || c === ";") { push(); out.push({ op: c }); continue; }
        cur += c; has = true;
      }
      if (q) fail("shell", "quote was not closed");
      push(); return out;
    }

    async function exec(line) {
      var tokens = lex(line), chains = [], cur = { pipes: [[]], join: ";" }, redirect = null;
      for (var i = 0; i < tokens.length; i++) {
        var t = tokens[i];
        if (t.op === ";" || t.op === "&&") { cur.redirect = redirect; chains.push(cur); cur = { pipes: [[]], join: t.op }; redirect = null; }
        else if (t.op === "|") cur.pipes.push([]);
        else if (t.op) { var f = tokens[++i]; if (!f || f.op) fail("shell", "give a file name after the redirect"); redirect = { op: t.op, file: f.w }; }
        else cur.pipes[cur.pipes.length - 1].push(t.w);
      }
      cur.redirect = redirect; chains.push(cur);
      var ok = true;
      for (var c = 0; c < chains.length; c++) {
        var ch = chains[c]; if (ch.join === "&&" && !ok) continue;
        try {
          var data = null;
          for (var p = 0; p < ch.pipes.length; p++) {
            var argv = ch.pipes[p]; if (!argv.length) continue;
            var name = argv[0];
            if (!Object.prototype.hasOwnProperty.call(CMDS, name)) fail(name, "command not found (type help)");
            data = await CMDS[name][1](argv.slice(1), data);
          }
          if (ch.redirect) {
            var path = R(ch.redirect.file), old = ch.redirect.op === ">>" ? FS.read(path) || "" : "";
            var err = FS.write(path, old + (data || "") + "\n"); if (err) fail("shell", err);
          } else if (data != null && data !== "") print(data);
          ok = true;
        } catch (e) { ok = false; print(e.message, "is-err"); }
      }
    }

    function run(line) {
      print(prompt.textContent + " " + line, "is-cmd");
      if (!line.trim()) return;
      history.push(line); if (history.length > 100) history.shift(); hpos = history.length; S.store("s7r-history", history);
      input.disabled = true;
      exec(line).catch(function (e) { print(e.message, "is-err"); }).then(function () { input.disabled = false; screen.scrollTop = screen.scrollHeight; if (host.offsetParent && location.hash !== "#projects") input.focus({ preventScroll: true }); });
    }
    function complete() {
      var v = input.value, m = v.match(/(\S*)$/)[1], first = v.trim() === m, opts, head = "";
      if (first) opts = Object.keys(CMDS).filter(function (k) { return k.indexOf(m) === 0; }).map(function (k) { return k + " "; });
      else {
        var cut = m.lastIndexOf("/") + 1; head = m.slice(0, cut); var tail = m.slice(cut), d = R(head || ".");
        if (!FS.isDir(d)) return;
        var c = FS.list(d);
        opts = c.dirs.map(function (p) { return FS.base(p) + "/"; }).concat(c.files.map(function (p) { return FS.base(p) + " "; })).filter(function (n) { return n.indexOf(tail) === 0; });
      }
      if (!opts.length) return;
      var common = opts.reduce(function (a, b) { var i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
      input.value = v.slice(0, v.length - m.length) + head + common;
      if (opts.length > 1) print(opts.join("  "), "is-dim");
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; run(v); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp") { e.preventDefault(); if (hpos > 0) input.value = history[--hpos] || ""; }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (hpos < history.length) input.value = history[++hpos] || ""; }
      else if (e.key === "Tab" && input.value) { e.preventDefault(); complete(); }
      else if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); screen.textContent = ""; }
      else if (e.ctrlKey && e.key.toLowerCase() === "c" && input.selectionStart === input.selectionEnd) { e.preventDefault(); print(prompt.textContent + " " + input.value + "^C", "is-cmd"); input.value = ""; }
    });
    screen.addEventListener("click", function () { if (!String(window.getSelection())) input.focus({ preventScroll: true }); });
    setPrompt();
    print("S7R Web Shell: type 'help'. This shell is simulated in your browser and never touches your computer.", "is-dim");
    return { run: run, focus: function () { input.focus({ preventScroll: true }); } };
  }
  S.Terminal = Terminal;
})();
