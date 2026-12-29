/* a matching logo for each of the added pages */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var pages = {
    services: ["Services", "M4 8h16v11H4zM9 8V5h6v3M4 13h16"],
    tools: ["Tools", "M14 6a4 4 0 015-1l-3 3 2 2 3-3a4 4 0 01-5 5l-8 8-3-3 8-8a4 4 0 011-3z"],
    media: ["Media", "M9 18V5l11-2v13M9 18a3 3 0 11-3-3 3 3 0 013 3zM20 16a3 3 0 11-3-3 3 3 0 013 3z"],
    studio: ["Studio", "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"],
    terminal: ["Terminal", "M4 6l6 6-6 6M12 19h8"],
    guides: ["Guides", "M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v14"]
  };
  function svg(tag, attrs) { var n = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); }); return n; }
  Object.keys(pages).forEach(function (key) {
    var page = document.querySelector('[data-page="' + key + '"]'), info = pages[key];
    var head = page && page.querySelector(key === "studio" ? ".studio__title" : ".section__head, .ws-head");
    if (!head) return;
    var box = document.createElement("div"), mark = svg("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" }), name = document.createElement("b");
    box.className = "pbrand"; box.setAttribute("data-noi18n", "");
    var tile = svg("rect", { width: 48, height: 48, rx: 12 }); tile.style.fill = "var(--accent)";
    var shade = svg("path", { d: "M48 0v36a12 12 0 01-12 12H0z" }); shade.style.fill = "var(--purple)";
    mark.appendChild(tile); mark.appendChild(shade);
    mark.appendChild(svg("path", { d: info[1], transform: "translate(10 10) scale(1.17)", fill: "none", stroke: "#fff", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    name.textContent = "S7R-d " + info[0];
    box.appendChild(mark); box.appendChild(name); head.insertBefore(box, head.firstChild);
  });
})();
