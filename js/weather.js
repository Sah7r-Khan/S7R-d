/* Live weather from open-meteo.com (free, no key) */
(function () {
  "use strict";
  var S = window.S7R, el = S.el;
  var SKY = { 0: "☀️ Clear", 1: "🌤 Mostly clear", 2: "⛅ Partly cloudy", 3: "☁️ Cloudy", 45: "🌫 Fog", 48: "🌫 Fog", 51: "🌦 Drizzle", 53: "🌦 Drizzle", 55: "🌦 Drizzle", 61: "🌧 Light rain", 63: "🌧 Rain", 65: "🌧 Heavy rain", 71: "🌨 Snow", 73: "🌨 Snow", 75: "🌨 Heavy snow", 80: "🌦 Showers", 81: "🌧 Showers", 82: "⛈ Heavy showers", 95: "⛈ Thunderstorm", 96: "⛈ Thunderstorm", 99: "⛈ Thunderstorm" };
  S.sky = SKY;
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("Weather service error"); return r.json(); }); }
  S.extraTools.push({ id: "weather", ic: "⛅", cat: "Live", title: "Weather", desc: "Live weather for any city.",
    fields: [["city", "City", "text", "Peshawar"]], actions: [["Show weather", function (v) {
      return get("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(v.city.trim())).then(function (g) {
        var p = g.results && g.results[0]; if (!p) throw new Error("City not found");
        return get("https://api.open-meteo.com/v1/forecast?timezone=auto&latitude=" + p.latitude + "&longitude=" + p.longitude + "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min").then(function (d) {
          var c = d.current;
          return p.name + ", " + (p.country || "") + "\n" + (SKY[c.weather_code] || "") + "  " + c.temperature_2m + " °C\nHumidity " + c.relative_humidity_2m + "%   Wind " + c.wind_speed_10m + " km/h\n\n" +
            d.daily.time.map(function (day, i) { return day + "  " + (SKY[d.daily.weather_code[i]] || "") + "  " + d.daily.temperature_2m_min[i] + "° / " + d.daily.temperature_2m_max[i] + "°"; }).join("\n") + "\n\nData: open-meteo.com";
        });
      });
    }]] });
})();
