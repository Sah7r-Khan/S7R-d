/* Workspace tools with their own UI: AI assistant, photo editor, background remover, clocks, timer, notes */
(function () {
  "use strict";
  var S = window.S7R, el = S.el;

  function btn(label, fn, primary) { var b = el("button", "btn btn--sm " + (primary ? "btn--primary" : "btn--ghost"), label); b.type = "button"; if (fn) b.onclick = fn; return b; }
  function row(nodes) { var r = el("div", "tool__actions"); nodes.forEach(function (n) { r.appendChild(n); }); return r; }
  function field(label, node) { var l = el("label", "field"); l.appendChild(el("span", "", label)); l.appendChild(node); return l; }
  function input(type, id, attrs) { var n = document.createElement(type === "textarea" || type === "select" ? type : "input"); if (type !== "textarea" && type !== "select") n.type = type; n.id = id; Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); }); return n; }
  function select(id, opts) { var s = input("select", id); opts.forEach(function (o) { var p = el("option", "", o); p.value = o; s.appendChild(p); }); return s; }
  function loadImage(file) {
    if (!file) return Promise.reject(new Error("Choose an image"));
    return createImageBitmap(file).then(function (img) {
      var k = Math.min(1, 2400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c;
    }, function () { throw new Error("This image could not be read"); });
  }
  function exportCanvas(c, name, type, q) {
    var out = c;
    if (type === "image/jpeg") { out = document.createElement("canvas"); out.width = c.width; out.height = c.height; var g = out.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0); }
    out.toBlob(function (b) { S.download(name, b); }, type, q);
  }

  /* ---------- AI assistant (runs on the viewer's own Claude account) ---------- */
  var sample = null, sampleReady = window.claude && window.claude.use ? window.claude.use("sample").then(function (s) { sample = s; return s; }, function () { return null; }) : Promise.resolve(null);
  S.ai = function (prompt, onText, signal) {
    return sampleReady.then(function () {
      if (!sample) throw new Error("AI is not available on this site.");
      return sample(prompt, { cache: false, signal: signal, onText: function (u) { onText(u.text); } }).then(function (r) { onText(r.text + (r.truncated ? "\n\n[jawab adhoora raha]" : "")); }, function (e) {
        var why = { not_granted: "You did not give permission.", rate_limited: "Limit reached, try again later.", cancelled: "Stopped.", session_expired: "Sign in again.", refused: "This request cannot be answered." }[e.code] || "No reply from AI, try again.";
        var err = new Error(why); err.partial = e.text; throw err;
      });
    });
  };
  var MODES = {
    "Kuch bhi poochein": "Answer helpfully in the language the user writes in.",
    "Translate Urdu ↔ English": "Translate the text: Urdu (or Roman Urdu) to English, or English to Urdu. Reply with the translation only.",
    "Application / letter draft": "Draft a formal application or letter from these points. Use placeholders in [brackets] for any missing facts; invent nothing.",
    "Fix grammar": "Correct grammar and spelling, keep the meaning and language. Reply with the corrected text only.",
    "Code explain / fix": "Explain this code briefly and point out bugs, with corrected code if needed.",
    "Summary": "Summarize in a few clear bullet points, in the language of the text."
  };
  function aiPane(pane) {
    var mode = select("ai-mode", Object.keys(MODES)), q = input("textarea", "ai-q", { rows: 5, placeholder: "Write here…" }), out = el("pre", "tool__out ai-out"), ctl = null;
    out.hidden = true; out.setAttribute("aria-live", "polite");
    var go = btn("✨ Ask AI", null, true), stop = btn("Stop", function () { if (ctl) ctl.abort(); }), copy = btn("Copy", function () { S.copyText(out.textContent, "Reply copied"); });
    stop.hidden = copy.hidden = true;
    go.onclick = function () {
      if (!q.value.trim()) return S.toast("Write something first");
      ctl = new AbortController(); go.disabled = true; stop.hidden = false; copy.hidden = true; out.hidden = false; out.textContent = "Thinking…";
      S.ai(MODES[mode.value] + "\nPlain text only.\n\n---\n" + q.value.slice(0, 60000), function (t) { out.textContent = t; }, ctl.signal)
        .catch(function (e) { out.textContent = (e.partial ? e.partial + "\n\n" : "") + "⚠ " + e.message; })
        .then(function () { go.disabled = false; stop.hidden = true; copy.hidden = false; });
    };
    pane.appendChild(el("p", "side-note", "Replies come from Claude using your own Claude account. Permission is asked the first time."));
    pane.appendChild(field("Mode", mode)); pane.appendChild(field("Sawal / text", q)); pane.appendChild(row([go, stop, copy])); pane.appendChild(out);
  }

  /* ---------- Photo editor ---------- */
  function photoPane(pane) {
    var src = null, original = null, view = el("canvas", "stage"), g = view.getContext("2d"), history = [];
    var file = input("file", "ph-file", { accept: "image/*" });
    var sliders = {}, defs = [["brightness", 30, 180, 100], ["contrast", 30, 180, 100], ["saturate", 0, 200, 100], ["blur", 0, 10, 0], ["grayscale", 0, 100, 0], ["sepia", 0, 100, 0]];
    var grid = el("div", "grid2");
    function filterString() { return defs.map(function (d) { return d[0] + "(" + sliders[d[0]].value + (d[0] === "blur" ? "px" : "%") + ")"; }).join(" "); }
    function paint() {
      if (!src) return;
      view.width = src.width; view.height = src.height;
      g.filter = filterString(); g.drawImage(src, 0, 0); g.filter = "none";
      var t = text.value.trim();
      if (t) { var px = Math.max(12, Math.round(src.width * size.value / 100)); g.font = "700 " + px + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = px / 8; g.strokeStyle = "rgba(0,0,0,.6)"; g.fillStyle = color.value; var y = pos.value === "Upar" ? px : pos.value === "Beech" ? src.height / 2 : src.height - px; g.strokeText(t, src.width / 2, y, src.width * 0.95); g.fillText(t, src.width / 2, y, src.width * 0.95); }
    }
    defs.forEach(function (d) { var r = input("range", "ph-" + d[0], { min: d[1], max: d[2] }); r.value = d[3]; r.oninput = paint; sliders[d[0]] = r; grid.appendChild(field(d[0].charAt(0).toUpperCase() + d[0].slice(1), r)); });
    var text = input("text", "ph-text", { placeholder: "Text on photo" }), color = input("color", "ph-color"), size = input("range", "ph-size", { min: 2, max: 16 }), pos = select("ph-pos", ["Neeche", "Beech", "Upar"]);
    color.value = "#ffffff"; size.value = 6; [text, color, size, pos].forEach(function (n) { n.oninput = paint; });
    grid.appendChild(field("Text", text)); grid.appendChild(field("Text color", color)); grid.appendChild(field("Text size", size)); grid.appendChild(field("Text jagah", pos));
    function transform(w, h, fn) { if (!src) return S.toast("Choose a photo first"); history.push(src); if (history.length > 10) history.shift(); var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); fn(x, c); src = c; paint(); }
    function rotate() { if (!src) return S.toast("Choose a photo first"); var s = src; transform(s.height, s.width, function (x) { x.translate(s.height, 0); x.rotate(Math.PI / 2); x.drawImage(s, 0, 0); }); }
    function flip() { if (!src) return S.toast("Choose a photo first"); var s = src; transform(s.width, s.height, function (x) { x.translate(s.width, 0); x.scale(-1, 1); x.drawImage(s, 0, 0); }); }
    function crop(ratio) { if (!src) return S.toast("Choose a photo first"); var s = src, w = Math.min(s.width, Math.round(s.height * ratio)), h = Math.min(s.height, Math.round(w / ratio)); transform(w, h, function (x) { x.drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, 0, 0, w, h); }); }
    function reset() { if (!original) return; src = original; history = []; defs.forEach(function (d) { sliders[d[0]].value = d[3]; }); text.value = ""; paint(); }
    file.onchange = function () { loadImage(file.files[0]).then(function (c) { original = src = c; history = []; reset(); view.hidden = false; }, function (e) { S.toast(e.message); }); };
    view.hidden = true;
    pane.appendChild(field("Photo", file)); pane.appendChild(view);
    pane.appendChild(row([btn("⟳ Rotate", rotate), btn("⇋ Flip", flip), btn("Crop 1:1", function () { crop(1); }), btn("Passport 35×45", function () { crop(35 / 45); }), btn("Crop 16:9", function () { crop(16 / 9); }), btn("Undo", function () { if (history.length) { src = history.pop(); paint(); } }), btn("Reset", reset)]));
    pane.appendChild(grid);
    pane.appendChild(row([btn("Download PNG", function () { if (src) exportCanvas(view, "photo.png", "image/png"); }, true), btn("Download JPG", function () { if (src) exportCanvas(view, "photo.jpg", "image/jpeg", 0.92); })]));
    if (!("filter" in g)) pane.appendChild(el("p", "side-note", "⚠ Filters are not supported in this browser (crop, rotate and text work)."));
  }

  /* ---------- Background remover: colour based flood fill + manual brush ---------- */
  function bgPane(pane) {
    var src = null, W = 0, H = 0, orig = null, alpha = null, view = el("canvas", "stage stage--check"), g = view.getContext("2d"), painting = false;
    var file = input("file", "bg-file", { accept: "image/*" }), tol = input("range", "bg-tol", { min: 4, max: 120 }), tool = select("bg-tool", ["Magic click (rang hatao)", "Brush: mitao", "Brush: wapas lao"]), brush = input("range", "bg-brush", { min: 1, max: 12 }), fill = select("bg-fill", ["Transparent", "White", "Blue", "Red"]);
    tol.value = 32; brush.value = 3;
    function compose() {
      var img = g.createImageData(W, H), d = img.data, bg = { White: [255, 255, 255], Blue: [30, 100, 200], Red: [180, 30, 40] }[fill.value];
      for (var i = 0, p = 0; i < W * H; i++, p += 4) {
        var a = alpha[i] / 255;
        if (bg) { d[p] = orig[p] * a + bg[0] * (1 - a); d[p + 1] = orig[p + 1] * a + bg[1] * (1 - a); d[p + 2] = orig[p + 2] * a + bg[2] * (1 - a); d[p + 3] = 255; }
        else { d[p] = orig[p]; d[p + 1] = orig[p + 1]; d[p + 2] = orig[p + 2]; d[p + 3] = orig[p + 3] * a; }
      }
      g.putImageData(img, 0, 0);
    }
    function flood(seeds) {
      var limit = tol.value * tol.value * 3, seen = new Uint8Array(W * H);
      seeds.forEach(function (seed) {
        var s = seed * 4, r = orig[s], gg = orig[s + 1], b = orig[s + 2], stack = [seed];
        while (stack.length) {
          var i = stack.pop(); if (seen[i]) continue;
          var p = i * 4, dr = orig[p] - r, dg = orig[p + 1] - gg, db = orig[p + 2] - b; if (dr * dr + dg * dg + db * db > limit) continue;
          seen[i] = 1; alpha[i] = 0; var x = i % W;
          if (x > 0) stack.push(i - 1); if (x < W - 1) stack.push(i + 1); if (i >= W) stack.push(i - W); if (i < W * (H - 1)) stack.push(i + W);
        }
      });
    }
    function auto() {
      if (!src) return S.toast("Choose a photo first");
      alpha.fill(255); var seeds = [];
      for (var x = 0; x < W; x += Math.max(1, W >> 4)) seeds.push(x);
      for (var y = 0; y < H; y += Math.max(1, H >> 4)) seeds.push(y * W, y * W + W - 1);
      flood(seeds); compose();
    }
    function at(e) { var r = view.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) * W / r.width), Math.floor((e.clientY - r.top) * H / r.height)]; }
    function dab(e) {
      var p = at(e), rad = Math.max(2, Math.round(Math.max(W, H) * brush.value / 200)), val = tool.selectedIndex === 1 ? 0 : 255;
      for (var y = Math.max(0, p[1] - rad); y < Math.min(H, p[1] + rad); y++) for (var x = Math.max(0, p[0] - rad); x < Math.min(W, p[0] + rad); x++) if ((x - p[0]) * (x - p[0]) + (y - p[1]) * (y - p[1]) <= rad * rad) alpha[y * W + x] = val;
      compose();
    }
    view.addEventListener("pointerdown", function (e) {
      if (!src) return; e.preventDefault();
      if (tool.selectedIndex === 0) { var p = at(e); if (p[0] >= 0 && p[0] < W && p[1] >= 0 && p[1] < H) { flood([p[1] * W + p[0]]); compose(); } return; }
      painting = true; view.setPointerCapture(e.pointerId); dab(e);
    });
    view.addEventListener("pointermove", function (e) { if (painting) dab(e); });
    ["pointerup", "pointercancel"].forEach(function (n) { view.addEventListener(n, function () { painting = false; }); });
    tool.onchange = function () { view.style.touchAction = tool.selectedIndex ? "none" : "manipulation"; };
    fill.onchange = function () { if (src) compose(); };
    file.onchange = function () {
      loadImage(file.files[0]).then(function (c) {
        var k = Math.min(1, 1600 / Math.max(c.width, c.height)); src = c; W = view.width = Math.round(c.width * k); H = view.height = Math.round(c.height * k);
        g.clearRect(0, 0, W, H); g.drawImage(c, 0, 0, W, H); orig = g.getImageData(0, 0, W, H).data; alpha = new Uint8Array(W * H).fill(255); view.hidden = false; auto();
      }, function (e) { S.toast(e.message); });
    };
    view.hidden = true;
    pane.appendChild(el("p", "side-note", "Works best on a plain background: passport photo, product, signature. Use the brush on difficult backgrounds."));
    pane.appendChild(field("Photo", file)); pane.appendChild(view);
    var grid = el("div", "grid2"); grid.appendChild(field("Tool", tool)); grid.appendChild(field("Tolerance (then press Auto)", tol)); grid.appendChild(field("Brush size", brush)); grid.appendChild(field("New background", fill)); pane.appendChild(grid);
    pane.appendChild(row([btn("Auto remove", auto, true), btn("Reset", function () { if (src) { alpha.fill(255); compose(); } }), btn("Download PNG", function () { if (src) exportCanvas(view, "no-background.png", "image/png"); })]));
  }

  /* ---------- live tools ---------- */
  function clockPane(pane) {
    var zones = [["Peshawar", "Asia/Karachi"], ["Dubai", "Asia/Dubai"], ["Riyadh", "Asia/Riyadh"], ["London", "Europe/London"], ["New York", "America/New_York"], ["Toronto", "America/Toronto"], ["Kuala Lumpur", "Asia/Kuala_Lumpur"], ["Tokyo", "Asia/Tokyo"]];
    var grid = el("div", "clocks"), cells = zones.map(function (z) { var c = el("div", "clocks__item"), t = el("strong"), d = el("small"); c.appendChild(el("span", "", z[0])); c.appendChild(t); c.appendChild(d); grid.appendChild(c); return [z[1], t, d]; });
    function tick() { if (!pane.offsetParent) return; var now = new Date(); cells.forEach(function (c) { c[1].textContent = now.toLocaleTimeString("en-GB", { timeZone: c[0] }); c[2].textContent = now.toLocaleDateString("en-GB", { timeZone: c[0], weekday: "short", day: "numeric", month: "short" }); }); }
    pane.appendChild(grid); setInterval(tick, 500);
  }
  function timerPane(pane) {
    var disp = el("div", "bigtime", "00:00.0"), mins = input("number", "tm-min", { min: 0, max: 999, placeholder: "0 = stopwatch" }), start = 0, saved = 0, running = false, target = 0;
    function show(ms) { var s = ms / 1000, m = Math.floor(s / 60); disp.textContent = String(m).padStart(2, "0") + ":" + (s % 60 < 10 ? "0" : "") + (Math.floor((s % 60) * 10) / 10).toFixed(1); }
    function elapsed() { return saved + (running ? Date.now() - start : 0); }
    function tick() { if (!running) return; var e = elapsed(); if (target && e >= target) { running = false; saved = target; show(0); S.toast("⏰ Time poora!"); return; } show(target ? target - e : e); }
    mins.onchange = function () { saved = 0; running = false; target = Math.max(0, +mins.value || 0) * 60000; show(target); };
    pane.appendChild(disp); pane.appendChild(field("Countdown minutes (empty = stopwatch)", mins));
    pane.appendChild(row([btn("Start / Pause", function () { if (running) { saved = elapsed(); running = false; } else { if (target && saved >= target) saved = 0; start = Date.now(); running = true; } }, true), btn("Reset", function () { running = false; saved = 0; show(target); })]));
    setInterval(tick, 100);
  }
  function notesPane(pane) {
    var n = input("textarea", "notes-text", { rows: 12, placeholder: "Notes…", "data-nohot": "" }), info = el("p", "side-note");
    n.value = S.load("s7r-notes", "");
    function count() { info.textContent = n.value.length + " characters · saved only in this browser"; }
    n.oninput = function () { if (!S.store("s7r-notes", n.value)) info.textContent = "⚠ Not saving. Download a copy."; else count(); };
    count(); pane.appendChild(n); pane.appendChild(info);
    pane.appendChild(row([btn("Copy", function () { S.copyText(n.value, "Notes copied"); }), btn("Download .txt", function () { if (n.value) S.download("notes.txt", n.value); })]));
  }

  var UNITS = { "km → miles": [0.621371, 0], "miles → km": [1.609344, 0], "kg → pounds": [2.204623, 0], "pounds → kg": [0.453592, 0], "cm → inches": [0.393701, 0], "inches → cm": [2.54, 0], "meter → feet": [3.28084, 0], "°C → °F": [1.8, 32], "°F → °C": [5 / 9, -160 / 9], "marla → sq ft (272.25)": [272.25, 0], "marla → sq ft (225)": [225, 0], "kanal → marla": [20, 0], "tola → gram": [11.6638, 0], "GB → MB": [1024, 0] };
  S.extraTools = [
    { id: "ai", ic: "✨", cat: "AI", title: "AI Assistant", desc: "Questions, translation, drafts, code help.", custom: aiPane },
    { id: "photo", ic: "🖌️", cat: "Photo", title: "Photo Editor", desc: "Filters, crop, rotate, text.", custom: photoPane },
    { id: "bgremove", ic: "🪄", cat: "Photo", title: "Background Remover", desc: "Remove a plain background.", custom: bgPane },
    { id: "clock", ic: "🌍", cat: "Live", title: "World Clock", desc: "Live time in 8 cities.", custom: clockPane },
    { id: "timer", ic: "⏲️", cat: "Live", title: "Timer & Stopwatch", desc: "Countdown or stopwatch.", custom: timerPane },
    { id: "notes", ic: "📝", cat: "Live", title: "Quick Notes", desc: "Auto-save notes.", custom: notesPane },
    { id: "units", ic: "📐", cat: "Documents", title: "Unit Converter", desc: "Marla, kanal, tola, km, kg…",
      fields: [["n", "Value", "number", "5"], ["u", "Convert", "select", Object.keys(UNITS)]], actions: [["Convert", function (v) { var x = parseFloat(v.n); if (isNaN(x)) throw new Error("Enter a number"); var u = UNITS[v.u]; return x + "  " + v.u.split("→")[0].trim() + " = " + +(x * u[0] + u[1]).toFixed(4) + " " + v.u.split("→")[1].trim(); }]] }
  ];
  if (!window.claude) { S.extraTools = S.extraTools.filter(function (t) { return t.id !== "ai"; }); document.querySelectorAll('[data-act="ai"]').forEach(function (b) { b.hidden = true; }); }
})();
