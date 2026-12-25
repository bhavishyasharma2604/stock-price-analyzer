const $ = id => document.getElementById(id);
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
let data = null, chart = null;

const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const f2 = x => x.toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});

/* ---------- CSV reading (same logic as the C program) ---------- */
function splitLine(line){
  const out = []; let cur = "", q = false;
  for (const ch of line){
    if (ch === '"'){ q = !q; continue; }
    if (ch === "," && !q){ out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim());
}
function dateKey(s){
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return +m[1]*10000 + +m[2]*100 + +m[3];
  m = s.match(/^(\d{1,2})-([A-Za-z]{3})[A-Za-z]*-(\d{4})/);
  if (m){
    const i = MON.findIndex(x => x.toLowerCase() === m[2].toLowerCase());
    if (i >= 0) return +m[3]*10000 + (i+1)*100 + +m[1];
  }
  return 0;
}
function parseCSV(text){
  text = text.replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 4) throw new Error("The file has too few rows.");
  const head = splitLine(lines[0]).map(h => h.toLowerCase());
  let dc = head.findIndex(h => h.includes("date")); if (dc < 0) dc = 0;
  const cc = head.findIndex(h => h.includes("close") && !h.includes("prev"));
  if (cc < 0) throw new Error("Could not find a Close column in the header row.");
  const rows = [];
  for (let i = 1; i < lines.length; i++){
    const f = splitLine(lines[i]);
    if (f.length <= Math.max(dc, cc)) continue;
    const c = parseFloat(f[cc].replace(/,/g, ""));
    if (!(c > 0)) continue;
    rows.push({date: f[dc], key: dateKey(f[dc]), close: c});
  }
  if (rows.length < 3) throw new Error("Fewer than 3 valid price rows were found.");
  let reversed = false;
  if (rows[0].key && rows[rows.length-1].key && rows[0].key > rows[rows.length-1].key){ rows.reverse(); reversed = true; }
  return {rows, closeName: head[cc], reversed};
}

/* ---------- calculations ---------- */
function calcSMA(p, w){
  const o = []; let s = 0;
  for (let i = 0; i < p.length; i++){ s += p[i]; if (i >= w) s -= p[i-w]; o.push(i >= w-1 ? s/w : null); }
  return o;
}
function calcEMA(p, w){
  const a = 2/(w+1), o = [p[0]];
  for (let i = 1; i < p.length; i++) o.push(a*p[i] + (1-a)*o[i-1]);
  return o;
}
function volatility(p){
  const r = []; for (let i = 1; i < p.length; i++) r.push((p[i]-p[i-1])/p[i-1]);
  const m = r.reduce((a,b) => a+b, 0)/r.length;
  return Math.sqrt(r.reduce((a,b) => a + (b-m)*(b-m), 0)/(r.length-1));
}
function maxDrawdown(p){
  let peak = p[0], mdd = 0;
  for (const x of p){ if (x > peak) peak = x; mdd = Math.max(mdd, (peak-x)/peak); }
  return mdd;
}

/* ---------- display ---------- */
function setMsg(t, err){ const m = $("msg"); m.textContent = t; m.className = "msg" + (err ? " err" : ""); }

