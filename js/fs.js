/* S7R shared helpers + virtual file system (Code Studio and Terminal share it) */
(function () {
  "use strict";
  var S = window.S7R = window.S7R || {};
  S.$ = function (id) { return document.getElementById(id); };
  S.el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  S.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  S.load = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  S.store = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  var downloads = null;
  if (window.claude && window.claude.use) window.claude.use("downloads").then(function (d) { downloads = d; }, function () {});
  S.download = function (filename, data) {
    if (!downloads) {
      if (window.claude) { S.toast("Download is not available in this view. Use Copy."); return; }
      var blob = data instanceof Blob ? data : new Blob([data]), url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000); S.toast("Saved: " + filename); return;
    }
    if (!/\.(gif|png|jpe?g|webp|mp4|webm|mov|txt|json|md|docx|pptx|epub|csv|ttf|html|svg|pdf|xlsx|zip|mp3|m4a)$/i.test(filename)) filename += ".txt";
    downloads.save({ filename: filename, data: data }).then(function () { S.toast("Saved: " + filename); }, function () { S.toast("Download was cancelled or blocked"); });
  };

  var SEED = {
    "/readme.md": "# S7R Code Studio\n\nThis is a small editor that runs in your browser.\n\n- **F5** or the Run button: JavaScript, HTML, Markdown, JSON\n- **Ctrl+S** save, **Ctrl+P** files, **F1** commands\n- The terminal and editor share **the same** files\n\nRuns: JS, TS, Python, Lua, SQL, CoffeeScript, Brainfuck, HTML.\n\nFiles are saved only in your browser.\n",
    "/src/hello.js": "// Press F5\nconst tools = ['Android', 'Telecom', 'Windows', 'Documents'];\n\nfunction greet(name) {\n  return `Built different: ${name}`;\n}\n\ntools.forEach((t, i) => console.log(i + 1, greet(t)));\n",
    "/web/index.html": "<!DOCTYPE html>\n<html>\n<body>\n  <link rel=\"stylesheet\" href=\"style.css\">\n  <h1>S7R-d</h1>\n  <button id=\"go\">Click me</button>\n  <p id=\"out\">0</p>\n  <script src=\"main.js\"></script>\n</body>\n</html>\n",
    "/web/style.css": "body {\n  font-family: system-ui, sans-serif;\n  background: #0f0615;\n  color: #f8f4fc;\n  text-align: center;\n}\nbutton {\n  padding: 10px 18px;\n  border: 0;\n  border-radius: 999px;\n  background: #e91e8c;\n  color: #fff;\n}\n",
    "/web/main.js": "let n = 0;\ndocument.getElementById('go').addEventListener('click', () => {\n  document.getElementById('out').textContent = ++n;\n});\n",
    "/scripts/check.ps1": "# Sample PowerShell (editing and highlighting only)\nparam([string]$Path = '.')\nGet-ChildItem -Path $Path -Filter *.ps1 |\n  ForEach-Object { Write-Host $_.Name }\n",
    "/src/main.py": "name = input()\nprint('Hello', name or 'friend')\nfor i in range(1, 4):\n    print(i, i * i)\n",
    "/src/app.ts": "interface Tool { name: string; uses: number }\nconst tools: Tool[] = [{ name: 'ADB', uses: 3 }, { name: 'CDR', uses: 5 }];\ntools.forEach((t) => console.log(`${t.name}: ${t.uses}`));\n",
    "/src/script.lua": "for i = 1, 3 do\n  print('Lua line ' .. i)\nend\n",
    "/data/query.sql": "CREATE TABLE tools(name TEXT, kind TEXT);\nINSERT INTO tools VALUES ('ADB','android'), ('PDF Merge','documents');\nSELECT * FROM tools ORDER BY name;\n",
    "/data/sample.json": "{\n  \"name\": \"S7R-d\",\n  \"focus\": [\"android\", \"telecom\", \"windows\", \"documents\", \"web\"]\n}\n"
  };

  var saved = S.load("s7r-fs", null);
  var valid = saved && saved.files && saved.dirs;
  var files = valid ? saved.files : null, dirs = valid ? saved.dirs : null, listeners = [];
  function seed() {
    files = {}; dirs = { "/": 1 };
    Object.keys(SEED).forEach(function (p) { files[p] = SEED[p]; var a = p.split("/"); for (var i = 2; i < a.length; i++) dirs[a.slice(0, i).join("/")] = 1; });
  }
  if (!files) seed();
  else ["/src/main.py", "/src/app.ts", "/src/script.lua", "/data/query.sql"].forEach(function (p) { if (!Object.prototype.hasOwnProperty.call(files, p) && dirs[p.slice(0, p.lastIndexOf("/"))] && !S.load("s7r-v2", false)) files[p] = SEED[p]; });
  S.store("s7r-v2", true);
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  var warned = false;
  function changed(why, path) {
    if (!S.store("s7r-fs", { files: files, dirs: dirs }) && !warned) { warned = true; if (S.toast) S.toast("Browser storage is off. Files will be lost on reload."); }
    listeners.forEach(function (f) { f(why, path); });
  }

  var FS = S.fs = {
    resolve: function (cwd, p) {
      if (!p || p === "~") return "/";
      var parts = (p.charAt(0) === "/" ? p : p.indexOf("~/") === 0 ? p.slice(1) : cwd + "/" + p).split("/"), out = [];
      parts.forEach(function (s) { if (!s || s === ".") return; if (s === "..") out.pop(); else out.push(s); });
      return "/" + out.join("/");
    },
    parent: function (p) { return p.slice(0, p.lastIndexOf("/")) || "/"; },
    base: function (p) { return p.slice(p.lastIndexOf("/") + 1); },
    isFile: function (p) { return has(files, p); },
    isDir: function (p) { return has(dirs, p); },
    read: function (p) { return has(files, p) ? files[p] : null; },
    files: function () { return Object.keys(files).sort(); },
    list: function (d) {
      var pre = d === "/" ? "/" : d + "/";
      function kids(o) { return Object.keys(o).filter(function (p) { return p !== "/" && p.indexOf(pre) === 0 && p.slice(pre.length).indexOf("/") === -1; }).sort(); }
      return { dirs: kids(dirs), files: kids(files) };
    },
    write: function (p, c) {
      if (has(dirs, p)) return "is a directory";
      if (!has(dirs, FS.parent(p))) return "no such directory";
      var isNew = !has(files, p); files[p] = String(c); changed(isNew ? "create" : "write", p); return "";
    },
    mkdir: function (p) {
      if (has(files, p) || has(dirs, p)) return "already exists";
      if (!has(dirs, FS.parent(p))) return "no such directory";
      dirs[p] = 1; changed("create", p); return "";
    },
    remove: function (p) {
      if (p === "/") return "cannot remove root";
      if (has(files, p)) delete files[p];
      else if (has(dirs, p)) {
        Object.keys(files).forEach(function (k) { if (k.indexOf(p + "/") === 0) delete files[k]; });
        Object.keys(dirs).forEach(function (k) { if (k === p || k.indexOf(p + "/") === 0) delete dirs[k]; });
      } else return "no such file or directory";
      changed("remove", p); return "";
    },
    move: function (a, b) {
      if (!has(files, a)) return "only files can be moved";
      if (has(dirs, b)) b = FS.resolve(b, FS.base(a));
      if (a === b) return "";
      if (!has(dirs, FS.parent(b)) || has(dirs, b)) return "invalid destination";
      files[b] = files[a]; delete files[a]; changed("remove", a); return "";
    },
    reset: function () { seed(); changed("reset", "/"); },
    onChange: function (f) { listeners.push(f); }
  };

  /* Run JavaScript in a throw-away Worker: no page access, killed after 5s */
  S.runJS = function (code, out, done) {
    var pre = "const __s=v=>{if(typeof v==='string')return v;if(v instanceof Error)return v.stack||String(v);try{const j=JSON.stringify(v);return j===undefined?String(v):j}catch(e){return String(v)}};" +
      "for(const k of ['log','info','warn','error','debug','table'])console[k]=(...a)=>postMessage({k,t:a.map(__s).join(' ')});" +
      "onerror=m=>{postMessage({k:'error',t:String(m)});postMessage({end:1});return true};onunhandledrejection=e=>postMessage({k:'error',t:String(e.reason)});\n";
    var url = URL.createObjectURL(new Blob([pre, code, "\n;setTimeout(()=>postMessage({end:1}),250);"], { type: "text/javascript" }));
    var w, finished = false, count = 0, timer;
    function end(msg) { if (finished) return; finished = true; clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); if (msg) out("error", msg); if (done) done(); }
    try { w = new Worker(url); } catch (e) { out("error", "Code could not run in this browser: " + e.message); if (done) done(); return; }
    w.onmessage = function (e) { if (e.data.end) return end(); if (++count > 500) return end("Output limit (500 lines) — stopped"); out(e.data.k, e.data.t); };
    w.onerror = function (e) { e.preventDefault(); end((e.message || "Script error") + (e.lineno > 1 ? " (line " + (e.lineno - 1) + ")" : "")); };
    timer = setTimeout(function () { end("Timeout: more than 5 seconds, stopped"); }, 5000);
  };
})();
