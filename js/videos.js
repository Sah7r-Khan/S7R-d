/* YouTube videos: official embed player, saved list, optional search with the visitor's own API key */
(function () {
  "use strict";
  var S = window.S7R, el = S.el, $ = S.$;
  var frame = $("ytFrame"), list = $("ytList"), results = $("ytResults"), saved = S.load("s7r-yt", []);
  var siteKey = ((window.S7R_CONFIG || {}).youtubeApiKey || "").trim();
  var channel = ((window.S7R_CONFIG || {}).youtubeChannelId || "").trim();

  function parse(text) {
    text = text.trim();
    if (/^[\w-]{11}$/.test(text)) return { v: text };
    if (/^UC[\w-]{22}$/.test(text)) return { list: "UU" + text.slice(2) };
    var u; try { u = new URL(/^https?:/i.test(text) ? text : "https://" + text); } catch (e) { return null; }
    var host = u.hostname.replace(/^(www|m|music)\./, ""), m;
    if (host === "youtu.be") m = u.pathname.slice(1, 12);
    else if (host === "youtube.com") {
      m = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1];
      var ch = u.pathname.match(/^\/channel\/UC([\w-]{22})/); if (ch) return { list: "UU" + ch[1] };
      if (!m && u.searchParams.get("list")) return { list: u.searchParams.get("list").replace(/[^\w-]/g, "") };
    }
    return m && /^[\w-]{11}$/.test(m) ? { v: m } : null;
  }
  function play(item) {
    now = item;
    var src = "https://www.youtube.com/embed/" + (item.v ? item.v + "?autoplay=1&rel=0&playsinline=1&enablejsapi=1" : "videoseries?list=" + item.list);
    var f = el("iframe"); f.src = src; f.title = item.title || "YouTube video"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    f.addEventListener("load", function () { f.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1 }), "*"); });
    animate(true);
    frame.textContent = ""; frame.appendChild(f); $("s7p").classList.remove("is-idle"); $("s7pTitle").textContent = item.title || "";
  }
  function watch(item) {
    play(item);
    saved = saved.filter(function (s) { return !(s.v === item.v && s.list === item.list); });
    saved.unshift(item); saved = saved.slice(0, 12); S.store("s7r-yt", saved); render();
    $("s7p").scrollIntoView({ block: window.innerWidth <= 640 ? "start" : "center", behavior: "smooth" });
  }
  var found = [], queue = [], at = -1;
  function step(n) { if (!queue.length) return; at = (at + n + queue.length) % queue.length; watch(queue[at]); }
  function stop() { theatre(false); S.playerIdle(); $("s7p").classList.remove("is-playing"); document.body.classList.remove("s7-live"); }
  $("s7pPrev").onclick = function () { step(-1); };
  $("s7pNext").onclick = function () { step(1); };
  function theatre(on) {
    $("s7p").classList.toggle("is-wide", on);
    document.body.classList.toggle("s7-theatre", on);
    $("s7pWide").setAttribute("aria-pressed", on ? "true" : "false");
  }
  $("s7pWide").onclick = function () { theatre(!$("s7p").classList.contains("is-wide")); };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("s7p").classList.contains("is-wide")) theatre(false); });
  window.addEventListener("hashchange", function () { if (location.hash !== "#videos") theatre(false); });
  $("s7pFull").onclick = function () { var x = frame.requestFullscreen || frame.webkitRequestFullscreen; if (x) x.call(frame); else S.toast("Use the full screen button inside the video"); };
  $("s7pClose").onclick = stop;
  var now = null, box = $("s7p");
  function animate(on) { box.classList.toggle("is-playing", on); document.body.classList.toggle("s7-live", on); }
  /* the embedded player reports play / pause / end, so the animation follows it */
  window.addEventListener("message", function (e) {
    var f = frame.querySelector("iframe");
    if (!f || e.source !== f.contentWindow) return;
    var d; try { d = JSON.parse(e.data); } catch (x) { return; }
    var state = d.event === "onStateChange" ? d.info : d.info && d.info.playerState;
    if (typeof state === "number") animate(state === 1);
  });
  function link() { return now.v ? "https://www.youtube.com/watch?v=" + now.v : "https://www.youtube.com/playlist?list=" + now.list; }
  $("s7pCopy").onclick = function () { if (now) S.copyText(link(), "Link copied"); };
  $("s7pOff").onclick = function () { if (now) window.open(link(), "_blank", "noopener"); };
  function skin(light) { box.classList.toggle("is-light", light); $("s7pTheme").querySelector("span").textContent = light ? "Dark" : "Light"; S.store("s7r-player-light", light); }
  $("s7pTheme").onclick = function () { skin(!box.classList.contains("is-light")); };
  skin(S.load("s7r-player-light", false) === true);
  function card(item, parent) {
    var b = el("button", "ytcard ytcard__play"); b.type = "button";
    if (item.v) { var img = el("img"); img.src = "https://i.ytimg.com/vi/" + item.v + "/mqdefault.jpg"; img.alt = ""; img.loading = "lazy"; b.appendChild(img); }
    var t = el("span", "", item.title || (item.v ? "Video " + item.v : "Playlist")); t.setAttribute("data-noi18n", ""); b.appendChild(t);
    if (item.by) { var by = el("small", "", item.by); by.setAttribute("data-noi18n", ""); b.appendChild(by); }
    b.onclick = function () { queue = parent === results ? found : saved.slice(); at = queue.indexOf(item); watch(item); };
    parent.appendChild(b);
  }
  function render() { list.textContent = ""; $("ytSavedHead").hidden = !saved.length; saved.forEach(function (i) { card(i, list); }); }

  $("ytForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var item = parse($("ytUrl").value);
    if (!item) { S.toast("Paste a valid YouTube link"); return; }
    watch(item); $("ytUrl").value = "";
  });

  var decoder = document.createElement("textarea"), query = "", token = "", ticket = 0;
  function plain(s) { decoder.innerHTML = s; return decoder.value; }
  /* empty query = popular videos in Pakistan */
  function load(more) {
    var own = $("ytKey").value.trim(), key = own || siteKey, mine = ++ticket, status = $("ytStatus");
    S.store("s7r-yt-key", own);
    if (!more) { results.textContent = ""; token = ""; found = []; }
    $("ytMore").hidden = true;
    $("ytHeading").textContent = query ? "Search results" : "Popular videos";
    if (!key) { status.textContent = "Search is not set up yet."; return; }
    status.textContent = "Loading…";
    var url = "https://www.googleapis.com/youtube/v3/" + (query
      ? "search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&q=" + encodeURIComponent(query)
      : "videos?part=snippet&chart=mostPopular&regionCode=PK&maxResults=12") + (more ? "&pageToken=" + encodeURIComponent(token) : "") + "&key=" + encodeURIComponent(key);
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (mine !== ticket) return;
      if (d.error) throw new Error(d.error.message);
      (d.items || []).forEach(function (i) {
        var item = { v: typeof i.id === "string" ? i.id : i.id.videoId, title: plain(i.snippet.title), by: plain(i.snippet.channelTitle || "") };
        found.push(item); card(item, results);
      });
      status.textContent = results.children.length ? "" : "No results";
      token = d.nextPageToken || ""; $("ytMore").hidden = !token;
    }).catch(function (e) {
      if (mine !== ticket) return;
      status.textContent = "Search failed: " + e.message.replace(/<[^>]+>/g, "");
    });
  }
  $("ytKey").value = S.load("s7r-yt-key", "");
  $("ytSearch").addEventListener("submit", function (e) { e.preventDefault(); query = $("ytQuery").value.trim(); $("ytQuery").blur(); load(false); });
  $("ytMore").addEventListener("click", function () { load(true); });

  /* load the first videos only when the page is opened, to save quota */
  var started = false;
  function open() { if (!started && location.hash === "#videos") { started = true; load(false); } }
  window.addEventListener("hashchange", function () { open(); if (location.hash !== "#videos") stop(); });
  /* animations are on unless the visitor switches them off */
  var page = document.querySelector('[data-page="videos"]');
  function motion(on) { page.classList.toggle("no-anim", !on); $("animBtn").textContent = on ? "Animation: on" : "Animation: off"; S.store("s7r-anim", on); }
  $("animBtn").onclick = function () { motion(page.classList.contains("no-anim")); };
  motion(S.load("s7r-anim", true) !== false);
  render(); open();
})();
