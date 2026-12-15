// 제품 데이터베이스 (목록)
import { DB, L, CATEGORIES, isUnknown } from '../data.js';
import { esc, val, grade, favBtn, store, icon, plain } from '../ui.js';
import { explorer } from './explorer.js';
import * as X from '../export.js';

const AUTH_ORDER = ['FDA', 'MFDS', 'CE', 'WHO', 'Global Fund', 'NMPA', '신의료기술평가'];
const GRADE_ORDER = ['A', 'B', 'C', 'D', 'E'];
const gradeRank = g => ({ A: 5, B: 4, C: 3, D: 2, E: 1 }[g] ?? null);

export const productCols = [
  { key: 'id', label: 'ID' }, { key: 'name', label: '제품명' }, { key: 'vendor', label: '제조사' }, { key: 'vendor_en', label: '제조사(영문)' }, { key: 'country', label: '국가' },
  { key: 'categories', label: '범주' }, { key: 'findings', label: '검출 소견' }, { label: '사용 목적', get: p => plain(p.intended_use?.text) },
  { label: '인허가 기관', get: p => p.authorities }, { label: 'FDA 510(k)', get: p => (DB.regByProduct[p.id] || []).filter(r => r.authority === 'FDA').map(r => r.id) },
  { label: 'WHO 2025', get: p => p.who_2025 || '' }, { label: '근거 수준(자체)', get: p => p.evidence.level }, { label: '근거 수준 사유', get: p => p.evidence.basis },
  { label: '연결 연구 수', get: p => p.evidence.n_total }, { label: '독립 연구 수', get: p => p.evidence.n_independent },
  { label: '입력', get: p => plain(p.technical?.input) }, { label: '출력', get: p => plain(p.technical?.output) }, { label: '연동', get: p => plain(p.technical?.integration) },
  { label: '정보 완성도(%)', get: p => p.completeness }, { label: '검증 상태', get: p => p.meta.status }, { label: '최종 확인일', get: p => p.meta.last_checked }, { key: 'website', label: '웹사이트' },
];

