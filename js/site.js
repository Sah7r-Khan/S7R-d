/* Shared essentials for secondary pages: themes, nav, clock, progress, to-top */
(function () {
  "use strict";
  function $(id){return document.getElementById(id);}
  function el(t,c,h){var n=document.createElement(t);if(c)n.className=c;if(h!=null)n.innerHTML=h;return n;}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var THEMES = [
    { id:"luxe", name:"Luxe Dark", dot:"linear-gradient(120deg,#E91E8C,#B565FF)" },
    { id:"cyber", name:"Cyber", dot:"linear-gradient(120deg,#22D3EE,#3B82F6)" },
    { id:"ember", name:"Ember", dot:"linear-gradient(120deg,#FB7185,#F59E0B)" },
    { id:"ocean", name:"Ocean", dot:"linear-gradient(120deg,#38BDF8,#6366F1)" },
    { id:"matrix", name:"Matrix", dot:"linear-gradient(120deg,#4ADE80,#16A34A)" },
    { id:"light", name:"Light", dot:"linear-gradient(120deg,#C01574,#7C22C7)" }
  ];
  window.S7R_THEMES = THEMES;

  function applyTheme(id){
    document.documentElement.setAttribute("data-theme", id);
    try { localStorage.setItem("s7r-theme", id); } catch(e){}
    var menu = $("themeMenu");
    if (menu) Array.prototype.forEach.call(menu.children, function(c){ c.classList.toggle("is-active", c.getAttribute("data-theme")===id); });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#0F0615");
    document.dispatchEvent(new CustomEvent("s7r:theme", { detail:{ id:id } }));
  }
  window.S7R_applyTheme = applyTheme;

  // theme picker
  var menu = $("themeMenu"), btn = $("themeBtn"), picker = $("themePicker");
  if (menu && btn && picker) {
    THEMES.forEach(function(t){
      var b = el("button","theme-opt",'<span class="theme-opt__dot" style="background:'+t.dot+'"></span>'+esc(t.name));
      b.type="button"; b.setAttribute("role","menuitem"); b.setAttribute("data-theme",t.id);
      b.addEventListener("click", function(){ applyTheme(t.id); menu.classList.remove("is-open"); btn.setAttribute("aria-expanded","false"); });
      menu.appendChild(b);
    });
    btn.addEventListener("click", function(e){ e.stopPropagation(); var o=menu.classList.toggle("is-open"); btn.setAttribute("aria-expanded",String(o)); });
    document.addEventListener("click", function(e){ if(!picker.contains(e.target)){ menu.classList.remove("is-open"); btn.setAttribute("aria-expanded","false"); } });
    document.addEventListener("keydown", function(e){ if(e.key==="Escape") menu.classList.remove("is-open"); });
  }
  var saved=null; try{ saved=localStorage.getItem("s7r-theme"); }catch(e){}
  applyTheme(saved && THEMES.some(function(t){return t.id===saved;}) ? saved : "luxe");

  // mobile nav
  var burger=$("navBurger"), links=$("navLinks");
  if (burger && links) {
    burger.addEventListener("click", function(){ var o=links.classList.toggle("is-open"); burger.setAttribute("aria-expanded",String(o)); burger.setAttribute("aria-label", o?"Close menu":"Open menu"); });
    links.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", function(){ links.classList.remove("is-open"); burger.setAttribute("aria-expanded","false"); }); });
  }

  // nav scrolled + progress + to-top
  var nav=$("nav"), progress=$("scrollProgress"), toTop=$("toTop");
  function onScroll(){
    var y=window.scrollY||0;
    if(nav) nav.classList.toggle("is-scrolled", y>8);
    var docH=document.documentElement.scrollHeight-window.innerHeight;
    if(progress) progress.style.width=(docH>0?(y/docH)*100:0)+"%";
    if(toTop) toTop.classList.toggle("is-shown", y>600);
  }
  window.addEventListener("scroll", onScroll, { passive:true }); onScroll();
  if(toTop) toTop.addEventListener("click", function(){ window.scrollTo({top:0,behavior:reduce?"auto":"smooth"}); });

  // live clock (optional element)
  var clock=$("clock");
  if (clock) {
    function tick(){
      try {
        var parts = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).formatToParts(new Date());
        var o={}; parts.forEach(function(p){o[p.type]=p.value;});
        clock.textContent=o.hour+":"+o.minute+":"+o.second+" PKT";
      } catch(e){ clock.textContent=""; }
    }
    tick(); setInterval(tick,1000);
  }

  // reveal
  var items=document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) { items.forEach(function(n){n.classList.add("is-visible");}); }
  else {
    var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("is-visible"); io.unobserve(e.target);} }); },{threshold:.12,rootMargin:"0px 0px -40px 0px"});
    items.forEach(function(n){ io.observe(n); });
  }

  // skill bars (animate on view)
  var bars=document.querySelectorAll(".skillbar__fill[data-pct]");
  if (bars.length){
    if (reduce || !("IntersectionObserver" in window)) bars.forEach(function(b){ b.style.width=b.getAttribute("data-pct")+"%"; });
    else {
      var so=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.style.width=e.target.getAttribute("data-pct")+"%"; so.unobserve(e.target);} }); },{threshold:.4});
      bars.forEach(function(b){ so.observe(b); });
    }
  }

  var yr=$("year"); if(yr) yr.textContent=String(new Date().getFullYear());
})();
