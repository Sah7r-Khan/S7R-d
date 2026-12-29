/* Player page: digital clock, date, region and live weather for the visitor */
(function () {
  "use strict";
  var S = window.S7R, $ = S.$;
  var zone = "", at = 0, coords = S.load("s7r-coords", null), ticket = 0;
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var zoneCity = zone.indexOf("/") > -1 ? zone.split("/").pop().replace(/_/g, " ") : "Peshawar";
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function visible() { return location.hash === "#videos" && !document.hidden; }

  function tick() {
    var d = new Date(), h = d.getHours();
    $("ckH").textContent = pad(h % 12 || 12); $("ckM").textContent = pad(d.getMinutes()); $("ckS").textContent = pad(d.getSeconds());
    $("ckAp").textContent = h < 12 ? "AM" : "PM";
    $("ckDate").textContent = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    if (visible() && Date.now() - at > 15 * 60000) weather();
  }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }); }
  function chip(cls, path, text) {
    var NS = "http://www.w3.org/2000/svg", box = document.createElement("span"), svg = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    svg.setAttribute("class", cls); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); p.setAttribute("d", path); svg.appendChild(p);
    var t = document.createElement("span"); t.textContent = text; box.title = text; box.appendChild(svg); box.appendChild(t); $("ckWx").appendChild(box);
  }
  function note(text) { $("ckWx").textContent = ""; chip("i-temp", "M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0z", text); }
  function place() {
    if (coords) return json("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=" + coords.lat + "&longitude=" + coords.lon)
      .then(function (d) { return { lat: coords.lat, lon: coords.lon, name: [d.city || d.locality, d.principalSubdivision, d.countryName].filter(Boolean).join(", ") || "Your location" }; })
      .catch(function () { return { lat: coords.lat, lon: coords.lon, name: "Your location" }; });
    return json("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(zoneCity)).then(function (g) {
      var p = g.results[0]; return { lat: p.latitude, lon: p.longitude, name: p.name + ", " + (p.country || "") };
    });
  }
  function weather() {
    var mine = ++ticket; at = Date.now();
    if (!navigator.onLine) { note("Offline"); $("ckPlace").textContent = zoneCity; return; }
    note("Loading…");
    place().then(function (p) {
      if (mine !== ticket) return;
      $("ckPlace").textContent = p.name; $("ckPlace").title = p.name;
      return json("https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lon + "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code").then(function (d) {
        if (mine !== ticket) return;
        var c = d.current, sky = (S.sky[c.weather_code] || "").split(" ").slice(1).join(" ");
        $("ckWx").textContent = "";
        chip("i-temp", "M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0z", Math.round(c.temperature_2m) + "°C");
        chip("i-sky", "M7 18a4 4 0 010-8 6 6 0 0111.5 1.5A3.5 3.5 0 0118 18z", sky || "Weather");
        chip("i-wind", "M3 8h11a3 3 0 10-3-3M3 12h16a3 3 0 11-3 3M3 16h7", Math.round(c.wind_speed_10m) + " km/h");
        chip("i-hum", "M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z", c.relative_humidity_2m + "%");
      });
    }).catch(function () { if (mine !== ticket) return; at = 0; if (!$("ckPlace").textContent) $("ckPlace").textContent = zoneCity; note("Weather not available"); at = Date.now(); });
  }
  /* precise location if allowed; otherwise an approximate one from the network address */
  function save(lat, lon) { coords = { lat: +Number(lat).toFixed(2), lon: +Number(lon).toFixed(2) }; S.store("s7r-coords", coords); weather(); }
  function byNetwork() {
    json("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en").then(function (d) {
      if (typeof d.latitude !== "number") throw new Error();
      save(d.latitude, d.longitude); S.toast("Approximate location shown");
    }).catch(function () { S.toast("Location is not available"); });
  }
  $("ckLoc").onclick = function () {
    if (!navigator.geolocation) return byNetwork();
    navigator.geolocation.getCurrentPosition(function (g) { save(g.coords.latitude, g.coords.longitude); }, byNetwork, { timeout: 8000, maximumAge: 600000 });
  };
  window.addEventListener("online", function () { at = 0; });
  window.addEventListener("offline", function () { note("Offline"); });
  window.addEventListener("hashchange", tick);
  tick(); setInterval(tick, 1000);
})();

/* Pakistan, UK and US time in the top strip */
(function () {
  "use strict";
  var list = [].slice.call(document.querySelectorAll("[data-zone]")).map(function (node) {
    return { node: node, format: new Intl.DateTimeFormat("en-US", { timeZone: node.getAttribute("data-zone"), hour: "numeric", minute: "2-digit" }) };
  });
  function tick() { var now = new Date(); list.forEach(function (z) { var t = z.format.format(now); if (z.node.textContent !== t) z.node.textContent = t; }); }
  tick(); setInterval(tick, 1000);
})();
