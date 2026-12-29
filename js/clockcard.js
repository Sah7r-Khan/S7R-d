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
    $("ckDate").textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    if (visible() && Date.now() - at > 15 * 60000) weather();
  }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }); }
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
    if (!navigator.onLine) { $("ckWx").textContent = "Offline"; $("ckPlace").textContent = zoneCity; return; }
    $("ckWx").textContent = "Loading…";
    place().then(function (p) {
      if (mine !== ticket) return;
      $("ckPlace").textContent = p.name;
      return json("https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lon + "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code").then(function (d) {
        if (mine !== ticket) return;
        var c = d.current;
        var sky = (S.sky[c.weather_code] || "").split(" "), more = S.el("span", "clk__extra", " · 💧" + c.relative_humidity_2m + "% · 💨 " + Math.round(c.wind_speed_10m) + " km/h");
        var word = S.el("span", "clk__extra", " " + sky.slice(1).join(" "));
        $("ckWx").textContent = sky[0] + " "; $("ckWx").appendChild(document.createTextNode(Math.round(c.temperature_2m) + "°C")); $("ckWx").appendChild(word); $("ckWx").appendChild(more);
      });
    }).catch(function () { if (mine !== ticket) return; at = 0; $("ckWx").textContent = "Weather not available"; at = Date.now(); });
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
  window.addEventListener("offline", function () { $("ckWx").textContent = "Offline"; });
  window.addEventListener("hashchange", tick);
  tick(); setInterval(tick, 1000);
})();