function render(){
  if (!data) return;
  const rows = data.rows, p = rows.map(r => r.close), n = p.length;
  const ws = parseInt($("wSma").value, 10), we = parseInt($("wEma").value, 10);
  if (!(ws >= 2 && ws <= n) || !(we >= 2 && we <= n)){
    setMsg("Both windows must be whole numbers between 2 and " + n + ".", true); return;
  }
  setMsg((data.sample ? "Showing generated sample data (random numbers, not a real stock). " : "") +
    "Loaded " + n + " trading days (" + rows[0].date + " to " + rows[n-1].date + "). Close column: “" + data.closeName + "”." +
    (data.reversed ? " The file was newest-first, so it was reversed to oldest-first." : ""));

  const sma = calcSMA(p, ws), ema = calcEMA(p, we);
  let hi = 0, lo = 0;
  for (let i = 1; i < n; i++){ if (p[i] > p[hi]) hi = i; if (p[i] < p[lo]) lo = i; }
  const vol = volatility(p), mdd = maxDrawdown(p);

  const cards = [
    ["Trading days", String(n), rows[0].date + " to " + rows[n-1].date],
    ["Latest close", f2(p[n-1]), rows[n-1].date],
    ["Highest close", f2(p[hi]), rows[hi].date],
    ["Lowest close", f2(p[lo]), rows[lo].date],
    ["Daily volatility", (vol*100).toFixed(4) + "%", "std. dev. of daily returns"],
    ["Annualized volatility", (vol*Math.sqrt(252)*100).toFixed(2) + "%", "daily × √252"],
    ["Maximum drawdown", (mdd*100).toFixed(2) + "%", "largest fall from a peak"],
    ["Latest SMA / EMA", f2(sma[n-1]) + " / " + f2(ema[n-1]), "windows " + ws + " / " + we]
  ];
  $("stats").innerHTML = cards.map(c =>
    '<div class="stat"><div class="k">' + esc(c[0]) + '</div><div class="v">' + esc(c[1]) + '</div><div class="s">' + esc(c[2]) + '</div></div>').join("");

  const text = css("--text"), muted = css("--muted");
  if (chart) chart.destroy();
  chart = new Chart($("chart"), {
    type: "line",
    data: {
      labels: rows.map(r => r.date),
      datasets: [
        {label: "Close", data: p, borderColor: css("--price"), borderWidth: 1.6, pointRadius: 0, tension: 0},
        {label: "SMA (" + ws + ")", data: sma, borderColor: css("--sma"), borderWidth: 1.8, pointRadius: 0, tension: 0, spanGaps: false},
        {label: "EMA (" + we + ")", data: ema, borderColor: css("--ema"), borderWidth: 1.8, pointRadius: 0, tension: 0}
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: {mode: "index", intersect: false},
      plugins: {
        legend: {labels: {color: text, usePointStyle: true, boxWidth: 8}},
        tooltip: {callbacks: {label: c => c.dataset.label + ": " + (c.parsed.y == null ? "-" : c.parsed.y.toFixed(2))}}
      },
      scales: {
        x: {ticks: {color: muted, maxTicksLimit: 8, maxRotation: 0}, grid: {display: false}},
        y: {ticks: {color: muted}, grid: {color: css("--grid")}, grace: "5%"}
      }
    }
  });

  let t = "<thead><tr><th>Date</th><th>Close</th><th>SMA</th><th>EMA</th></tr></thead><tbody>";
  for (let i = Math.max(0, n-10); i < n; i++)
    t += "<tr><td>" + esc(rows[i].date) + "</td><td>" + f2(p[i]) + "</td><td>" + (sma[i] == null ? "-" : f2(sma[i])) + "</td><td>" + f2(ema[i]) + "</td></tr>";
  $("tbl").innerHTML = t + "</tbody>";
  $("out").hidden = false;
}

/* ---------- inputs ---------- */
function loadText(text){
  try { data = parseCSV(text); render(); }
  catch (e){ data = null; $("out").hidden = true; setMsg(e.message, true); }
}
function loadFile(f){
  if (!f) return;
  f.text().then(loadText).catch(() => setMsg("The file could not be read.", true));
}
$("file").addEventListener("change", e => { loadFile(e.target.files[0]); e.target.value = ""; });
$("wSma").addEventListener("input", render);
$("wEma").addEventListener("input", render);
const drop = $("drop");
["dragenter","dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave","drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", e => loadFile(e.dataTransfer.files[0]));

$("sampleBtn").addEventListener("click", () => {
  let seed = 7;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rows = []; let price = 1300; const d = new Date(Date.UTC(2025, 11, 8));
  while (rows.length < 250){
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6){
      price *= 1 + (rnd() - 0.5) * 0.035 + 0.0002;
      rows.push({date: String(d.getUTCDate()).padStart(2,"0") + "-" + MON[d.getUTCMonth()] + "-" + d.getUTCFullYear(), key: 0, close: Math.round(price*100)/100});
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  data = {rows, closeName: "close", reversed: false, sample: true};
  render();
});

/* redraw the chart when the light or dark theme changes */
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
