/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */

/* Small single-series line charts for benchmark trends.
   Rendered at the container's real pixel width so text and markers never distort.
   Markup: <div class="chart" data-chart='[{"t":ms,"v":n}]' data-unit="reps"></div> */

const SVGNS = 'http://www.w3.org/2000/svg';

function niceMax(v) {
  if (v <= 5) return 5;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= v) return m * pow;
  return 10 * pow;
}

function shortDate(t) {
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const fmtNum = v => Math.round(v * 10) / 10;

/* data-unit: 'reps', 's', or any suffix like 'kg', '%', 'bpm'.
   data-zero="0" zooms the y-axis to the data range (for body metrics, where 0 is meaningless). */
function drawChart(el) {
  const pts = JSON.parse(el.dataset.chart);
  const raw = el.dataset.unit || '';
  const unit = raw === 'reps' ? '' : raw;
  const tipUnit = raw === 'reps' ? ' reps' : raw === 's' || raw === '%' ? raw : ' ' + raw;
  const W = Math.max(220, el.clientWidth), H = 150;
  const pad = { l: 46, r: 48, t: 14, b: 24 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;

  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const span = t1 - t0;
  const x = (p, i) => pad.l + (pts.length === 1 ? iw / 2 : span > 0 ? ((p.t - t0) / span) * iw : (i / (pts.length - 1)) * iw);
  const vals = pts.map(p => p.v);
  let lo = 0, hi;
  if (el.dataset.zero === '0') {
    const pad2 = Math.max((Math.max(...vals) - Math.min(...vals)) * 0.25, 1);
    lo = Math.max(0, Math.floor(Math.min(...vals) - pad2));
    hi = Math.ceil(Math.max(...vals) + pad2);
  } else {
    hi = niceMax(Math.max(...vals, 1));
  }
  const y = v => pad.t + ih - ((v - lo) / (hi - lo)) * ih;

  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend chart">`;
  // recessive hairline grid at min, middle, max
  for (const g of [lo, (lo + hi) / 2, hi]) {
    svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(g)}" y2="${y(g)}"/>`;
    svg += `<text class="axis" x="${pad.l - 6}" y="${y(g) + 4}" text-anchor="end">${fmtNum(g)}${unit}</text>`;
  }
  if (pts.length === 1) {
    svg += `<text class="axis" x="${x(pts[0], 0)}" y="${H - 6}" text-anchor="middle">${shortDate(t0)}</text>`;
  } else {
    svg += `<text class="axis" x="${pad.l}" y="${H - 6}" text-anchor="start">${shortDate(t0)}</text>`;
    svg += `<text class="axis" x="${W - pad.r}" y="${H - 6}" text-anchor="end">${shortDate(t1)}</text>`;
  }

  if (pts.length > 1) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p, i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    svg += `<path class="series" d="${d}"/>`;
  }
  pts.forEach((p, i) => {
    svg += `<circle class="dot" cx="${x(p, i)}" cy="${y(p.v)}" r="4"/>`;
  });
  // direct label on the latest value only
  const last = pts[pts.length - 1], li = pts.length - 1;
  svg += `<text class="end-label" x="${x(last, li) + 8}" y="${y(last.v) + 4}">${last.v}${unit}</text>`;
  svg += `<line class="crosshair" y1="${pad.t}" y2="${pad.t + ih}" x1="0" x2="0" visibility="hidden"/>`;
  svg += `<rect class="hit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`;
  svg += `</svg><div class="tip" hidden></div>`;
  el.innerHTML = svg;

  const hit = el.querySelector('.hit'), cross = el.querySelector('.crosshair'), tip = el.querySelector('.tip');
  const xs = pts.map(x);
  const show = evt => {
    const r = el.getBoundingClientRect();
    const mx = evt.clientX - r.left;
    let best = 0;
    xs.forEach((px, i) => { if (Math.abs(px - mx) < Math.abs(xs[best] - mx)) best = i; });
    const p = pts[best];
    cross.setAttribute('x1', xs[best]); cross.setAttribute('x2', xs[best]);
    cross.setAttribute('visibility', 'visible');
    tip.hidden = false;
    tip.innerHTML = `<strong>${p.v}${tipUnit}</strong><span>${shortDate(p.t)}${p.w ? ' · Week ' + p.w : ''}</span>`;
    const tx = Math.min(Math.max(xs[best] - tip.offsetWidth / 2, 0), W - tip.offsetWidth);
    tip.style.left = tx + 'px';
    tip.style.top = Math.max(0, y(p.v) - tip.offsetHeight - 12) + 'px';
  };
  const hide = () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  hit.addEventListener('pointermove', show);
  hit.addEventListener('pointerdown', show);
  hit.addEventListener('pointerleave', hide);
}

function bindCharts(root = document) {
  root.querySelectorAll('[data-chart]').forEach(drawChart);
}

let _chartResize;
window.addEventListener('resize', () => {
  clearTimeout(_chartResize);
  _chartResize = setTimeout(() => bindCharts(), 150);
});
