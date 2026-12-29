/* Idle screen of the player: an animated advert for the owner's GitHub */
(function () {
  "use strict";
  var S = window.S7R, el = S.el, $ = S.$, box = $("s7p"), frame = $("ytFrame");
  var GH = "https://github.com/Sah7r-Khan";
  var ad = el("a", "s7ad"), body = el("span", "s7ad__body"), bar = el("span", "s7ad__bar");
  ad.href = GH; ad.target = "_blank"; ad.rel = "noopener"; ad.setAttribute("data-noi18n", "");
  ad.appendChild(el("span", "s7ad__tag", "My GitHub")); ad.appendChild(body); ad.appendChild(bar);
  var stats = "";
  var slides = [{ icon: "photo", title: "Saghir Ahmad", text: "@Sah7r-Khan · S7R-d [Built Different]", tag: function () { return stats || "Open-source projects on GitHub"; } }]
    .concat((S.projects || []).map(function (p) { return { icon: p.icon, title: p.name, text: p.desc, tag: function () { return p.lang; } }; }))
    .concat([{ icon: "⭐", title: "See all my work", text: "github.com/Sah7r-Khan", tag: function () { return "Follow on GitHub"; } }]);
  var at = 0;
  function show() {
    var s = slides[at % slides.length], icon;
    if (s.icon === "photo") { icon = el("img", "s7ad__icon"); icon.src = "assets/photo/saghir.png"; icon.alt = ""; }
    else icon = el("span", "s7ad__icon", s.icon);
    body.textContent = "";
    [icon, el("strong", "", s.title), el("small", "", s.text), el("em", "", s.tag())].forEach(function (n) { body.appendChild(n); });
    bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
  }
  function idle() { frame.textContent = ""; frame.appendChild(ad); box.classList.add("is-idle"); $("s7pTitle").textContent = "Featured: my GitHub"; show(); }
  S.playerIdle = idle;
  setInterval(function () {
    if (location.hash !== "#videos" || document.hidden || !box.classList.contains("is-idle") || box.closest(".no-anim")) return;
    at++; show();
  }, 4000);
  fetch("https://api.github.com/users/Sah7r-Khan").then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
    .then(function (d) { stats = d.public_repos + " public repositories · " + d.followers + " followers"; }).catch(function () {});
  idle();
})();
