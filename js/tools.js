/* S7R toolbox: everything runs in the browser, nothing is uploaded */
(function () {
  "use strict";
  var S = window.S7R, el = S.el, $ = S.$;

  function fill(n) { return n.toString(16).padStart(2, "0"); }
  function rnd(max) { var a = new Uint32Array(1), lim = Math.floor(4294967296 / max) * max; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % max; }
  function b64(t) { var b = ""; new TextEncoder().encode(t).forEach(function (x) { b += String.fromCharCode(x); }); return btoa(b); }
  function unb64(t) { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(t.trim()), function (c) { return c.charCodeAt(0); })); }

  /* South Asian number words: crore / lakh / thousand */
  var ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  var TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  function words(n) {
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
    var parts = [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [100, "Hundred"]];
    for (var i = 0; i < parts.length; i++) if (n >= parts[i][0]) { var r = n % parts[i][0]; return words(Math.floor(n / parts[i][0])) + " " + parts[i][1] + (r ? " " + words(r) : ""); }
  }
  function rupees(src) {
    var m = String(src).replace(/[,\s]/g, "").match(/^(\d{1,13})(?:\.(\d{1,2}))?$/);
    if (!m) throw new Error("Enter only an amount, e.g. 1250000 or 4500.50");
    var r = parseInt(m[1], 10), p = m[2] ? parseInt((m[2] + "0").slice(0, 2), 10) : 0;
    return "Rupees " + (r ? words(r) : "Zero") + (p ? " and " + words(p) + " Paisa" : "") + " Only";
  }

  function parseCSV(t) {
    var rows = [], row = [], cur = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (c !== "\r") cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function csvCell(v) { v = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  function diff(a, b) {
    var x = a.split("\n"), y = b.split("\n");
    if (x.length * y.length > 4000000) throw new Error("Text is too large (about 2000 lines max)");
    var L = [], i, j;
    for (i = 0; i <= x.length; i++) L.push(new Uint16Array(y.length + 1));
    for (i = x.length - 1; i >= 0; i--) for (j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = []; i = 0; j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { out.push("  " + x[i]); i++; j++; }
      else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) out.push("+ " + y[j++]);
      else out.push("- " + x[i++]);
    }
    return out.join("\n");
  }

  function hex2rgb(h) {
    var m = h.trim().replace("#", "");
    if (/^[0-9a-f]{3}$/i.test(m)) m = m.replace(/./g, "$&$&");
    if (!/^[0-9a-f]{6}$/i.test(m)) throw new Error("Enter a hex colour, e.g. #E91E8C");
    return [0, 2, 4].map(function (i) { return parseInt(m.substr(i, 2), 16); });
  }
  function lum(c) { var v = c.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }

  function parseDate(s) { var d = new Date(s + "T00:00:00Z"); if (isNaN(d)) throw new Error("Choose both dates"); return d; }
  function ymd(a, b) {
    if (a > b) { var t = a; a = b; b = t; }
    function addM(n) { var d = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + n, 1)); var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(a.getUTCDate(), last)); return d; }
    var m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
    if (addM(m) > b) m--;
    var days = Math.round((b - addM(m)) / 86400000), total = Math.round((b - a) / 86400000);
    return Math.floor(m / 12) + " saal, " + (m % 12) + " mahine, " + days + " din\nKul din: " + total + "\nKul hafte: " + Math.floor(total / 7) + " hafte " + (total % 7) + " din";
  }

  function shq(s) { return "'" + s.replace(/'/g, "'\\''") + "'"; }

  /* field: [id, label, type, default|options] ; actions: [label, fn(values) -> string|Promise] */
  var TOOLS = [
    { id: "words", ic: "💰", cat: "Documents", title: "Amount in Words", desc: "Amount in Rupee words (Lakh / Crore).",
      fields: [["amount", "Amount (PKR)", "text", "1250000"]], actions: [["Convert", function (v) { return rupees(v.amount); }]] },
    { id: "dates", ic: "📅", cat: "Documents", title: "Date / Age Calculator", desc: "Difference between two dates, or age.",
      fields: [["from", "Start (or date of birth)", "date", ""], ["to", "End", "date", ""]], actions: [["Calculate", function (v) { return ymd(parseDate(v.from), parseDate(v.to)); }]] },
    { id: "filing", ic: "🗂️", cat: "Documents", title: "Filing Name Builder", desc: "Year/Month/Date folder path and file name.",
      fields: [["date", "Document date", "date", ""], ["client", "Client / party", "text", ""], ["type", "Document type", "select", ["Affidavit", "Agreement", "Power of Attorney", "Application", "Deed", "Letter", "Other"]], ["ext", "Extension", "select", ["pdf", "docx", "jpg"]]],
      actions: [["Build", function (v) { var d = parseDate(v.date), y = d.getUTCFullYear(), m = String(d.getUTCMonth() + 1).padStart(2, "0"), day = String(d.getUTCDate()).padStart(2, "0"); function clean(s) { return s.trim().replace(/[\\\/:*?"<>|]+/g, "").replace(/\s+/g, "-"); } return y + "/" + m + "/" + day + "/" + y + "-" + m + "-" + day + "_" + (clean(v.client) || "client") + "_" + clean(v.type) + "." + v.ext; }]] },
    { id: "text", ic: "🔤", cat: "Text", title: "Text Counter & Case", desc: "Count words and change case.",
      fields: [["t", "Text", "textarea", ""]], actions: [
        ["Count", function (v) { var t = v.t; return "Characters: " + t.length + "\nWords: " + (t.trim() ? t.trim().split(/\s+/).length : 0) + "\nLines: " + (t ? t.split("\n").length : 0); }],
        ["UPPER", function (v) { return v.t.toUpperCase(); }], ["lower", function (v) { return v.t.toLowerCase(); }],
        ["Title Case", function (v) { return v.t.toLowerCase().replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }); }],
        ["slug-case", function (v) { return v.t.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, ""); }]] },
    { id: "diff", ic: "🆚", cat: "Text", title: "Text Compare", desc: "Line by line difference of two drafts.",
      fields: [["a", "Original", "textarea", ""], ["b", "Naya", "textarea", ""]], actions: [["Compare", function (v) { return diff(v.a, v.b); }]] },
    { id: "json", ic: "{ }", cat: "Developer", title: "JSON Formatter", desc: "Format, minify and validate.",
      fields: [["j", "JSON", "textarea", '{"name":"S7R-d","tools":["adb","cdr"]}']], actions: [["Format", function (v) { return JSON.stringify(JSON.parse(v.j), null, 2); }], ["Minify", function (v) { return JSON.stringify(JSON.parse(v.j)); }]] },
    { id: "csv", ic: "📋", cat: "Developer", title: "CSV ↔ JSON", desc: "The first row is used as the header.",
      fields: [["d", "Data", "textarea", "name,city\nAli,Peshawar"]], actions: [
        ["CSV → JSON", function (v) { var r = parseCSV(v.d); if (r.length < 2) throw new Error("A header and at least one row are needed"); return JSON.stringify(r.slice(1).map(function (row) { var o = {}; r[0].forEach(function (h, i) { o[h] = row[i] || ""; }); return o; }), null, 2); }],
        ["JSON → CSV", function (v) { var a = JSON.parse(v.d); if (!Array.isArray(a) || !a.length || !a.every(function (o) { return o && typeof o === "object" && !Array.isArray(o); })) throw new Error("An array of objects is needed"); var keys = []; a.forEach(function (o) { Object.keys(o).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); }); return [keys.map(csvCell).join(",")].concat(a.map(function (o) { return keys.map(function (k) { return csvCell(o[k]); }).join(","); })).join("\n"); }]] },
    { id: "encode", ic: "🔁", cat: "Developer", title: "Base64 / URL", desc: "Encode and decode (Urdu text too).",
      fields: [["t", "Input", "textarea", ""]], actions: [["Base64 encode", function (v) { return b64(v.t); }], ["Base64 decode", function (v) { return unb64(v.t); }], ["URL encode", function (v) { return encodeURIComponent(v.t); }], ["URL decode", function (v) { return decodeURIComponent(v.t); }]] },
    { id: "hash", ic: "#️⃣", cat: "Security", title: "Hash Generator", desc: "SHA-256 / SHA-1 of text or a file.",
      fields: [["t", "Text", "textarea", ""], ["f", "Or choose a file", "file", ""]], actions: [["Hash", function (v) {
        var data = v.f ? v.f.arrayBuffer() : Promise.resolve(new TextEncoder().encode(v.t));
        return data.then(function (d) { return Promise.all(["SHA-256", "SHA-1"].map(function (a) { return crypto.subtle.digest(a, d).then(function (h) { return a + ":\n" + Array.from(new Uint8Array(h), fill).join(""); }); })); }).then(function (x) { return (v.f ? "File: " + v.f.name + "\n" : "") + x.join("\n\n"); });
      }]] },
    { id: "pass", ic: "🔐", cat: "Security", title: "Password Generator", desc: "Crypto-secure random passwords.",
      fields: [["len", "Length (8–64)", "number", "18"], ["sym", "Symbols", "select", ["Yes", "No"]]], actions: [["Generate 5", function (v) {
        var n = Math.min(64, Math.max(8, parseInt(v.len, 10) || 18)), set = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789" + (v.sym === "Yes" ? "!@#$%^&*-_=+?" : "");
        return [1, 2, 3, 4, 5].map(function () { var s = ""; for (var i = 0; i < n; i++) s += set[rnd(set.length)]; return s; }).join("\n");
      }]] },
    { id: "uuid", ic: "🆔", cat: "Developer", title: "UUID Generator", desc: "Version 4 UUIDs.",
      fields: [["n", "Kitne (1–50)", "number", "5"]], actions: [["Generate", function (v) { var out = [], n = Math.min(50, Math.max(1, parseInt(v.n, 10) || 1)); while (out.length < n) { var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; out.push(Array.from(b, fill).join("").replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5")); } return out.join("\n"); }]] },
    { id: "time", ic: "⏱️", cat: "Developer", title: "Timestamp Converter", desc: "Unix time ↔ date (PKT).",
      fields: [["t", "Unix timestamp or ISO date (empty = now)", "text", ""]], actions: [["Convert", function (v) {
        var s = v.t.trim(), d = !s ? new Date() : /^\d+$/.test(s) ? new Date(s.length > 11 ? +s : s * 1000) : new Date(s);
        if (isNaN(d)) throw new Error("Invalid date");
        return "Unix (s): " + Math.floor(d / 1000) + "\nUnix (ms): " + d.getTime() + "\nUTC: " + d.toISOString() + "\nPKT: " + d.toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "full", timeStyle: "medium" });
      }]] },
    { id: "regex", ic: "🧪", cat: "Developer", title: "Regex Tester", desc: "JavaScript regular expressions.",
      fields: [["p", "Pattern", "text", "03\\d{2}-?\\d{7}"], ["f", "Flags", "text", "g"], ["t", "Test text", "textarea", "Call 0300-1234567 or 03111234567"]], actions: [["Test", function (v) {
        new RegExp(v.p, v.f);
        return new Promise(function (res, rej) {
          var out = [], code = "const re=new RegExp(" + JSON.stringify(v.p) + "," + JSON.stringify(v.f) + "),t=" + JSON.stringify(v.t) + ";let m,n=0;if(re.global){while((m=re.exec(t))&&n<200){n++;console.log(n+'. \"'+m[0]+'\" @ '+m.index+(m.length>1?'  groups: '+JSON.stringify(m.slice(1)):''));if(!m[0])re.lastIndex++}}else if((m=re.exec(t))){n=1;console.log('1. \"'+m[0]+'\" @ '+m.index)}console.log(n+' match(es)')";
          S.runJS(code, function (k, msg) { out.push(msg); }, function () { res(out.join("\n")); });
        });
      }]] },
    { id: "color", ic: "🎨", cat: "Design", title: "Color & Contrast", desc: "RGB/HSL and readability ratio.",
      fields: [["a", "Color (hex)", "text", "#E91E8C"], ["b", "Background (hex)", "text", "#0F0615"]], actions: [["Check", function (v) {
        var a = hex2rgb(v.a), b = hex2rgb(v.b), r = a[0] / 255, g = a[1] / 255, bl = a[2] / 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), l = (mx + mn) / 2, d = mx - mn;
        var h = !d ? 0 : mx === r ? ((g - bl) / d + 6) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4, s = !d ? 0 : d / (1 - Math.abs(2 * l - 1));
        var ratio = (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
        return "rgb(" + a.join(", ") + ")\nhsl(" + Math.round(h * 60) + ", " + Math.round(s * 100) + "%, " + Math.round(l * 100) + "%)\nContrast: " + ratio.toFixed(2) + ":1  " + (ratio >= 7 ? "AAA ✓" : ratio >= 4.5 ? "AA ✓" : ratio >= 3 ? "large text only" : "kamzor ✗");
      }]] },
    { id: "adb", ic: "📱", cat: "Android", title: "ADB Command Builder", desc: "Build a command and run it on your PC.",
      fields: [["task", "Kaam", "select", ["Device list", "Device model", "Install APK", "Screenshot", "Screen record", "Pull file", "Push file", "Logcat errors", "Battery info", "List user apps", "Reboot"]], ["arg", "Path (APK / file, agar chahiye)", "text", ""]],
      actions: [["Build", function (v) {
        var a = v.arg.trim(), q = a ? shq(a) : "<path>";
        return { "Device list": "adb devices -l", "Device model": "adb shell getprop ro.product.model", "Install APK": "adb install -r " + q, "Screenshot": "adb shell screencap -p /sdcard/screen.png\nadb pull /sdcard/screen.png", "Screen record": "adb shell screenrecord /sdcard/record.mp4\n# Stop with Ctrl+C, then:\nadb pull /sdcard/record.mp4", "Pull file": "adb pull " + q, "Push file": "adb push " + q + " /sdcard/Download/", "Logcat errors": "adb logcat *:E", "Battery info": "adb shell dumpsys battery", "List user apps": "adb shell pm list packages -3", "Reboot": "adb reboot" }[v.task] + (a && /Install|Pull|Push/.test(v.task) ? "\n\n# Quoting is for macOS/Linux/PowerShell; use double quotes in cmd.exe" : "");
      }]] },
    { id: "image", ic: "🖼️", cat: "Documents", title: "Image Resize / Compress", desc: "Shrink a scan or photo (nothing is uploaded).",
      fields: [["f", "Image", "file", "image/*"], ["w", "Max width (px)", "number", "1600"], ["q", "JPEG quality (10–95)", "number", "75"]], actions: [["Compress", function (v, box) {
        if (!v.f) throw new Error("Choose an image");
        return createImageBitmap(v.f).then(function (img) {
          var w = Math.min(img.width, Math.max(50, +v.w || 1600)), h = Math.round(img.height * w / img.width), c = document.createElement("canvas"); c.width = w; c.height = h;
          var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
          return new Promise(function (res) { c.toBlob(res, "image/jpeg", Math.min(95, Math.max(10, +v.q || 75)) / 100); }).then(function (blob) {
            var view = new Image(); view.src = c.toDataURL("image/jpeg", 0.6); view.alt = "Preview"; view.className = "tool__img";
            var b = el("button", "btn btn--sm btn--primary", "Download JPG"); b.type = "button"; b.onclick = function () { S.download(v.f.name.replace(/\.\w+$/, "") + "-small.jpg", blob); };
            box.textContent = ""; box.appendChild(view); box.appendChild(b);
            return w + "×" + h + "\n" + Math.round(v.f.size / 1024) + " KB → " + Math.round(blob.size / 1024) + " KB";
          });
        }, function () { throw new Error("This image could not be read"); });
      }]] }
  ];
  var PDFLIB = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js", QRLIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
  function saveButton(box, label, name, blob) { var b = el("button", "btn btn--sm btn--primary", label); b.type = "button"; b.onclick = function () { S.download(name, blob); }; box.textContent = ""; box.appendChild(b); }
  function pdfResult(box, doc, name) { return doc.save().then(function (bytes) { saveButton(box, "Download PDF", name, new Blob([bytes], { type: "application/pdf" })); return doc.getPageCount() + " pages · " + Math.round(bytes.length / 1024) + " KB"; }); }
  function openPdf(f) { return f.arrayBuffer().then(function (b) { return PDFLib.PDFDocument.load(b); }).catch(function () { throw new Error(f.name + ": PDF could not be opened (password protected or damaged)"); }); }
  TOOLS.push(
    { id: "pdfmerge", ic: "📎", cat: "Documents", title: "PDF Merge", desc: "Join several PDF files into one (in the order chosen).",
      fields: [["f", "PDF files", "files", "application/pdf"]], actions: [["Merge", function (v, box) {
        if (!v.f || v.f.length < 2) throw new Error("Choose at least 2 PDFs");
        return S.lib(PDFLIB).then(function () { return PDFLib.PDFDocument.create(); }).then(async function (out) {
          for (var i = 0; i < v.f.length; i++) { var src = await openPdf(v.f[i]); (await out.copyPages(src, src.getPageIndices())).forEach(function (p) { out.addPage(p); }); }
          return pdfResult(box, out, "merged.pdf");
        });
      }]] },
    { id: "pdfpages", ic: "✂️", cat: "Documents", title: "PDF Page Extract", desc: "Extract only the chosen pages.",
      fields: [["f", "PDF", "file", "application/pdf"], ["p", "Pages (maslan 1-3,5)", "text", "1"]], actions: [["Extract", function (v, box) {
        if (!v.f) throw new Error("Choose a PDF");
        return S.lib(PDFLIB).then(function () { return openPdf(v.f); }).then(async function (src) {
          var total = src.getPageCount(), want = [];
          v.p.split(",").forEach(function (part) { var m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!m) throw new Error("Write pages like: 1-3,5"); var a = +m[1], b = +(m[2] || m[1]); if (a < 1 || b > total || a > b) throw new Error("This PDF has pages 1 to " + total); for (var i = a; i <= b; i++) want.push(i - 1); });
          var out = await PDFLib.PDFDocument.create(); (await out.copyPages(src, want)).forEach(function (p) { out.addPage(p); });
          return pdfResult(box, out, "pages.pdf");
        });
      }]] },
    { id: "imgpdf", ic: "🧾", cat: "Documents", title: "Images → PDF", desc: "Turn scans or photos into one PDF.",
      fields: [["f", "Images", "files", "image/*"]], actions: [["Make PDF", function (v, box) {
        if (!v.f || !v.f.length) throw new Error("Choose images");
        return S.lib(PDFLIB).then(function () { return PDFLib.PDFDocument.create(); }).then(async function (out) {
          for (var i = 0; i < v.f.length; i++) {
            var img = await createImageBitmap(v.f[i]), k = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
            var jpg = await out.embedJpg(c.toDataURL("image/jpeg", 0.85)), wide = c.width > c.height, pw = wide ? 842 : 595, ph = wide ? 595 : 842, s = Math.min((pw - 36) / c.width, (ph - 36) / c.height);
            out.addPage([pw, ph]).drawImage(jpg, { x: (pw - c.width * s) / 2, y: (ph - c.height * s) / 2, width: c.width * s, height: c.height * s });
          }
          return pdfResult(box, out, "scans.pdf");
        });
      }]] },
    { id: "qr", ic: "🔳", cat: "Design", title: "QR Code Maker", desc: "QR code (PNG) for a link or text.",
      fields: [["t", "Text or link", "textarea", "https://github.com/Sah7r-Khan"]], actions: [["Make QR", function (v, box) {
        if (!v.t.trim()) throw new Error("Write some text");
        return S.lib(QRLIB).then(function () {
          qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
          var q = qrcode(0, "M"); q.addData(v.t); try { q.make(); } catch (e) { throw new Error("Text is too long"); }
          var n = q.getModuleCount(), s = 8, c = document.createElement("canvas"); c.width = c.height = (n + 8) * s;
          var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#000";
          for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * s, (y + 4) * s, s, s);
          return new Promise(function (res) { c.toBlob(res, "image/png"); }).then(function (blob) {
            saveButton(box, "Download PNG", "qr.png", blob);
            var i = new Image(); i.src = c.toDataURL(); i.alt = "QR code"; i.className = "tool__img"; box.insertBefore(i, box.firstChild); return "QR ready ✓";
          });
        });
      }]] }
  );
  S.tools = TOOLS;

  Array.prototype.unshift.apply(TOOLS, S.extraTools.filter(function (t) { return t.cat === "AI" || t.cat === "Photo"; }));
  Array.prototype.push.apply(TOOLS, S.extraTools.filter(function (t) { return t.cat !== "AI" && t.cat !== "Photo"; }));
  var grid = $("toolGrid"), panes = $("toolPanes"), cat = "All", current = null;
  function show(id, scroll) {
    current = id;
    TOOLS.forEach(function (t) { $("tool-" + t.id).hidden = t.id !== id; $("toolcard-" + t.id).classList.toggle("is-active", t.id === id); $("toolcard-" + t.id).setAttribute("aria-pressed", String(t.id === id)); });
    try { localStorage.setItem("s7r-tool", id); } catch (e) {}
    if (scroll && window.innerWidth < 900) $("tool-" + id).scrollIntoView({ block: "start", behavior: "smooth" });
  }
  S.showTool = show;

  TOOLS.forEach(function (t) {
    var card = el("button", "toolcard"); card.type = "button"; card.id = "toolcard-" + t.id;
    card.appendChild(el("span", "toolcard__ic", t.ic)); card.appendChild(el("strong", "", t.title)); card.appendChild(el("small", "", t.desc));
    card.onclick = function () { show(t.id, true); }; grid.appendChild(card);

    var pane = el("form", "tool"); pane.id = "tool-" + t.id; pane.hidden = true;
    pane.appendChild(el("h2", "tool__title", t.title));
    if (t.custom) { t.custom(pane); pane.onsubmit = function (e) { e.preventDefault(); }; panes.appendChild(pane); return; }
    var inputs = {};
    t.fields.forEach(function (f) {
      var lab = el("label", "field"); lab.appendChild(el("span", "", f[1]));
      var n = document.createElement(f[2] === "textarea" ? "textarea" : f[2] === "select" ? "select" : "input");
      n.id = "f-" + t.id + "-" + f[0];
      if (f[2] === "select") f[3].forEach(function (o) { var p = el("option", "", o); p.value = o; n.appendChild(p); });
      else if (f[2] === "file" || f[2] === "files") { n.type = "file"; n.multiple = f[2] === "files"; if (f[3]) n.accept = f[3]; }
      else { if (f[2] !== "textarea") n.type = f[2]; else { n.rows = 6; n.spellcheck = false; } n.value = f[3]; }
      if (t.id === "pass") n.setAttribute("data-nohot", "");
      inputs[f[0]] = n; lab.appendChild(n); pane.appendChild(lab);
    });
    var row = el("div", "tool__actions"), out = el("pre", "tool__out"), extra = el("div", "tool__extra");
    out.setAttribute("aria-live", "polite"); out.hidden = true;
    var copy = el("button", "btn btn--sm btn--ghost", "Copy result"); copy.type = "button"; copy.hidden = true; copy.onclick = function () { S.copyText(out.textContent, "Result copied"); };
    function go(fn) {
      var v = {}; Object.keys(inputs).forEach(function (k) { var n = inputs[k]; v[k] = n.type !== "file" ? n.value : n.multiple ? Array.from(n.files) : n.files[0]; });
      function put(text, bad) { out.textContent = text; out.hidden = false; out.classList.toggle("is-err", !!bad); copy.hidden = !!bad; }
      new Promise(function (res) { res(fn(v, extra)); }).then(function (r) { put(r); }, function (e) { put("⚠ " + e.message, true); });
    }
    t.actions.forEach(function (a, i) { var b = el("button", "btn btn--sm " + (i ? "btn--ghost" : "btn--primary"), a[0]); b.type = i ? "button" : "submit"; if (i) b.onclick = function () { go(a[1]); }; row.appendChild(b); });
    row.appendChild(copy);
    pane.onsubmit = function (e) { e.preventDefault(); go(t.actions[0][1]); };
    pane.appendChild(row); pane.appendChild(out); pane.appendChild(extra); panes.appendChild(pane);
  });

  $("toolSearch").addEventListener("input", function () { var q = this.value.toLowerCase(); TOOLS.forEach(function (t) { $("toolcard-" + t.id).hidden = (t.title + " " + t.desc + " " + t.cat).toLowerCase().indexOf(q) < 0; }); chips.querySelectorAll(".filter").forEach(function (x, i) { x.classList.toggle("is-active", i === 0); }); cat = "All"; });
  var chips = $("toolFilters");
  ["All"].concat(TOOLS.map(function (t) { return t.cat; }).filter(function (c, i, a) { return a.indexOf(c) === i; })).forEach(function (c) {
    var b = el("button", "filter" + (c === "All" ? " is-active" : ""), c); b.type = "button";
    b.onclick = function () { cat = c; chips.querySelectorAll(".filter").forEach(function (x) { x.classList.toggle("is-active", x === b); }); TOOLS.forEach(function (t) { $("toolcard-" + t.id).hidden = cat !== "All" && t.cat !== cat; }); var first = TOOLS.filter(function (t) { return cat === "All" || t.cat === cat; })[0]; if (cat !== "All" && TOOLS.filter(function (t) { return t.id === current; })[0].cat !== cat) show(first.id); };
    chips.appendChild(b);
  });
  var last = null; try { last = localStorage.getItem("s7r-tool"); } catch (e) {}
  show(TOOLS.some(function (t) { return t.id === last; }) ? last : TOOLS[0].id);
})();
