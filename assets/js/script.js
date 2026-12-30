/* ============================================================
   مواقف ذكية — السكربت المشترك بين الصفحات الخمس
   JavaScript خالص، يعمل دون إنترنت ودون أي مكتبة خارجية.
   كل أداة تعمل فقط إذا وُجد عنصرها في الصفحة.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- أدوات مساعدة ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function fmt(n, digits) {
    var d = typeof digits === "number" ? digits : 0;
    if (!isFinite(n)) { return "—"; }
    return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function clockNow() {
    var d = new Date();
    var p = function (v) { return (v < 10 ? "0" : "") + v; };
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  /* ---------- 1) قائمة التنقل على الشاشات الصغيرة ---------- */
  var toggle = $(".nav-toggle");
  var nav = $("#site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    $$("#site-nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- 2) سنة التذييل ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ============================================================
     3) لوحة المواقف التفاعلية (الصفحة الرئيسية)
     ============================================================ */
  var demo = $("#parking-demo");
  if (demo) {
    var TOTAL = 24;
    var slotsBox = $("#slot-grid", demo);
    var freeEl = $("#demo-free", demo);
    var busyEl = $("#demo-busy", demo);
    var rateEl = $("#demo-rate", demo);
    var meterEl = $("#demo-meter", demo);
    var statusEl = $("#demo-status", demo);
    var initialBusy = [2, 3, 7, 9, 10, 14, 18, 19, 22];
    var state = [];

    function buildSlots() {
      state = [];
      slotsBox.innerHTML = "";
      for (var i = 1; i <= TOTAL; i++) {
        var busy = initialBusy.indexOf(i) !== -1;
        state.push(busy);
        var b = document.createElement("button");
        b.type = "button";
        b.className = "slot";
        b.dataset.index = String(i - 1);
        b.dataset.busy = busy ? "1" : "0";
        b.textContent = String(i);
        b.setAttribute("aria-label", "موقف رقم " + i + " — " + (busy ? "مشغول" : "متاح"));
        slotsBox.appendChild(b);
      }
      paint("جاهز. اضغط على أي موقف لتحجزه أو لتحرره.");
    }

    function paint(message) {
      var busy = 0;
      $$(".slot", slotsBox).forEach(function (b, idx) {
        var isBusy = !!state[idx];
        b.dataset.busy = isBusy ? "1" : "0";
        b.setAttribute("aria-label", "موقف رقم " + (idx + 1) + " — " + (isBusy ? "مشغول" : "متاح"));
        if (isBusy) { busy++; }
      });
      var free = TOTAL - busy;
      var rate = Math.round((busy / TOTAL) * 100);
      freeEl.textContent = String(free);
      busyEl.textContent = String(busy);
      rateEl.textContent = rate + "%";
      meterEl.style.width = rate + "%";
      if (message) { statusEl.textContent = message; }
      statusEl.textContent = statusEl.textContent + " · آخر تحديث " + clockNow();
    }

    slotsBox.addEventListener("click", function (e) {
      var btn = e.target.closest(".slot");
      if (!btn) { return; }
      var idx = Number(btn.dataset.index);
      state[idx] = !state[idx];
      paint(state[idx] ? "تم حجز الموقف رقم " + (idx + 1) + "." : "تم تحرير الموقف رقم " + (idx + 1) + ".");
    });

    var rush = $("#demo-rush", demo);
    if (rush) {
      rush.addEventListener("click", function () {
        var target = Math.round(TOTAL * (0.79 + Math.random() * 0.12));
        var order = state.map(function (_, i) { return i; });
        for (var i = order.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = order[i]; order[i] = order[j]; order[j] = t;
        }
        state = state.map(function () { return false; });
        for (var k = 0; k < target; k++) { state[order[k]] = true; }
        paint("محاكاة ساعة الذروة: " + target + " موقفاً مشغولاً من " + TOTAL + ".");
      });
    }

    var reset = $("#demo-reset", demo);
    if (reset) {
      reset.addEventListener("click", function () {
        state = state.map(function () { return false; });
        paint("أُفرغت اللوحة: كل المواقف متاحة.");
      });
    }

    buildSlots();
  }

  /* ============================================================
     4) حاسبة الحمل الحسابي (صفحة الكفاءة والطلب)
     ============================================================ */
  var compute = $("#compute-tool");
  if (compute) {
    var cSlots = $("#c-slots", compute);
    var cRefresh = $("#c-refresh", compute);
    var cCams = $("#c-cams", compute);
    var cEdge = $("#c-edge", compute);

    function readRange(input, out, suffix) {
      input.addEventListener("input", function () {
        if (out) { out.textContent = fmt(Number(input.value)) + suffix; }
        update();
      });
    }

    function setOut(sel, text) { var el = $(sel, compute); if (el) { el.textContent = text; } }

    function update() {
      var n = Number(cSlots.value);
      var refresh = Number(cRefresh.value);
      var cams = Number(cCams.value);
      var edge = cEdge ? cEdge.checked : true;

      var msgPerSec = n / refresh;
      var sensorGB = (msgPerSec * 86400 * 120) / 1e9;          /* 120 بايت لكل رسالة */
      var videoGB = cams * 21.6 * (edge ? 0.1 : 1);            /* 2 ميجابت/ث لكل كاميرا */
      var appGB = 2;                                            /* التطبيق والمدفوعات والسجلات */
      var totalGB = sensorGB + videoGB + appGB;

      setOut("#r-msg", fmt(msgPerSec, 1) + " رسالة/ث");
      setOut("#r-sensor", fmt(sensorGB, 2) + " جيجابايت");
      setOut("#r-video", fmt(videoGB, 1) + " جيجابايت");
      setOut("#r-total", fmt(totalGB, 1) + " جيجابايت");
      setOut("#r-year", fmt((totalGB * 365) / 1000, 1) + " تيرابايت");
      setOut("#r-drives", fmt((totalGB * 365) / 1000, 0) + " قرص 1 تيرابايت");

      var max = Math.max(sensorGB, videoGB, appGB, 0.001);
      var pct = function (v) { return Math.max(3, Math.round((v / max) * 100)); };
      var bv = $("#bar-video", compute), bs = $("#bar-sensor", compute), ba = $("#bar-app", compute);
      if (bv) { bv.style.width = pct(videoGB) + "%"; }
      if (bs) { bs.style.width = pct(sensorGB) + "%"; }
      if (ba) { ba.style.width = pct(appGB) + "%"; }
      setOut("#bar-video-v", fmt(videoGB, 1) + " ج.ب/يوم");
      setOut("#bar-sensor-v", fmt(sensorGB, 2) + " ج.ب/يوم");
      setOut("#bar-app-v", fmt(appGB, 1) + " ج.ب/يوم");
      setOut("#c-mode", edge ? "ترشيح على الحافة" : "بث كامل إلى السحابة");
    }

    readRange(cSlots, $("#v-slots", compute), " موقف");
    readRange(cRefresh, $("#v-refresh", compute), " ثانية");
    readRange(cCams, $("#v-cams", compute), " كاميرا");
    if (cEdge) { cEdge.addEventListener("change", update); }
    update();
  }

  /* ============================================================
     5) حاسبة الوقت والوقود (صفحة الأثر)
     ============================================================ */
  var savings = $("#savings-tool");
  if (savings) {
    var sCars = $("#s-cars", savings);
    var sBefore = $("#s-before", savings);
    var sAfter = $("#s-after", savings);
    var sPrice = $("#s-price", savings);

    var IDLE_L_PER_HOUR = 0.7;   /* افتراض توضيحي */
    var KG_CO2_PER_L = 2.31;     /* معامل احتراق البنزين */
    var WORK_DAYS = 250;

    function setOutS(sel, text) { var el = $(sel, savings); if (el) { el.textContent = text; } }

    function updateSavings() {
      var cars = Number(sCars.value);
      var before = Number(sBefore.value);
      var after = Number(sAfter.value);
      if (after > before) { after = before; sAfter.value = String(before); }

      var perCar = before - after;
      var hoursDay = (cars * perCar) / 60;
      var hoursYear = hoursDay * WORK_DAYS;
      var litresDay = hoursDay * IDLE_L_PER_HOUR;
      var litresYear = litresDay * WORK_DAYS;
      var co2Year = litresYear * KG_CO2_PER_L;
      var price = Number(sPrice.value) || 0;
      var costYear = litresYear * price;

      setOutS("#v-cars", fmt(cars) + " سيارة");
      setOutS("#v-before", fmt(before) + " دقيقة");
      setOutS("#v-after", fmt(after) + " دقيقة");
      setOutS("#r-percar", fmt(perCar) + " دقيقة");
      setOutS("#r-hours-day", fmt(hoursDay, 1) + " ساعة");
      setOutS("#r-hours-year", fmt(hoursYear) + " ساعة");
      setOutS("#r-fuel-day", fmt(litresDay, 1) + " لتر");
      setOutS("#r-fuel-year", fmt(litresYear) + " لتر");
      setOutS("#r-co2", fmt(co2Year) + " كجم");
      setOutS("#r-cost", fmt(costYear) + " جنيه/سنة");
      setOutS("#r-cut", fmt(Math.round((perCar / (before || 1)) * 100)) + "%");
    }

    [sCars, sBefore, sAfter, sPrice].forEach(function (el) {
      if (!el) { return; }
      el.addEventListener("input", updateSavings);
      el.addEventListener("change", updateSavings);
    });
    updateSavings();
  }
})();

/* ============================================================
   6) ظهور أسماء الطلاب بالتمرير (شريط الاعتمادات)
   ============================================================ */
(function () {
  "use strict";
  var rows = Array.prototype.slice.call(document.querySelectorAll(".credit"));
  if (!rows.length) { return; }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    rows.forEach(function (r) { r.classList.add("is-in"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.15 });
  rows.forEach(function (r) { io.observe(r); });
})();
