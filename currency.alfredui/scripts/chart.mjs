function formatPer100(val) {
  const v = val * 100;
  if (!Number.isFinite(v) || v <= 0) return '—';
  if (v >= 10) return v.toFixed(2);
  if (v >= 0.01) return v.toFixed(4);
  return v.toFixed(6);
}

/**
 * Build a self-contained, zero-network interactive Retina SVG chart HTML string
 * for Alfred UI's native `webkitview` (`text` property).
 * Supports smooth hover scrubbing + click-to-pin to inspect any day's 100-unit exchange rate.
 */
export function renderTrendChartHtml(history) {
  if (history?.loading) {
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #FFFFFF;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
    user-select: none;
    -webkit-user-select: none;
  }
  .loading-wrap {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .skeleton-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    animation: pulse 1.6s ease-in-out infinite;
  }
  .pill {
    position: relative;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #E2E8F0;
    color: #64748B;
    font-size: 11px;
    font-weight: 500;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
  }
  .spinner {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 1.8px solid #E2E8F0;
    border-top-color: #059669;
    animation: spin 0.75s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @keyframes pulse {
    0%, 100% { opacity: 0.45; }
    50% { opacity: 0.9; }
  }
</style>
</head>
<body>
<div class="loading-wrap">
  <svg class="skeleton-svg" viewBox="0 0 400 136" preserveAspectRatio="none">
    <line x1="8" y1="28" x2="388" y2="28" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="3 5"/>
    <line x1="8" y1="114" x2="388" y2="114" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="3 5"/>
    <path d="M 8 82 C 58 68, 92 92, 146 72 C 198 54, 242 84, 294 64 C 334 48, 362 66, 388 56" fill="none" stroke="#E2E8F0" stroke-width="2" stroke-linecap="round"/>
  </svg>
  <div class="pill"><span class="spinner"></span><span>加载走势中...</span></div>
</div>
</body>
</html>`;
  }

  const supported = Boolean(history?.supported && Array.isArray(history.points) && history.points.length >= 2);
  const payload = supported
    ? {
        supported: true,
        from: history.from,
        to: history.to,
        deltaPct: history.deltaPct ?? 0,
        avg: history.avg,
        min: history.min,
        max: history.max,
        points: history.points.map((p) => ({
          d: p.date,
          s: p.date.slice(5),
          v: p.value,
          v100: formatPer100(p.value),
        })),
      }
    : {
        supported: false,
        reason: history?.reason || '该币种暂无 30 天历史曲线',
      };

  const jsonData = JSON.stringify(payload).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #FFFFFF;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
    user-select: none;
    -webkit-user-select: none;
  }
  #wrap {
    position: relative;
    width: 100%;
    height: 100%;
    cursor: crosshair;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  #tip {
    position: absolute;
    top: 2px;
    left: 0;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.12s ease;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.96);
    border: 1px solid #E2E8F0;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 11px;
    line-height: 1.35;
    white-space: nowrap;
    color: #0F172A;
    z-index: 10;
  }
  #tip.show { opacity: 1; }
  #tip.pinned {
    background: #0F172A;
    border-color: #0F172A;
    color: #F8FAFC;
    box-shadow: 0 3px 10px rgba(15, 23, 42, 0.18);
  }
  #tip .dt { color: #64748B; font-weight: 500; }
  #tip.pinned .dt { color: #94A3B8; }
  #tip .val { font-weight: 700; }
  #tip .chg { font-weight: 600; font-size: 10px; }
  #tip .chg.up { color: #059669; }
  #tip .chg.down { color: #E11D48; }
  #tip.pinned .chg.up { color: #34D399; }
  #tip.pinned .chg.down { color: #FB7185; }
  #tip .pin-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #34D399;
    display: none;
  }
  #tip.pinned .pin-dot { display: inline-block; }
  .empty {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #94A3B8;
    font-size: 11px;
  }
</style>
</head>
<body>
<div id="wrap">
  <div id="tip"><span class="pin-dot"></span><span class="dt"></span><span class="val"></span><span class="chg"></span></div>
  <svg id="svg"></svg>
</div>
<script>
const DATA = ${jsonData};
const wrap = document.getElementById('wrap');
const svg = document.getElementById('svg');
const tip = document.getElementById('tip');

if (!DATA.supported) {
  wrap.style.cursor = 'default';
  wrap.innerHTML = '<div class="empty">' + DATA.reason + '</div>';
} else {
  const pts = DATA.points;
  const n = pts.length;
  const delta = DATA.deltaPct || 0;
  const isFlat = Math.abs(delta) < 0.01;
  const stroke = isFlat ? '#0284C7' : (delta > 0 ? '#059669' : '#E11D48');
  const fill = isFlat ? '#0EA5E9' : (delta > 0 ? '#10B981' : '#F43F5E');

  let pinnedIdx = -1;
  let activeIdx = -1;
  let coords = [];
  let W = 400, H = 136;
  const padL = 8, padR = 12, padT = 28, padB = 22;

  function buildSmoothPath(cs) {
    if (cs.length < 2) return '';
    const m = cs.length;
    const dx = [], dy = [], slope = [];
    for (let i = 0; i < m - 1; i++) {
      dx[i] = cs[i + 1].x - cs[i].x || 1;
      dy[i] = cs[i + 1].y - cs[i].y;
      slope[i] = dy[i] / dx[i];
    }
    const tang = new Array(m);
    tang[0] = slope[0];
    tang[m - 1] = slope[m - 2];
    for (let i = 1; i < m - 1; i++) {
      if (slope[i - 1] * slope[i] <= 0) tang[i] = 0;
      else {
        const c = dx[i - 1] + dx[i];
        tang[i] = (3 * c) / ((c + dx[i]) / slope[i - 1] + (c + dx[i - 1]) / slope[i]);
      }
    }
    let d = 'M ' + cs[0].x.toFixed(2) + ' ' + cs[0].y.toFixed(2);
    for (let i = 0; i < m - 1; i++) {
      const h = dx[i] / 3;
      const cp1x = cs[i].x + h;
      const cp1y = cs[i].y + tang[i] * h;
      const cp2x = cs[i + 1].x - h;
      const cp2y = cs[i + 1].y - tang[i + 1] * h;
      d += ' C ' + cp1x.toFixed(2) + ' ' + cp1y.toFixed(2) + ', '
         + cp2x.toFixed(2) + ' ' + cp2y.toFixed(2) + ', '
         + cs[i + 1].x.toFixed(2) + ' ' + cs[i + 1].y.toFixed(2);
    }
    return d;
  }

  function render() {
    W = wrap.clientWidth || 400;
    H = wrap.clientHeight || 136;
    const plotW = Math.max(40, W - padL - padR);
    const plotH = Math.max(30, H - padT - padB);
    const span = DATA.max - DATA.min;
    const mapY = (v) => span < 1e-9 ? padT + plotH * 0.5 : padT + plotH * (1 - (v - DATA.min) / span);

    coords = pts.map((p, i) => ({
      x: padL + (plotW * i) / (n - 1),
      y: mapY(p.v),
      p,
    }));

    const lineD = buildSmoothPath(coords);
    const baseY = padT + plotH + 4;
    const areaD = lineD + ' L ' + coords[n - 1].x.toFixed(2) + ' ' + baseY.toFixed(2)
                + ' L ' + coords[0].x.toFixed(2) + ' ' + baseY.toFixed(2) + ' Z';
    const avgY = mapY(DATA.avg);
    const last = coords[n - 1];

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = ''
      + '<defs>'
      +   '<linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">'
      +     '<stop offset="0%" stop-color="' + fill + '" stop-opacity="0.20"/>'
      +     '<stop offset="100%" stop-color="' + fill + '" stop-opacity="0.00"/>'
      +   '</linearGradient>'
      + '</defs>'
      + '<line x1="' + padL + '" y1="' + padT + '" x2="' + (W - padR) + '" y2="' + padT + '" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="3 5"/>'
      + '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="3 5"/>'
      + '<line x1="' + padL + '" y1="' + avgY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + avgY.toFixed(1) + '" stroke="' + stroke + '" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="3 4"/>'
      + '<path d="' + areaD + '" fill="url(#areaGrad)"/>'
      + '<path d="' + lineD + '" fill="none" stroke="' + stroke + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<g id="lastDot">'
      +   '<circle cx="' + last.x.toFixed(1) + '" cy="' + last.y.toFixed(1) + '" r="7" fill="' + fill + '" fill-opacity="0.16"/>'
      +   '<circle cx="' + last.x.toFixed(1) + '" cy="' + last.y.toFixed(1) + '" r="4.5" fill="#FFFFFF"/>'
      +   '<circle cx="' + last.x.toFixed(1) + '" cy="' + last.y.toFixed(1) + '" r="3" fill="' + stroke + '"/>'
      + '</g>'
      + '<g id="hoverGroup" style="display:none">'
      +   '<line id="vline" x1="0" y1="' + (padT - 2) + '" x2="0" y2="' + (padT + plotH + 2) + '" stroke="#94A3B8" stroke-width="1" stroke-dasharray="2 3"/>'
      +   '<circle id="hHalo" cx="0" cy="0" r="8" fill="' + fill + '" fill-opacity="0.22"/>'
      +   '<circle id="hRing" cx="0" cy="0" r="5" fill="#FFFFFF"/>'
      +   '<circle id="hCore" cx="0" cy="0" r="3.3" fill="' + stroke + '"/>'
      + '</g>'
      + '<text x="' + padL + '" y="' + (H - 5) + '" fill="#94A3B8" font-size="10" font-family="ui-monospace, SF Mono, Menlo, monospace">' + pts[0].s + '</text>'
      + '<text x="' + (W - padR) + '" y="' + (H - 5) + '" fill="#94A3B8" font-size="10" text-anchor="end" font-family="ui-monospace, SF Mono, Menlo, monospace">' + pts[n - 1].s + '</text>';

    if (pinnedIdx >= 0) showPoint(pinnedIdx, true);
  }

  function showPoint(idx, isPinned) {
    if (idx < 0 || idx >= coords.length) {
      hidePoint();
      return;
    }
    activeIdx = idx;
    const c = coords[idx];
    const hg = document.getElementById('hoverGroup');
    const ld = document.getElementById('lastDot');
    const vline = document.getElementById('vline');
    const hHalo = document.getElementById('hHalo');
    const hRing = document.getElementById('hRing');
    const hCore = document.getElementById('hCore');
    if (!hg) return;

    hg.style.display = 'block';
    if (ld) ld.style.opacity = idx === n - 1 ? '0' : '0.45';
    vline.setAttribute('x1', c.x.toFixed(1));
    vline.setAttribute('x2', c.x.toFixed(1));
    hHalo.setAttribute('cx', c.x.toFixed(1));
    hHalo.setAttribute('cy', c.y.toFixed(1));
    hRing.setAttribute('cx', c.x.toFixed(1));
    hRing.setAttribute('cy', c.y.toFixed(1));
    hCore.setAttribute('cx', c.x.toFixed(1));
    hCore.setAttribute('cy', c.y.toFixed(1));

    const prevV = idx > 0 ? pts[idx - 1].v : pts[0].v;
    const dayPct = prevV > 0 ? ((c.p.v - prevV) / prevV) * 100 : 0;

    tip.querySelector('.dt').textContent = c.p.s;
    tip.querySelector('.val').textContent = '100 ' + DATA.from + ' = ' + c.p.v100 + ' ' + DATA.to;
    const chgEl = tip.querySelector('.chg');
    if (idx === 0 || Math.abs(dayPct) < 0.005) {
      chgEl.textContent = '';
      chgEl.className = 'chg';
    } else {
      chgEl.textContent = (dayPct > 0 ? '+' : '') + dayPct.toFixed(2) + '%';
      chgEl.className = 'chg ' + (dayPct > 0 ? 'up' : 'down');
    }

    tip.classList.toggle('pinned', Boolean(isPinned));
    tip.classList.add('show');

    const tw = tip.offsetWidth || 160;
    const clampedX = Math.max(4, Math.min(W - tw - 4, c.x - tw / 2));
    tip.style.left = clampedX.toFixed(1) + 'px';
  }

  let hoverCheckTimer = null;

  function stopHoverWatch() {
    if (hoverCheckTimer !== null) {
      clearInterval(hoverCheckTimer);
      hoverCheckTimer = null;
    }
  }

  function startHoverWatch() {
    if (hoverCheckTimer !== null) return;
    hoverCheckTimer = setInterval(() => {
      if (pinnedIdx >= 0) {
        stopHoverWatch();
        return;
      }
      if (!wrap.matches(':hover') && !document.documentElement.matches(':hover')) {
        hidePoint();
      }
    }, 120);
  }

  function onLeave() {
    stopHoverWatch();
    if (pinnedIdx >= 0) showPoint(pinnedIdx, true);
    else hidePoint();
  }

  function hidePoint() {
    stopHoverWatch();
    activeIdx = -1;
    const hg = document.getElementById('hoverGroup');
    const ld = document.getElementById('lastDot');
    if (hg) hg.style.display = 'none';
    if (ld) ld.style.opacity = '1';
    tip.classList.remove('show', 'pinned');
  }

  function nearestIdx(clientX) {
    const rect = wrap.getBoundingClientRect();
    const x = clientX - rect.left;
    let best = 0, bestD = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const d = Math.abs(coords[i].x - x);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function handleMove(clientX, clientY) {
    const rect = wrap.getBoundingClientRect();
    if (
      clientX <= rect.left + 1 ||
      clientX >= rect.right - 1 ||
      clientY <= rect.top + 1 ||
      clientY >= rect.bottom - 1
    ) {
      onLeave();
      return;
    }
    const idx = nearestIdx(clientX);
    showPoint(idx, pinnedIdx === idx);
    if (pinnedIdx < 0) startHoverWatch();
  }

  wrap.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
  wrap.addEventListener('mousemove', (e) => handleMove(e.clientX, e.clientY));
  wrap.addEventListener('pointerleave', onLeave);
  wrap.addEventListener('mouseleave', onLeave);
  document.addEventListener('mouseleave', onLeave);
  document.documentElement.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget) onLeave();
  });
  window.addEventListener('blur', onLeave);

  wrap.addEventListener('click', (e) => {
    const idx = nearestIdx(e.clientX);
    if (pinnedIdx === idx) {
      pinnedIdx = -1;
      showPoint(idx, false);
      startHoverWatch();
    } else {
      pinnedIdx = idx;
      stopHoverWatch();
      showPoint(idx, true);
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(render).observe(wrap);
  }
  window.addEventListener('resize', render);
  render();
}
</script>
</body>
</html>`;

  return html;
}