export function render(el, ctx) {
  const items = DB.products;
  const facets = [
    { key: 'cat', label: '범주', get: p => p.categories, order: CATEGORIES, open: true },
    { key: 'auth', label: '인허가·평가 기관', get: p => (p.authorities.length ? p.authorities : ['기록 없음']), order: AUTH_ORDER, open: true },
    { key: 'who', label: 'WHO 2025 결핵 CAD', get: p => [p.who_2025 || '평가 대상 아님'] },
    { key: 'grade', label: '근거 수준 (자체)', get: p => [p.evidence.level], order: GRADE_ORDER, labels: Object.fromEntries(GRADE_ORDER.map(g => [g, `${g} · ${L.grade[g]}`])) },
    { key: 'country', label: '제조사 국가', get: p => [p.country] },
    { key: 'status', label: '검증 상태', get: p => [p.meta.status] },
    { key: 'finding', label: '검출 소견', get: p => p.findings || [] },
  ];
  const sorts = [
    { k: 'name', label: '이름순', get: p => p.name.toLowerCase(), dir: 1 },
    { k: 'grade', label: '근거 수준 높은 순', get: p => gradeRank(p.evidence.level), dir: -1 },
    { k: 'studies', label: '연결 연구 많은 순', get: p => p.evidence.n_total, dir: -1 },
    { k: 'indep', label: '독립 연구 많은 순', get: p => p.evidence.n_independent, dir: -1 },
    { k: 'complete', label: '정보 완성도 순', get: p => p.completeness, dir: -1 },
    { k: 'vendor', label: '제조사순', get: p => p.vendor, dir: 1 },
  ];
  const groups = [
    { k: 'cat', label: '범주', get: p => p.categories, order: CATEGORIES, multi: true },
    { k: 'country', label: '제조사 국가', get: p => p.country },
    { k: 'grade', label: '근거 수준', get: p => p.evidence.level, order: GRADE_ORDER, labels: Object.fromEntries(GRADE_ORDER.map(g => [g, `${g} · ${L.grade[g]}`])) },
    { k: 'domestic', label: '국내/해외', get: p => (p.country === '대한민국' ? '국내 제품' : '해외 제품'), order: ['국내 제품', '해외 제품'] },
  ];
  const sel = p => `<label class="cmp-check" title="비교에 추가 (최대 5개)"><input type="checkbox" data-cmp="${p.id}" ${store.get('cmp:products', []).includes(p.id) ? 'checked' : ''}><span class="sr-only">비교</span></label>`;
  const regBadges = p => p.authorities.map(a => `<span class="chip outline">${esc(a)}</span>`).join('');
  const who = p => (p.who_2025 ? `<span class="chip ${p.who_2025 === '기준 충족' ? 'pos' : 'warn'}" title="WHO 2025 결핵 CAD 정책 평가">WHO ${esc(p.who_2025)}</span>` : '');

  const x = explorer(el, ctx, {
    key: 'products', title: '제품', items, byId: DB.P, nameOf: p => p.name, compareKey: 'cmp:products', compareHref: '#/compare',
    placeholder: '제품명, 제조사, 소견, 허가번호 검색', text: p => p._text, facets, sorts, groups, tiebreak: p => p.name,
    head: `<div class="page-head"><div><div class="eyebrow">Database</div><h1>제품 데이터베이스</h1><p>흉부 X선 판독 보조 AI ${items.length}개 제품. 근거 수준은 이 플랫폼의 자체 기준(A–E)이며 공식 등급이 아님. 비교하려면 2–5개를 선택하세요.</p></div></div>`,
    selectBox: sel,
    card: p => `<article class="card hover stack" style="gap:10px">
        <div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap">
          <div style="min-width:0"><div class="card-title"><a href="#/products/${p.id}">${esc(p.name)}</a></div><div class="meta">${esc(p.vendor)} · ${esc(p.country)}</div></div>
          <div class="row" style="flex:none">${grade(p.evidence.level, `자체 근거 수준 ${p.evidence.level}: ${p.evidence.basis}`)}${favBtn('product', p.id)}</div>
        </div>
        <p class="small clamp2" style="color:var(--text-2);margin:0">${esc(p.summary)}</p>
        <div class="chips">${p.categories.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div>
        <div class="chips">${regBadges(p)}${who(p)}</div>
        <div class="card-foot xs muted"><span>연구 ${p.evidence.n_total} · 독립 ${p.evidence.n_independent}</span><span style="margin-left:auto">${sel(p)} 비교</span></div>
      </article>`,
    compact: p => `<div class="compact-item">${sel(p)}<div class="t1"><a class="cell-title" href="#/products/${p.id}">${esc(p.name)}</a> <span class="muted">· ${esc(p.vendor)} · ${esc(p.categories.join(', '))}</span></div><div class="row">${p.authorities.slice(0, 3).map(a => `<span class="chip outline">${esc(a)}</span>`).join('')}${grade(p.evidence.level)}${favBtn('product', p.id)}</div></div>`,
    table: {
      cols: [
        { k: 'name', label: '제품', sort: 'name', get: p => `<div class="cell-title"><a href="#/products/${p.id}">${esc(p.name)}</a></div><div class="xs muted">${esc(p.vendor)}</div>` },
        { k: 'country', label: '국가', get: p => esc(p.country) },
        { k: 'cat', label: '범주', get: p => esc(p.categories.join(', ')) },
        { k: 'auth', label: '인허가·평가', get: p => regBadges(p) || '<em class="unk">기록 없음</em>' },
        { k: 'who', label: 'WHO 2025', get: p => who(p) || '<span class="muted xs">해당 없음</span>' },
        { k: 'grade', label: '근거', sort: 'grade', get: p => grade(p.evidence.level, p.evidence.basis) },
        { k: 'studies', label: '연구', num: true, sort: 'studies', get: p => p.evidence.n_total },
        { k: 'indep', label: '독립', num: true, sort: 'indep', get: p => p.evidence.n_independent },
        { k: 'input', label: '입력', default: false, get: p => val(p.technical?.input) },
        { k: 'integration', label: '연동', default: false, get: p => val(p.technical?.integration) },
        { k: 'complete', label: '완성도', num: true, sort: 'complete', get: p => `${p.completeness}%` },
        { k: 'status', label: '검증', get: p => `<span class="chip ${p.meta.status === '부분검증' ? 'info' : ''}">${esc(p.meta.status)}</span>` },
        { k: 'checked', label: '최종 확인', default: false, get: p => esc(p.meta.last_checked) },
        { k: 'fav', label: '★', get: p => favBtn('product', p.id) },
      ],
    },
    exportMenu: `<hr style="margin:6px 0"><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-exp="csv">CSV (현재 결과)</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-exp="xls">Excel (현재 결과)</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-exp="json">JSON (현재 결과)</button>`,
    onClick: e => {
      const b = e.target.closest('[data-exp]');
      if (!b) return;
      const its = x.items();
      if (b.dataset.exp === 'csv') X.csv('cxr-ai-products', its, productCols);
      if (b.dataset.exp === 'xls') X.excel('cxr-ai-products', [{ name: '제품', items: its, cols: productCols }]);
      if (b.dataset.exp === 'json') X.json('cxr-ai-products', its.map(({ _text, ...r }) => r));
    },
  });
}
