(function () {
  "use strict";

  var form = document.getElementById("form");
  var basisField = document.getElementById("basisField");
  var messages = document.getElementById("messages");
  var resultsEl = document.getElementById("results");
  var chart = document.getElementById("chart");
  var SVG_NS = "http://www.w3.org/2000/svg";

  var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  var money0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  function usd(n) { return money.format(n); }
  function usd0(n) { return money0.format(n); }

  // Round tick values (1, 2 or 5 times a power of ten) that span min..max.
  function niceTicks(min, max, target) {
    var raw = (max - min) / target;
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
    var ticks = [];
    for (var v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) {
      ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    }
    return ticks;
  }
  function pct(n) { return (n * 100).toFixed(2) + "%"; }

  function readInput() {
    var data = new FormData(form);
    function num(name) {
      var raw = data.get(name);
      return raw === null || raw === "" ? NaN : Number(raw);
    }
    return {
      type: data.get("type"),
      stockPrice: num("stockPrice"),
      costBasis: num("costBasis"),
      strike: num("strike"),
      premium: num("premium"),
      contracts: num("contracts"),
      days: num("days"),
      fee: num("fee")
    };
  }

  function row(label, value, cls, wide) {
    var wrap = document.createElement("div");
    if (wide) { wrap.className = "wide"; }
    var dt = document.createElement("dt");
    dt.textContent = label;
    var dd = document.createElement("dd");
    dd.textContent = value;
    if (cls) { dd.className = cls; }
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    return wrap;
  }

  function clear(el) {
    while (el.firstChild) { el.removeChild(el.firstChild); }
  }

  function renderMessages(list, cls) {
    list.forEach(function (text) {
      var li = document.createElement("li");
      li.className = cls;
      li.textContent = text;
      messages.appendChild(li);
    });
  }

  function renderResults(input, r) {
    var isCall = input.type === "coveredCall";
    resultsEl.appendChild(row("Premium collected (after fees)", usd(r.credit), "good"));
    resultsEl.appendChild(row("Break-even price", usd(r.breakeven)));
    resultsEl.appendChild(row("Capital tied up", usd(r.capital)));
    resultsEl.appendChild(row("Maximum profit", usd(r.maxProfit), r.maxProfit >= 0 ? "good" : "bad"));
    resultsEl.appendChild(row("Maximum loss (stock to $0)", usd(-r.maxLoss), "bad"));
    resultsEl.appendChild(row("Premium yield", pct(r.premiumYield)));
    resultsEl.appendChild(row("Annualized premium yield", pct(r.annualizedPremiumYield)));
    if (isCall) {
      resultsEl.appendChild(row("Return if called away", pct(r.maxReturn)));
      resultsEl.appendChild(row("Annualized, if called away", pct(r.annualizedMaxReturn)));
      resultsEl.appendChild(row("Downside protection vs. current price", pct(r.downsideProtectionPct)));
    } else {
      resultsEl.appendChild(row("Effective purchase price if assigned", usd(r.breakeven)));
      resultsEl.appendChild(row("Discount to current price", pct(r.discountToCurrentPct)));
    }
  }

  function svg(name, attrs, text) {
    var el = document.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (text !== undefined) { el.textContent = text; }
    return el;
  }

  function drawChart(input, r) {
    clear(chart);
    // Size the drawing to the real width so text stays readable on phones.
    var W = Math.max(300, Math.round(chart.getBoundingClientRect().width)) || 640;
    var H = W < 500 ? 260 : 300;
    var L = W < 500 ? 56 : 64, R = 16, T = 16, B = 40;
    chart.setAttribute("viewBox", "0 0 " + W + " " + H);
    var curve = OptionsCalc.payoffCurve(input, 61);
    var xs = curve.map(function (p) { return p.price; });
    var ys = curve.map(function (p) { return p.profit; });
    var xMin = Math.min.apply(null, xs), xMax = Math.max.apply(null, xs);
    var yMin = Math.min(0, Math.min.apply(null, ys)), yMax = Math.max(0, Math.max.apply(null, ys));
    var pad = (yMax - yMin) * 0.08 || 1;
    yMin -= pad; yMax += pad;

    function sx(x) { return L + ((x - xMin) / (xMax - xMin)) * (W - L - R); }
    function sy(y) { return T + ((yMax - y) / (yMax - yMin)) * (H - T - B); }

    // axes and zero line
    chart.appendChild(svg("line", { "class": "axis", x1: L, y1: T, x2: L, y2: H - B }));
    chart.appendChild(svg("line", { "class": "axis", x1: L, y1: H - B, x2: W - R, y2: H - B }));
    chart.appendChild(svg("line", { "class": "zero", x1: L, y1: sy(0), x2: W - R, y2: sy(0) }));

    // y ticks (round values, always including $0 when it is in range)
    niceTicks(yMin, yMax, 5).forEach(function (yv) {
      chart.appendChild(svg("text", { x: L - 6, y: sy(yv) + 4, "text-anchor": "end" }, usd0(yv)));
    });
    // x ticks
    niceTicks(xMin, xMax, 5).forEach(function (xv) {
      chart.appendChild(svg("text", { x: sx(xv), y: H - B + 16, "text-anchor": "middle" }, usd0(xv)));
    });
    chart.appendChild(svg("text", { x: (L + W - R) / 2, y: H - 4, "text-anchor": "middle" }, "Stock price at expiration"));

    // payoff line
    var points = curve.map(function (p) { return sx(p.price).toFixed(1) + "," + sy(p.profit).toFixed(1); }).join(" ");
    chart.appendChild(svg("polyline", { "class": "line", points: points }));

    // current price and break-even markers
    chart.appendChild(svg("line", { "class": "marker-now", x1: sx(input.stockPrice), y1: T, x2: sx(input.stockPrice), y2: H - B }));
    chart.appendChild(svg("text", { x: sx(input.stockPrice) + 4, y: T + 10 }, "Now " + usd(input.stockPrice)));
    if (r.breakeven > xMin && r.breakeven < xMax) {
      chart.appendChild(svg("line", { "class": "marker-be", x1: sx(r.breakeven), y1: T, x2: sx(r.breakeven), y2: H - B }));
      chart.appendChild(svg("text", { x: sx(r.breakeven) - 4, y: T + 24, "text-anchor": "end" }, "Break-even " + usd(r.breakeven)));
    }

    chart.setAttribute("aria-label",
      "Profit and loss at expiration. Maximum profit " + usd(r.maxProfit) +
      ", break-even at " + usd(r.breakeven) + ".");
  }

  function update() {
    var input = readInput();
    basisField.hidden = input.type !== "coveredCall";
    clear(messages);
    clear(resultsEl);
    clear(chart);

    var r = OptionsCalc.calculate(input);
    if (r.errors.length) {
      renderMessages(r.errors, "error");
      return;
    }
    renderMessages(r.warnings, "warn");
    renderResults(input, r);
    drawChart(input, r);
  }

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(update, 150);
  });

  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", function (e) { e.preventDefault(); });

  // Covered calls usually start from an existing position: set sensible defaults.
  form.elements.type.forEach(function (radio) {
    radio.addEventListener("change", function () {
      if (radio.checked && radio.value === "coveredCall") {
        form.elements.strike.value = "52";
        form.elements.premium.value = "1.00";
      } else if (radio.checked) {
        form.elements.strike.value = "48";
        form.elements.premium.value = "1.20";
      }
      update();
    });
  });

  update();
})();
