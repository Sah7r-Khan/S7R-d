/* Language runtimes (each run happens in a throw-away Worker) + extensions */
(function () {
  "use strict";
  var S = window.S7R;
  var CDN = "https://cdn.jsdelivr.net/npm/", PY = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
  var COMMON = "const say=(k,t)=>postMessage({k:k,t:String(t)});const fin=()=>postMessage({end:1});" +
    "const fail=e=>{say('error',e&&e.message?e.message:e);fin()};\n";

  var MAIN = {
    python: COMMON + "onmessage=async e=>{const code=e.data.code,lines=e.data.stdin.split('\\n');let py=null;" +
      "try{importScripts('" + PY + "pyodide.js');py=await loadPyodide({indexURL:'" + PY + "'})}catch(err){say('warn','Full Python did not load, using lite Python (Skulpt).')}" +
      "try{if(py){py.setStdout({batched:s=>say('log',s)});py.setStderr({batched:s=>say('warn',s)});py.setStdin({stdin:()=>lines.length?lines.shift():null});try{await py.loadPackagesFromImports(code)}catch(x){}postMessage({ready:1});await py.runPythonAsync(code)}" +
      "else{importScripts('" + CDN + "skulpt@1.2.0/dist/skulpt.min.js','" + CDN + "skulpt@1.2.0/dist/skulpt-stdlib.js');let buf='';Sk.configure({__future__:Sk.python3,output:t=>{buf+=t;const p=buf.split('\\n');buf=p.pop();p.forEach(l=>say('log',l))},inputfun:()=>lines.shift()||'',inputfunTakesPrompt:false,read:f=>{if(!Sk.builtinFiles||!Sk.builtinFiles.files[f])throw 'File not found: '+f;return Sk.builtinFiles.files[f]}});postMessage({ready:1});await Sk.misceval.asyncToPromise(()=>Sk.importMainWithBody('main',false,code,true));if(buf)say('log',buf)}fin()}catch(err){say('error',String(err));fin()}};",
    lua: COMMON + "onmessage=e=>{try{self.window=self;importScripts('" + CDN + "fengari-web@0.1.4/dist/fengari-web.js');postMessage({ready:1});" +
      "const F=self.fengari,lua=F.lua,lx=F.lauxlib,L=lx.luaL_newstate();F.lualib.luaL_openlibs(L);" +
      "lua.lua_pushjsfunction(L,L2=>{const n=lua.lua_gettop(L2),a=[];for(let i=1;i<=n;i++){a.push(F.to_jsstring(lx.luaL_tolstring(L2,i)));lua.lua_pop(L2,1)}say('log',a.join('\\t'));return 0});lua.lua_setglobal(L,F.to_luastring('print'));" +
      "if(lx.luaL_dostring(L,F.to_luastring(e.data.code))!==0)say('error',F.to_jsstring(lua.lua_tostring(L,-1)));fin()}catch(x){fail(x)}};",
    sql: COMMON + "onmessage=async e=>{try{importScripts('" + CDN + "sql.js@1.10.3/dist/sql-asm.js');const Q=await initSqlJs();postMessage({ready:1});const db=new Q.Database();const r=db.exec(e.data.code);" +
      "r.forEach(t=>{const rows=[t.columns].concat(t.values).map(x=>x.map(v=>v===null?'NULL':String(v)));const w=t.columns.map((c,i)=>Math.min(40,Math.max(...rows.map(x=>x[i].length))));rows.forEach((x,n)=>{say('log',x.map((v,i)=>v.padEnd(w[i])).join(' | '));if(!n)say('dim',w.map(k=>'-'.repeat(k)).join('-+-'))});say('log','')});" +
      "if(!r.length)say('log','Query OK ('+db.getRowsModified()+' rows changed)');fin()}catch(x){fail(x)}};",
    typescript: COMMON + "onmessage=e=>{try{importScripts('" + CDN + "typescript@5.4.5/lib/typescript.js');postMessage({ready:1});const r=ts.transpileModule(e.data.code,{reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.None}});" +
      "const d=r.diagnostics||[];if(d.length){d.forEach(x=>say('error',ts.flattenDiagnosticMessageText(x.messageText,' ')));return fin()}postMessage({js:r.outputText})}catch(x){fail(x)}};",
    coffee: COMMON + "onmessage=e=>{try{self.window=self;importScripts('" + CDN + "coffeescript@2.7.0/lib/coffeescript-browser-compiler-legacy/coffeescript.js');postMessage({ready:1});postMessage({js:self.CoffeeScript.compile(e.data.code,{bare:true})})}catch(x){fail(x)}};",
    brainfuck: COMMON + "onmessage=e=>{postMessage({ready:1});const c=e.data.code.replace(/[^<>+\\-.,\\[\\]]/g,''),m=new Uint8Array(30000),j={},st=[];for(let i=0;i<c.length;i++){if(c[i]==='[')st.push(i);if(c[i]===']'){const o=st.pop();if(o===undefined)return fail('Unmatched ]');j[o]=i;j[i]=o}}if(st.length)return fail('Unmatched [');" +
      "let p=0,inp=0,out='';const s=e.data.stdin;for(let i=0;i<c.length;i++){const x=c[i];if(x==='>')p=(p+1)%30000;else if(x==='<')p=(p+29999)%30000;else if(x==='+')m[p]++;else if(x==='-')m[p]--;else if(x==='.'){out+=String.fromCharCode(m[p]);if(out.length>10000)break}else if(x===',')m[p]=inp<s.length?s.charCodeAt(inp++):0;else if(x==='['&&!m[p])i=j[i];else if(x===']'&&m[p])i=j[i]}say('log',out);fin()};"
  };

  var EXT = { js: "javascript", mjs: "javascript", ts: "typescript", py: "python", lua: "lua", sql: "sql", coffee: "coffee", bf: "brainfuck" };
  /* Not runnable in a browser: show the command for the user's own machine */
  /* compiled on wandbox.org (free public compiler service) */
  var CLOUD = {
    c: ["C", "gcc-13.2.0-c"], cpp: ["C++", "gcc-13.2.0"], java: ["Java", "openjdk-jdk-22+36"], cs: ["C#", "dotnetcore-8.0.402"], go: ["Go", "go-1.27.4"],
    rs: ["Rust", "rust-1.100.0"], php: ["PHP", "php-8.3.12"], rb: ["Ruby", "ruby-4.0.2"], swift: ["Swift", "swift-6.0.1"], pl: ["Perl", "perl-5.44.0"],
    hs: ["Haskell", "ghc-9.10.1"], sh: ["Bash", "bash"], zig: ["Zig", "zig-0.17.1"], nim: ["Nim", "nim-2.4.2"], jl: ["Julia", "julia-1.10.5"],
    r: ["R", "r-4.4.1"], scala: ["Scala", "scala-3.5.1"], d: ["D", "dmd-2.109.1"], ex: ["Elixir", "elixir-1.17.3"], pas: ["Pascal", "fpc-3.2.2"]
  };
  Object.keys(CLOUD).forEach(function (k) { EXT[k] = "cloud"; });
  var LOCAL = { kt: ["Kotlin", "kotlinc FILE -include-runtime -d app.jar && java -jar app.jar"], dart: ["Dart", "dart run FILE"], ps1: ["PowerShell", "powershell -File FILE"] };
  S.cloudLangs = CLOUD;

  function runCloud(ext, code, stdin, out, done) {
    var ctl = new AbortController(), over = false, timer = setTimeout(function () { ctl.abort(); }, 60000);
    function end() { if (over) return; over = true; clearTimeout(timer); if (done) done(); }
    if (!S.load("s7r-cloud-ok", false)) {
      if (!window.confirm("To run " + CLOUD[ext][0] + ", your code is sent to wandbox.org, a free public compiler service. Do not send passwords or private data. Continue?")) { out("warn", "Cancelled"); setTimeout(end, 0); return function () {}; }
      S.store("s7r-cloud-ok", true);
    }
    if (ext === "java") code = code.replace(/\bpublic\s+(?=(final\s+)?class\b)/g, "");
    out("dim", "Compiling on wandbox.org…");
    fetch("https://wandbox.org/api/compile.json", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal, body: JSON.stringify({ compiler: CLOUD[ext][1], code: code, stdin: stdin || "" }) })
      .then(function (r) { if (!r.ok) throw new Error("Compiler service error " + r.status); return r.json(); })
      .then(function (d) {
        if (over) return;
        if (d.compiler_error || d.compiler_message) out(d.status === "0" ? "warn" : "error", d.compiler_error || d.compiler_message);
        if (d.program_output) out("log", d.program_output.replace(/\n$/, ""));
        if (d.program_error) out("error", d.program_error.replace(/\n$/, ""));
        if (d.signal) out("error", "Stopped: " + d.signal);
        out("dim", "Exit code " + (d.status === undefined ? "?" : d.status)); end();
      })
      .catch(function (e) { if (over) return; out("error", e.name === "AbortError" ? "Timed out" : "Could not reach the compiler service. Check your internet."); end(); });
    return function () { out("error", "Stopped"); end(); ctl.abort(); };
  }
  S.langs = { runnable: EXT, local: LOCAL };

  /* returns a stop() function */
  S.runCode = function (ext, code, stdin, out, done) {
    var id = EXT[ext];
    if (!id) return null;
    if (id === "cloud") return runCloud(ext, code, stdin, out, done);
    if (id === "javascript") { S.runJS(code, out, done); return null; }
    var url = URL.createObjectURL(new Blob([MAIN[id]], { type: "text/javascript" })), w, timer, over = false, count = 0, inner = false;
    function end(msg) { if (over) return; over = true; clearTimeout(timer); if (w) w.terminate(); URL.revokeObjectURL(url); if (msg) out("error", msg); if (done && !inner) done(); }
    try { w = new Worker(url); } catch (e) { end("The runtime did not start in this browser: " + e.message); return null; }
    out("dim", "Loading runtime…");
    timer = setTimeout(function () { end("Runtime load timed out (90s). Check your internet."); }, 90000);
    w.onmessage = function (e) {
      var d = e.data;
      if (d.ready) { clearTimeout(timer); timer = setTimeout(function () { end("Timeout: 20 second — stopped"); }, 20000); return; }
      if (d.js !== undefined) { inner = true; end(); S.runJS(d.js, out, done); return; }
      if (d.end) return end();
      if (++count > 1000) return end("Output limit — stopped");
      out(d.k, d.t);
    };
    w.onerror = function (e) { e.preventDefault(); end(e.message || "The runtime could not load"); };
    w.postMessage({ code: code, stdin: stdin || "" });
    return function () { end("Stopped"); };
  };

  /* ---------- user extensions: /extensions/*.js, sandboxed in a Worker ---------- */
  function extWorker(source, msg, cb) {
    var pre = "const __c={};const command=(name,fn)=>{__c[String(name)]=fn};\n";
    var post = "\n;onmessage=async e=>{try{if(e.data.list)postMessage({names:Object.keys(__c)});else{const r=await __c[e.data.name](e.data.text,e.data.selection);postMessage({result:r===undefined?null:String(r)})}}catch(x){postMessage({error:String(x)})}};";
    var url = URL.createObjectURL(new Blob([pre, source, post], { type: "text/javascript" })), w, t;
    function end(r) { clearTimeout(t); if (w) w.terminate(); URL.revokeObjectURL(url); cb(r); }
    try { w = new Worker(url); } catch (e) { return end({ error: e.message }); }
    t = setTimeout(function () { end({ error: "Extension timeout" }); }, 5000);
    w.onmessage = function (e) { end(e.data); };
    w.onerror = function (e) { e.preventDefault(); end({ error: e.message || "Error in extension" }); };
    w.postMessage(msg);
  }
  S.ext = {
    list: function (src, cb) { extWorker(src, { list: 1 }, cb); },
    call: function (src, name, text, selection, cb) { extWorker(src, { name: name, text: text, selection: selection }, cb); },
    sample: "// Your extension: command(name, function)\n// The function gets the whole file text; what it returns becomes the new text.\ncommand('Sort lines', text => text.split('\\n').sort().join('\\n'));\ncommand('Remove empty lines', text => text.split('\\n').filter(l => l.trim()).join('\\n'));\ncommand('Add date header', text => '// ' + new Date().toDateString() + '\\n' + text);\n"
  };

  /* ---------- lazy script loader ---------- */
  var libs = {};
  S.lib = function (src) {
    return libs[src] || (libs[src] = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res;
      s.onerror = function () { delete libs[src]; s.remove(); rej(new Error("The library did not load. Check your internet.")); };
      document.head.appendChild(s);
    }));
  };
})();
