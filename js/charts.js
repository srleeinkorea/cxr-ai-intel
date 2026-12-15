// 손으로 그린 SVG 차트 (외부 라이브러리 없음). 모든 막대는 링크(href)를 받을 수 있어 클릭하면 해당 필터로 이동
import { esc } from './ui.js';

/** 가로 막대: rows = [{label, value, href?, title?, cls?}] */
export function hbar(rows, { width = 560, barH = 20, gap = 8, labelW = 150, max, unit = '' } = {}) {
  if (!rows.length) return '<p class="muted small">표시할 자료 없음</p>';
  const m = max ?? Math.max(...rows.map(r => r.value), 1);
  const plotW = width - labelW - 44;
  const h = rows.length * (barH + gap);
  const body = rows.map((r, i) => {
    const y = i * (barH + gap);
    const w = Math.max(2, (r.value / m) * plotW);
    const bar = `<rect class="${r.cls || 'bar'}" x="${labelW}" y="${y}" width="${w}" height="${barH}" rx="4"><title>${esc(r.title || `${r.label}: ${r.value}${unit}`)}</title></rect>`;
    const inner = `<text class="lbl" x="${labelW - 8}" y="${y + barH / 2 + 4}" text-anchor="end">${esc(r.label)}</text>${bar}<text class="val" x="${labelW + w + 6}" y="${y + barH / 2 + 4}">${r.value}${unit}</text>`;
    return r.href ? `<a href="${esc(r.href)}" aria-label="${esc(r.label)} ${r.value}${unit}">${inner}</a>` : inner;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${width} ${h}" role="img" aria-label="막대 차트">${body}</svg>`;
}

/** 세로 누적 막대: cols = [{label, parts:[{value, cls, name}], href?}] */
export function vstack(cols, { width = 560, height = 180, legend = [] } = {}) {
  if (!cols.length) return '';
  const pad = { l: 28, r: 8, t: 10, b: 24 };
  const tot = cols.map(c => c.parts.reduce((a, p) => a + p.value, 0));
  const m = Math.max(...tot, 1);
  const pw = width - pad.l - pad.r, ph = height - pad.t - pad.b;
  const bw = Math.min(28, pw / cols.length - 6);
  const ticks = [0, Math.ceil(m / 2), m];
  let s = ticks.map(t => { const y = pad.t + ph - (t / m) * ph; return `<line class="grid" x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end">${t}</text>`; }).join('');
  cols.forEach((c, i) => {
    const x = pad.l + (i + .5) * (pw / cols.length) - bw / 2;
    let y = pad.t + ph;
    let g = '';
    for (const p of c.parts) {
      if (!p.value) continue;
      const hh = (p.value / m) * ph;
      y -= hh;
      g += `<rect class="${p.cls}" x="${x}" y="${y}" width="${bw}" height="${hh}" rx="2"><title>${esc(`${c.label} · ${p.name}: ${p.value}`)}</title></rect>`;
    }
    g += `<text x="${x + bw / 2}" y="${height - 8}" text-anchor="middle">${esc(c.label)}</text>`;
    s += c.href ? `<a href="${esc(c.href)}">${g}</a>` : g;
  });
  const lg = legend.length ? `<div class="legend">${legend.map(l => `<span><i style="background:var(${l.var})"></i>${esc(l.name)}</span>`).join('')}</div>` : '';
  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="연도별 누적 막대 차트">${s}</svg>${lg}`;
}

/** 점 범위(forest 유사) — rows = [{label, value, lo?, hi?, title}] 0~1 또는 0~100 */
export function dots(rows, { width = 560, labelW = 200, min = 0, max = 1, rowH = 22, fmt = v => v } = {}) {
  const pw = width - labelW - 50;
  const x = v => labelW + ((v - min) / (max - min)) * pw;
  const h = rows.length * rowH + 22;
  const ticks = [min, (min + max) / 2, max];
  let s = ticks.map(t => `<line class="grid" x1="${x(t)}" x2="${x(t)}" y1="0" y2="${h - 18}"/><text x="${x(t)}" y="${h - 4}" text-anchor="middle">${fmt(t)}</text>`).join('');
  rows.forEach((r, i) => {
    const y = i * rowH + rowH / 2;
    s += `<text class="lbl" x="${labelW - 8}" y="${y + 4}" text-anchor="end">${esc(r.label)}</text>`;
    if (r.lo != null && r.hi != null) s += `<line x1="${x(r.lo)}" x2="${x(r.hi)}" y1="${y}" y2="${y}" stroke="var(--chart-2)" stroke-width="2"/>`;
    s += `<circle cx="${x(r.value)}" cy="${y}" r="5" fill="${r.color || 'var(--chart-1)'}"><title>${esc(r.title || `${r.label}: ${r.value}`)}</title></circle><text class="val" x="${x(r.value) + 9}" y="${y + 4}">${fmt(r.value)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${width} ${h}" role="img" aria-label="점 차트">${s}</svg>`;
}
