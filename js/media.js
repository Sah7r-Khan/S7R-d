/* Media studio: converter, lyric video maker, local player. Files never leave the device. */
(function () {
  "use strict";
  var S = window.S7R, $ = S.$;
  var LAME = "https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js";

  function AC() { var C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error("This browser has no Web Audio"); return new C(); }
  function videoType() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    var list = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return null;
  }
  function once(node, ev) { return new Promise(function (res, rej) { function ok() { off(); res(); } function no() { off(); rej(new Error("This browser cannot play this file")); } function off() { node.removeEventListener(ev, ok); node.removeEventListener("error", no); } node.addEventListener(ev, ok); node.addEventListener("error", no); }); }
  function fmt(t) { var m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, "0") + ":" + (s < 10 ? "0" : "") + s.toFixed(2); }
  function base(name) { return name.replace(/\.[^.]+$/, ""); }
  function result(box, blob, filename) {
    box.textContent = "";
    var m = document.createElement(blob.type.indexOf("audio") === 0 ? "audio" : "video"); m.controls = true; m.src = URL.createObjectURL(blob);
    var b = S.el("button", "btn btn--sm btn--primary", "Download " + filename.split(".").pop().toUpperCase() + " (" + (blob.size / 1048576).toFixed(1) + " MB)"); b.type = "button";
    b.onclick = function () { S.download(filename, blob); };
    box.appendChild(m); box.appendChild(b);
  }

  /* record a canvas plus one media element's audio, in real time */
  function record(canvas, media, start, end, draw, progress) {
    var type = videoType(); if (!type) return { promise: Promise.reject(new Error("This browser cannot record video")), stop: function () {} };
    var ctx, rec, timer, chunks = [], stopped = false, cancelled = false;
    function stop() { if (stopped) return; stopped = true; clearInterval(timer); media.pause(); if (rec && rec.state !== "inactive") rec.stop(); }
    var promise = (async function () {
      ctx = AC(); await ctx.resume();
      var src = ctx.createMediaElementSource(media), dest = ctx.createMediaStreamDestination(), an = ctx.createAnalyser(); an.fftSize = 128; src.connect(an); src.connect(dest);
      if (Math.abs(media.currentTime - start) > 0.01) { var seek = once(media, "seeked"); media.currentTime = start; await seek; }
      var bins = new Uint8Array(an.frequencyBinCount); draw(start, bins);
      var stream = canvas.captureStream(30); dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4000000 });
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var finished = new Promise(function (res) { rec.onstop = res; });
      rec.start(500); await media.play();
      timer = setInterval(function () {
        an.getByteFrequencyData(bins); draw(media.currentTime, bins);
        progress(Math.min(1, (media.currentTime - start) / (end - start)));
        if (media.currentTime >= end || media.ended) stop();
      }, 33);
      await finished; ctx.close();
      if (cancelled) throw new Error("Cancelled");
      return { blob: new Blob(chunks, { type: type.split(";")[0] }), ext: type.indexOf("mp4") > -1 ? "mp4" : "webm" };
    })().catch(function (e) { clearInterval(timer); media.pause(); if (ctx && ctx.state !== "closed") ctx.close(); throw e; });
    return { promise: promise, stop: function () { cancelled = true; stop(); } };
  }

  /* ---------- tabs ---------- */
  var tabs = $("mediaTabs");
  tabs.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    tabs.querySelectorAll("button").forEach(function (x) { x.classList.toggle("is-active", x === b); });
    ["conv", "lyric", "play"].forEach(function (id) { $("media-" + id).hidden = b.dataset.tab !== id; });
  });

  /* ---------- converter ---------- */
  var job = null;
  function status(id, text, bad) { var n = $(id); n.textContent = text; n.classList.toggle("is-err", !!bad); n.hidden = false; }

  function encodeMp3(buffer, from, to, kbps, progress) {
    var rate = buffer.sampleRate, a = Math.floor(from * rate), b = Math.min(buffer.length, Math.floor(to * rate));
    function pcm(ch) { var f = buffer.getChannelData(ch).subarray(a, b), o = new Int16Array(f.length); for (var i = 0; i < f.length; i++) { var v = Math.max(-1, Math.min(1, f[i])); o[i] = v < 0 ? v * 32768 : v * 32767; } return o; }
    var stereo = buffer.numberOfChannels > 1, L = pcm(0), R = stereo ? pcm(1) : null;
    var code = "importScripts('" + LAME + "');onmessage=e=>{const d=e.data,n=d.R?2:1,enc=new lamejs.Mp3Encoder(n,d.rate,d.kbps),out=[],S=1152;for(let i=0;i<d.L.length;i+=S){const l=d.L.subarray(i,i+S);const c=n===2?enc.encodeBuffer(l,d.R.subarray(i,i+S)):enc.encodeBuffer(l);if(c.length)out.push(c);if(i%(S*200)===0)postMessage({p:i/d.L.length})}const t=enc.flush();if(t.length)out.push(t);postMessage({done:out})}";
    var url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })), w = new Worker(url), rejecter;
    var promise = new Promise(function (res, rej) {
      rejecter = rej;
      w.onmessage = function (e) { if (e.data.done) { w.terminate(); URL.revokeObjectURL(url); res(new Blob(e.data.done, { type: "audio/mpeg" })); } else progress(e.data.p); };
      w.onerror = function (e) { e.preventDefault(); w.terminate(); rej(new Error("MP3 encoder did not load. Check your internet.")); };
      w.postMessage({ L: L, R: R, rate: rate, kbps: kbps }, R ? [L.buffer, R.buffer] : [L.buffer]);
    });
    return { promise: promise, stop: function () { w.terminate(); rejecter(new Error("Cancelled")); } };
  }

  $("convForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var file = $("convFile").files[0], to = $("convTo").value, box = $("convResult");
    if (!file) return status("convStatus", "Choose a file first", true);
    if (job) return status("convStatus", "A conversion is already running", true);
    var from = Math.max(0, parseFloat($("convStart").value) || 0), until = parseFloat($("convEnd").value) || Infinity;
    function progress(p) { $("convBar").value = p; status("convStatus", "Working… " + Math.round(p * 100) + "%"); }
    box.textContent = ""; $("convBar").hidden = false; progress(0);
    var url = null; job = { stop: function () {} };
    try {
      if (to === "mp3") {
        var ctx = AC(), buf;
        try { buf = await ctx.decodeAudioData(await file.arrayBuffer()); } catch (x) { throw new Error("The audio in this file could not be read"); } finally { ctx.close(); }
        var end = Math.min(until, buf.duration); if (from >= end) throw new Error("Start time must be before end time");
        job = encodeMp3(buf, from, end, +$("convRate").value, progress);
        result(box, await job.promise, base(file.name) + ".mp3");
      } else {
        var v = document.createElement("video"); v.preload = "auto"; v.playsInline = true; url = URL.createObjectURL(file);
        var ready = once(v, "loadeddata"); v.src = url; v.load(); await ready;
        if (!v.videoWidth) throw new Error("This file has no video. Choose MP3 for audio.");
        var last = isFinite(v.duration) ? Math.min(until, v.duration) : until;
        if (from >= last) throw new Error("Start time must be before end time");
        var h = +$("convSize").value || v.videoHeight; h = Math.min(h, v.videoHeight);
        var c = document.createElement("canvas"); c.height = h - h % 2; c.width = Math.round(v.videoWidth * c.height / v.videoHeight / 2) * 2;
        var g = c.getContext("2d");
        job = record(c, v, from, last, function () { g.drawImage(v, 0, 0, c.width, c.height); }, progress);
        var r = await job.promise;
        result(box, r.blob, base(file.name) + "-converted." + r.ext);
      }
      status("convStatus", "Ready ✓");
    } catch (err) { status("convStatus", err.message, true); }
    job = null; $("convBar").hidden = true; if (url) URL.revokeObjectURL(url);
  });
  $("convCancel").onclick = function () { if (job) job.stop(); };

  /* ---------- lyric video ---------- */
  var canvas = $("lyCanvas"), g = canvas.getContext("2d"), audio = null, audioUrl = null, bg = null, lines = [], rec = null;
  var STYLES = { luxe: ["#2a0a3d", "#0f0615", "#e91e8c"], ocean: ["#0b3a5b", "#04101a", "#38bdf8"], ember: ["#4a1d12", "#140a08", "#f59e0b"], forest: ["#0f3b22", "#061108", "#4ade80"], mono: ["#222222", "#050505", "#ffffff"] };
  function parse() {
    lines = $("lyText").value.split("\n").map(function (l) { var m = l.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/); return m ? { t: +m[1] * 60 + +m[2], s: m[3] } : null; }).filter(Boolean).sort(function (a, b) { return a.t - b.t; });
  }
  function wrapText(text, max) {
    var words = text.split(/\s+/), out = [], cur = "";
    words.forEach(function (w) { var next = cur ? cur + " " + w : w; if (cur && g.measureText(next).width > max) { out.push(cur); cur = w; } else cur = next; });
    if (cur) out.push(cur); return out;
  }
  function draw(time, bins) {
    var W = canvas.width, H = canvas.height, st = STYLES[$("lyStyle").value], size = +$("lySize").value;
    var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, st[0]); gr.addColorStop(1, st[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (bg) { var k = Math.max(W / bg.width, H / bg.height); g.drawImage(bg, (W - bg.width * k) / 2, (H - bg.height * k) / 2, bg.width * k, bg.height * k); g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 0, W, H); }
    if (bins) { var n = 40, bw = W / n; g.fillStyle = st[2]; g.globalAlpha = 0.65; for (var i = 0; i < n; i++) { var bh = bins[i] / 255 * H * 0.16; g.fillRect(i * bw + 2, H - bh, bw - 4, bh); } g.globalAlpha = 1; }
    g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 12;
    var title = $("lyTitle").value.trim();
    if (title) { g.font = "700 " + Math.round(size * 0.65) + "px sans-serif"; g.fillStyle = st[2]; g.fillText(title, W / 2, H * 0.1, W * 0.9); }
    var idx = -1; for (var j = 0; j < lines.length; j++) if (lines[j].t <= time) idx = j;
    function block(text, y, px, color, alpha) {
      if (!text) return; g.font = "700 " + px + "px sans-serif"; g.fillStyle = color; g.globalAlpha = alpha; g.direction = /[\u0600-\u06FF]/.test(text) ? "rtl" : "ltr";
      var parts = wrapText(text, W * 0.86); parts.forEach(function (p, i) { g.fillText(p, W / 2, y + (i - (parts.length - 1) / 2) * px * 1.35, W * 0.9); }); g.globalAlpha = 1;
    }
    if (idx >= 0) { var fade = Math.min(1, (time - lines[idx].t) / 0.35); block(lines[idx].s, H / 2 + (1 - fade) * 24, size, "#fff", Math.max(0.05, fade)); }
    block(idx > 0 ? lines[idx - 1].s : "", H * 0.27, Math.round(size * 0.55), "#fff", 0.35);
    block(lines[idx + 1] ? lines[idx + 1].s : "", H * 0.74, Math.round(size * 0.6), "#fff", 0.45);
    g.shadowBlur = 0; g.direction = "ltr";
  }
  function redraw() { parse(); draw(audio ? audio.currentTime : 0); }
  function newAudio() {
    var f = $("lyAudio").files[0]; if (!f) return;
    if (audio) audio.pause(); if (audioUrl) URL.revokeObjectURL(audioUrl);
    audio = new Audio(); audioUrl = URL.createObjectURL(f); audio.src = audioUrl; audio.ontimeupdate = function () { if (!rec) { draw(audio.currentTime); $("lyTime").textContent = fmt(audio.currentTime); } };
    audio.onerror = function () { status("lyStatus", "This audio file cannot be played", true); };
  }
  $("lyAudio").onchange = newAudio;
  $("lyBg").onchange = function () { var f = this.files[0]; if (!f) { bg = null; return redraw(); } createImageBitmap(f).then(function (b) { bg = b; redraw(); }, function () { status("lyStatus", "The image could not be read", true); }); };
  $("lyAspect").onchange = function () { if (rec) return; var a = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [1080, 1080] }[this.value]; canvas.width = a[0]; canvas.height = a[1]; redraw(); };
  ["lyText", "lyTitle", "lyStyle", "lySize"].forEach(function (id) { $(id).addEventListener("input", redraw); });
  $("lyPlay").onclick = function () { if (!audio) return status("lyStatus", "Choose audio first", true); if (rec) return; if (audio.paused) audio.play(); else audio.pause(); };
  $("lyRestart").onclick = function () { if (audio && !rec) audio.currentTime = 0; };
  $("lyTap").onclick = function () {
    if (!audio || audio.paused || rec) return status("lyStatus", "Press Play first, then Tap as each line starts", true);
    var all = $("lyText").value.split("\n");
    for (var i = 0; i < all.length; i++) if (all[i].trim() && !/^\s*\[\d+:/.test(all[i])) { all[i] = "[" + fmt(audio.currentTime) + "] " + all[i].trim(); $("lyText").value = all.join("\n"); $("lyText").dispatchEvent(new Event("input", { bubbles: true })); return status("lyStatus", "Synced: " + all[i]); }
    status("lyStatus", "Sab lines sync ho gayin ✓");
  };
  $("lyClear").onclick = function () { $("lyText").value = $("lyText").value.replace(/^\s*\[\d+:\d+(\.\d+)?\]\s*/gm, ""); redraw(); };
  $("lyExport").onclick = async function () {
    if (rec) return;
    parse();
    if (!audio) return status("lyStatus", "Choose audio", true);
    if (!lines.length) return status("lyStatus", "Lyrics need times like [00:12.00] line, or use Tap sync", true);
    if (!isFinite(audio.duration)) return status("lyStatus", "Audio is still loading, try again", true);
    var length = audio.duration;
    newAudio(); /* a fresh element: Web Audio can attach to it only once */
    var ready = once(audio, "loadeddata"); audio.load();
    $("lyResult").textContent = ""; $("lyBar").hidden = false; rec = { stop: function () {} };
    try {
      await ready;
      rec = record(canvas, audio, 0, length, draw, function (p) { $("lyBar").value = p; status("lyStatus", "Recording " + Math.round(p * 100) + "% (keep this tab open)"); });
      var r = await rec.promise;
      result($("lyResult"), r.blob, "lyric-video." + r.ext); status("lyStatus", "Video ready ✓");
    } catch (e) { status("lyStatus", e.message, true); }
    rec = null; $("lyBar").hidden = true; newAudio();
  };
  $("lyStop").onclick = function () { if (rec) rec.stop(); };
  redraw();

  /* ---------- player ---------- */
  var player = $("player"), playerUrl = null, subUrl = null;
  $("plFile").onchange = function () { var f = this.files[0]; if (!f) return; if (playerUrl) URL.revokeObjectURL(playerUrl); playerUrl = URL.createObjectURL(f); player.src = playerUrl; player.hidden = false; $("plName").textContent = f.name; player.play().catch(function () {}); };
  player.onerror = function () { $("plName").textContent = "This browser cannot play this format"; };
  $("plSub").onchange = function () {
    var f = this.files[0]; if (!f) return;
    f.text().then(function (t) {
      var vtt = /^\uFEFF?WEBVTT/.test(t) ? t : "WEBVTT\n\n" + t.replace(/\r/g, "").replace(/(\d\d:\d\d:\d\d),(\d{3})/g, "$1.$2");
      if (subUrl) URL.revokeObjectURL(subUrl); subUrl = URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));
      player.querySelectorAll("track").forEach(function (x) { x.remove(); });
      var tr = document.createElement("track"); tr.kind = "subtitles"; tr.label = f.name; tr.default = true; tr.src = subUrl; player.appendChild(tr); tr.track.mode = "showing";
    });
  };
  $("plSpeed").onchange = function () { player.playbackRate = player.defaultPlaybackRate = +this.value; };
  $("plLoop").onclick = function () { player.loop = !player.loop; this.textContent = "Loop: " + (player.loop ? "on" : "off"); };
  $("plPip").onclick = function () { if (player.requestPictureInPicture) player.requestPictureInPicture().catch(function () { S.toast("Picture-in-picture is not available here"); }); else S.toast("Picture-in-picture is not supported"); };
  $("plShot").onclick = function () {
    if (!player.videoWidth) return S.toast("Open a video first");
    var c = document.createElement("canvas"); c.width = player.videoWidth; c.height = player.videoHeight; c.getContext("2d").drawImage(player, 0, 0);
    c.toBlob(function (b) { S.download("frame-" + Math.floor(player.currentTime) + "s.png", b); }, "image/png");
  };
  S.leaveMedia = function () { player.pause(); if (audio && !rec) audio.pause(); };
})();
