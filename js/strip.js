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

/* The same icon menu on every page */
(function () {
  "use strict";
  var links = document.getElementById("navLinks");
  if (!links) return;
  var menu = [
    ["Home", "index.html", "M3 11l9-8 9 8M5 10v10h14V10"],
    ["Résumé", "about.html", "M6 3h9l4 4v14H6zM9 12h6M9 16h6"],
    ["Lab", "lab.html", "M9 3h6M10 3v6l-5 10a1 1 0 001 2h12a1 1 0 001-2L14 9V3M8 15h8"],
    ["Services", "app.html#services", "M4 8h16v11H4zM9 8V5h6v3M4 13h16"],
    ["Tools", "app.html#tools", "M14 6a4 4 0 015-1l-3 3 2 2 3-3a4 4 0 01-5 5l-8 8-3-3 8-8a4 4 0 011-3z"],
    ["Studio", "app.html#studio", "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"],
    ["Terminal", "app.html#terminal", "M4 6l6 6-6 6M12 19h8"],
    ["Videos", "app.html#videos", "M3 5h18v14H3zM10 9l5 3-5 3z"],
    ["Media", "app.html#media", "M9 18V5l11-2v13M9 18a3 3 0 11-3-3 3 3 0 013 3zM20 16a3 3 0 11-3-3 3 3 0 013 3z"],
    ["Guides", "app.html#guides", "M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v14"],
    ["Contact", "index.html#contact", "M3 6h18v12H3zM3 7l9 7 9-7"]
  ];
  var file = location.pathname.split("/").pop() || "index.html";
  /* the added pages (app.html) already have this menu in their markup */
  if (file === "app.html") return;
  links.textContent = "";
  menu.forEach(function (m) {
    var a = document.createElement("a");
    a.href = m[1];
    a.innerHTML = '<svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="' + m[2] + '"/></svg>';
    a.appendChild(document.createTextNode(m[0]));
    if (m[1] === file) a.className = "is-active";
    a.addEventListener("click", function () {
      links.classList.remove("is-open");
      var burger = document.getElementById("navBurger");
      if (burger) burger.setAttribute("aria-expanded", "false");
    });
    links.appendChild(a);
  });
  var gh = document.querySelector(".nav__actions a.btn--sm");
  if (gh) {
    gh.classList.add("nav__gh");
    gh.insertAdjacentHTML("afterbegin", '<svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4 1.300-4-2-6-2.500M15 21v-3.500c0-1 .100-1.400-.500-2 2.800-.300 5.500-1.400 5.500-6a4.600 4.600 0 00-1.300-3.200 4.200 4.200 0 00-.100-3.200s-1.100-.300-3.600 1.300a12 12 0 00-6 0C6.500 2.800 5.400 3.100 5.400 3.100a4.200 4.200 0 00-.100 3.200A4.600 4.600 0 004 9.500c0 4.600 2.700 5.700 5.500 6-.600.600-.600 1.200-.500 2V21"/></svg>');
  }
  document.body.classList.add("wide-nav");
})();
