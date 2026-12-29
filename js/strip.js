/* The running strip shown at the top of every page */
(function () {
  "use strict";
  function svg(d) { return '<span class="tk__badge"><svg class="tk__ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg></span>'; }
  var items = [
    ["a", "tk--brand", 'href="app.html#videos"', svg("M8 5l11 7-11 7z") + "S7R-d Player"],
    ["a", "tk--mail", 'href="mailto:sgramdkhn@gmail.com" title="Email"', svg("M3 6h18v12H3zM3 7l9 7 9-7") + "<em>sgramdkhn@gmail.com</em>"],
    ["a", "tk--wa", 'href="https://wa.me/923119270763" target="_blank" rel="noopener" title="WhatsApp"', svg("M21 12a9 9 0 01-13.5 7.800L3 21l1.200-4.500A9 9 0 1121 12zM9 8.500c0 4 2.500 6.500 6.500 6.500") + "<em>WhatsApp</em>"],
    ["a", "tk--call", 'href="tel:+923119270763" title="Phone"', svg("M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2C10 21 3 14 3 6a2 2 0 012-2z") + "<em>+92 311 9270763</em>"]
  ];
  var zones = [["PK", "Asia/Karachi", "Pakistan time"], ["UK", "Europe/London", "United Kingdom time (London)"], ["US", "America/New_York", "United States time (New York)"]];
  var one = '<span class="tk__zones">' + zones.map(function (z) { return '<span title="' + z[2] + '"><b>' + z[0] + '</b><i data-zone="' + z[1] + '"></i></span>'; }).join("") + "</span>" +
    items.map(function (i) { return "<" + i[0] + ' class="tk__item ' + i[1] + '" ' + i[2] + ">" + i[3] + "</" + i[0] + ">"; }).join("");
  var half = one + one + one;
  var strip = document.createElement("div");
  strip.className = "tk"; strip.setAttribute("data-noi18n", "");
  strip.innerHTML = '<div class="tk__track"><div class="tk__set">' + half + '</div><div class="tk__set" aria-hidden="true">' + half.replace(/<a /g, '<a tabindex="-1" ') + "</div></div>";
  document.body.insertBefore(strip, document.body.firstChild);
  document.body.classList.add("has-strip");

  var formats = {};
  zones.forEach(function (z) { formats[z[1]] = new Intl.DateTimeFormat("en-US", { timeZone: z[1], hour: "numeric", minute: "2-digit" }); });
  var clocks = [].slice.call(strip.querySelectorAll("[data-zone]"));
  function tick() {
    var now = new Date();
    clocks.forEach(function (n) { var t = formats[n.getAttribute("data-zone")].format(now); if (n.textContent !== t) n.textContent = t; });
  }
  tick(); setInterval(tick, 1000);
})();
