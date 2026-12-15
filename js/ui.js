// 공통 UI 헬퍼: 이스케이프, 아이콘, 값 표시 규칙, 저장소(Local Storage), 패싯 필터, 패널, 토스트
import { DB, L, UNKNOWN, isUnknown } from './data.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const fmtN = n => (n == null ? '' : Number(n).toLocaleString('ko-KR'));

const I = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  compare: 'M9 3v18M15 3v18M4 7h5M15 7h5M4 12h5M15 12h5M4 17h5M15 17h5',
  research: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm4.5 10.5L20 20',
  shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z',
  check: 'M4 12.5 9 17.5 20 6.5',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  file: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM20 20l-4.6-4.6',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  x: 'M6 6l12 12M18 6 6 18',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  down: 'M6 9l6 6 6-6',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  dl: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  filter: 'M4 5h16l-6 8v6l-4-2v-4z',
  print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5',
};
export const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n] || ''}"/></svg>`;

/** 값 표시 규칙: 미확인/미공개/해당없음/확인필요를 구분해서 보여줌. 빈 값은 '공개 자료 미확인' */
export function val(v, { empty = '공개 자료 미확인' } = {}) {
  if (Array.isArray(v)) return v.length ? v.map(esc).join(', ') : `<em class="unk">${empty}</em>`;
  if (v == null || v === '') return `<em class="unk">${empty}</em>`;
  if (typeof v === 'string' && UNKNOWN[v]) return `<em class="unk${v === '@해당없음' ? ' na' : ''}" title="${esc(UNKNOWN[v])}">${UNKNOWN[v]}</em>`;
  return esc(v);
}
export const unknownText = v => (v == null || v === '' ? '공개 자료 미확인' : UNKNOWN[v] || v);
export const plain = v => (isUnknown(v) ? unknownText(v) : Array.isArray(v) ? v.join(', ') : String(v));

export const grade = (g, title) => `<span class="grade ${g === '미평가' ? 'N' : g}" title="${esc(title || `자체 근거 수준: ${L.grade[g] || g}`)}">${g === '미평가' ? '–' : g}</span>`;

export function journalIF(s, { short = false } = {}) {
  const j = DB.J[s.journal];
  const name = j ? (short ? j.abbr || j.name : j.name) : s.venue_raw || L.pub_type[s.pub_type];
  if (!j) return `<span>${esc(name || '')}</span>`;
  const iff = j.jif_2024 != null
    ? `<span class="if" title="Journal Impact Factor ${j.jif_2024} (JIF 2024, JCR 2025년판)${j.jif_2025 ? ` · JIF 2025 ${j.jif_2025}` : ''}${j.quartile ? ` · ${j.quartile}` : ''}">IF <b>${j.jif_2024}</b>${j.quartile ? ` · ${j.quartile}` : ''}</span>`
    : `<span class="if" title="Impact Factor 공식 출처 미확인">IF 확인 필요</span>`;
  return `<span>${esc(name)}</span> ${iff}`;
}

