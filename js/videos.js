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
    var src = "https://www.youtube-nocookie.com/embed/" + (item.v ? item.v + "?rel=0" : "videoseries?list=" + item.list);
    var f = el("iframe"); f.src = src; f.title = item.title || "YouTube video"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    frame.textContent = ""; frame.appendChild(f);
  }
  function card(item, parent, removable) {
    var box = el("div", "ytcard"), b = el("button", "ytcard__play"); b.type = "button";
    if (item.v) { var img = el("img"); img.src = "https://i.ytimg.com/vi/" + item.v + "/mqdefault.jpg"; img.alt = ""; img.loading = "lazy"; b.appendChild(img); }
    b.appendChild(el("span", "", item.title || (item.v ? "Video " + item.v : "Playlist")));
    b.onclick = function () { play(item); frame.scrollIntoView({ block: "center", behavior: "smooth" }); };
    box.appendChild(b);
    if (removable) { var x = el("button", "btn btn--sm btn--ghost", "Remove"); x.type = "button"; x.onclick = function () { saved = saved.filter(function (s) { return s !== item; }); S.store("s7r-yt", saved); render(); }; box.appendChild(x); }
    parent.appendChild(box);
  }
  function render() { list.textContent = ""; $("ytEmpty").hidden = saved.length > 0; saved.forEach(function (i) { card(i, list, true); }); }

  $("ytForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var item = parse($("ytUrl").value);
    if (!item) { S.toast("Paste a valid YouTube link"); return; }
    play(item);
    if (!saved.some(function (s) { return s.v === item.v && s.list === item.list; })) { saved.unshift(item); saved = saved.slice(0, 30); S.store("s7r-yt", saved); render(); }
    $("ytUrl").value = "";
  });

  $("ytKey").value = S.load("s7r-yt-key", "");
  $("ytSearch").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = $("ytQuery").value.trim(), own = $("ytKey").value.trim(), key = own || siteKey;
    if (!q) return;
    if (!key) { window.open("https://www.youtube.com/results?search_query=" + encodeURIComponent(q), "_blank", "noopener"); return; }
    S.store("s7r-yt-key", own);
    results.textContent = "Searching…";
    fetch("https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(key))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.error) throw new Error(d.error.message);
        results.textContent = d.items.length ? "" : "No results";
        var t = document.createElement("textarea");
        d.items.forEach(function (i) { t.innerHTML = i.snippet.title; card({ v: i.id.videoId, title: t.value }, results, false); });
      })
      .catch(function (e) { results.textContent = "Search failed: " + e.message.replace(/<[^>]+>/g, ""); });
  });

  if (channel) play({ list: "UU" + channel.slice(2), title: "My uploads" });
  render();
})();