export const productLink = id => {
  const p = DB.P[id];
  return p ? `<a href="#/products/${id}">${esc(p.name)}</a>` : esc(id);
};
export const linkageChip = l => `<span class="chip ${l === 'confirmed' ? 'pos' : l === 'likely' ? 'info' : 'warn'}" title="연구-제품 연결 근거">${L.linkage[l]}</span>`;
export const extLink = (url, label) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label || url)} ${icon('ext', 'ico-ext')}</a>` : '');

export function statusChip(s) {
  if (s.kind === 'imported') return `<span class="chip warn" title="mailink-ai-spec에서 이관, 설계·수치 미검증">이관·미검증</span>`;
  if (s.kind === 'regulatory') return `<span class="chip info">규제 원문</span>`;
  return s.flags?.fulltext_checked ? `<span class="chip pos">원문 확인</span>` : `<span class="chip pos" title="PubMed 초록으로 서지·결과 확인, 원문 전체는 미확인">초록 확인</span>`;
}

export function hl(text, q) {
  const t = esc(text);
  if (!q) return t;
  const terms = q.trim().split(/\s+/).filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return t;
  return t.replace(new RegExp(`(${terms.join('|')})`, 'gi'), '<mark>$1</mark>');
}

// ---------- storage ----------
const KEY = 'cxrintel:v1:';
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* 저장 공간 없음 */ } },
};
export function toggleIn(k, id, max) {
  const a = store.get(k, []);
  const i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1);
  else { if (max && a.length >= max) { toast(`최대 ${max}개까지 선택할 수 있음`); return a; } a.push(id); }
  store.set(k, a);
  document.dispatchEvent(new CustomEvent('store', { detail: k }));
  return a;
}
export function pushRecent(type, id) {
  const a = store.get('recent', []).filter(x => !(x.type === type && x.id === id));
  a.unshift({ type, id, at: Date.now() });
  store.set('recent', a.slice(0, 20));
}
export const favBtn = (type, id) => {
  const on = store.get('fav:' + type, []).includes(id);
  return `<button class="fav" data-fav="${type}:${id}" aria-pressed="${on}" title="${on ? '즐겨찾기 해제' : '즐겨찾기'}" aria-label="즐겨찾기">${icon('star')}</button>`;
};

export function toast(msg) {
  $$('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------- slide-over panel ----------
let lastFocus = null;
export function openPanel(html, { title = '', left = false, onClose } = {}) {
  closePanel();
  lastFocus = document.activeElement;
  const ov = document.createElement('div'); ov.className = 'overlay';
  const p = document.createElement('aside');
  p.className = 'panel' + (left ? ' left' : ''); p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', title);
  p.innerHTML = `<div class="panel-head"><strong style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(title)}</strong><button class="btn ghost icon" data-close aria-label="닫기">${icon('x')}</button></div><div class="panel-body">${html}</div>`;
  document.body.append(ov, p);
  requestAnimationFrame(() => { ov.classList.add('on'); p.classList.add('on'); });
  const close = () => { closePanel(); onClose?.(); };
  ov.onclick = close; p.querySelector('[data-close]').onclick = close;
  p._close = close;
  p.querySelector('[data-close]').focus();
  return p;
}
export function closePanel() {
  $$('.overlay, .panel').forEach(e => e.remove());
  if (lastFocus?.focus) lastFocus.focus();
  lastFocus = null;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const p = $('.panel'); if (p) p._close(); } });

// ---------- faceted filter engine ----------
/**
 * facets: [{ key, label, get: item => string[], labels?: {}, order?: string[], open?: bool }]
 * sel: { [key]: Set }
 * 같은 그룹 안은 OR, 그룹 사이는 AND. 개수는 '다른 그룹 조건만 적용했을 때'의 개수
 */
export function applyFacets(items, facets, sel, except) {
  return items.filter(it => facets.every(f => {
    if (f.key === except) return true;
    const s = sel[f.key];
    if (!s || !s.size) return true;
    const v = f.get(it);
    return v.some(x => s.has(x));
  }));
}
export function facetCounts(items, facets, sel) {
  const out = {};
  for (const f of facets) {
    const base = applyFacets(items, facets, sel, f.key);
    const c = {};
    for (const it of base) for (const v of new Set(f.get(it))) c[v] = (c[v] || 0) + 1;
    // 전체 항목 기준 가능한 값
    const all = new Set();
    for (const it of items) for (const v of f.get(it)) all.add(v);
    let keys = f.order ? f.order.filter(k => all.has(k)).concat([...all].filter(k => !f.order.includes(k))) : [...all].sort((a, b) => (c[b] || 0) - (c[a] || 0) || String(a).localeCompare(String(b), 'ko'));
    out[f.key] = keys.map(k => ({ k, n: c[k] || 0 }));
  }
  return out;
}
export function facetPanel(facets, counts, sel) {
  return facets.map(f => {
    const on = sel[f.key]?.size || 0;
    const opts = counts[f.key];
    if (!opts?.length) return '';
    return `<details ${f.open || on ? 'open' : ''} data-facet="${f.key}"><summary>${esc(f.label)}${on ? `<span class="on">${on}개 선택</span>` : ''}</summary><div class="opts">${opts.map(o => `
      <label class="check ${o.n ? '' : 'zero'}"><input type="checkbox" data-fk="${f.key}" value="${esc(o.k)}" ${sel[f.key]?.has(o.k) ? 'checked' : ''}><span>${esc(f.labels?.[o.k] ?? o.k)}</span><span class="n">${o.n}</span></label>`).join('')}</div></details>`;
  }).join('');
}
export function activeChips(facets, sel) {
  const chips = [];
  for (const f of facets) for (const v of sel[f.key] || []) chips.push(`<span class="chip accent">${esc(f.label)}: ${esc(f.labels?.[v] ?? v)}<button data-rm="${f.key}" data-v="${esc(v)}" aria-label="필터 해제">×</button></span>`);
  return chips.join('');
}
export function selFromQuery(facets, q) {
  const s = {};
  for (const f of facets) s[f.key] = new Set(q.get(f.key) ? q.get(f.key).split('|') : []);
  return s;
}
export function selToQuery(facets, sel, q) {
  for (const f of facets) { const v = [...(sel[f.key] || [])]; v.length ? q.set(f.key, v.join('|')) : q.delete(f.key); }
}

export function menu(label, inner, { cls = 'btn', ico = '' } = {}) {
  return `<div class="menu"><button class="${cls}" data-menu aria-haspopup="true" aria-expanded="false">${ico ? icon(ico) : ''}${label}${icon('down')}</button><div role="menu">${inner}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-menu]');
  if (!b && e.target.closest('.menu > div') && !e.target.closest('[data-close-menu]')) return;
  $$('.menu.open').forEach(m => { if (!b || m !== b.parentElement) { m.classList.remove('open'); m.querySelector('[data-menu]').setAttribute('aria-expanded', 'false'); } });
  if (b) { const m = b.parentElement; const o = m.classList.toggle('open'); b.setAttribute('aria-expanded', o); }
});
