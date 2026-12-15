// 연구 근거 탐색기 (Clinical Evidence Explorer)
import { DB, L, metricValue, sizeBucket, SIZE_LABEL } from '../data.js';
import { esc, grade, favBtn, icon, journalIF, statusChip, store, hl, openPanel, fmtN, toggleIn } from '../ui.js';
import { explorer } from './explorer.js';
import { studyDetail, bindStudyActions } from './study.js';
import * as X from '../export.js';

const SIZE_ORDER = ['lt500', '500-1k', '1k-5k', '5k-10k', 'ge10k', 'none'];
const GRADES = ['A', 'B', 'C', 'D', '미평가'];
const ifBucket = s => (s.jif == null ? (s.journal ? 'IF 미확인' : '학술지 아님·미매핑') : s.jif >= 10 ? 'IF 10 이상' : s.jif >= 5 ? 'IF 5–10' : 'IF 5 미만');
const flagOpts = { fulltext: '원문 전체 확인', ci: '신뢰구간(CI) 보고', ref: '참조표준 명시', ver: '제품 버전 명시', ext: '외부 검증' };

export const studyCols = [
  { key: 'id', label: 'ID' }, { key: 'title', label: '제목' }, { key: 'authors', label: '저자' }, { key: 'year', label: '연도' },
  { label: '학술지·출처', get: s => s.journal_name || s.venue_raw || L.pub_type[s.pub_type] }, { label: 'IF (JIF 2024)', get: s => s.jif ?? '' },
  { label: '발표 유형', get: s => L.pub_type[s.pub_type] }, { label: '설계', get: s => (s.design || []).map(d => L.design[d]) },
  { label: '검증', get: s => (s.validation || []).map(v => L.validation[v]) }, { label: '독립성', get: s => L.independence[s.independence] },
  { label: '기관', get: s => L.centers[s.centers] }, { key: 'n_centers', label: '기관 수' }, { label: '국가', get: s => s.countries },
  { key: 'n_patients', label: '환자 수' }, { key: 'n_images', label: '영상 수' }, { label: '규모(원문 표기)', get: s => s.population_text || '' },
  { key: 'reference_standard', label: '참조표준' }, { label: '대상 질환', get: s => s.conditions || [] }, { key: 'use_case', label: '활용 목적' },
  { label: '제품', get: s => (s.products || []).map(pl => `${DB.P[pl.id]?.name || pl.id}${pl.version ? ` (${pl.version})` : ''} [${L.linkage[pl.linkage]}]`) },
  { label: '지표', get: s => (s.metrics || []).map(m => `${L.metric[m.name]}${m.value != null ? ' ' + m.value : ''}${m.condition ? ' · ' + m.condition : ''}${m.text ? ' · ' + m.text : ''}`) },
  { key: 'summary_brief', label: '요약' }, { key: 'analyst_note', label: '분석자 해석' }, { label: '근거 수준(자체)', get: s => s.grade }, { key: 'grade_reason', label: '근거 수준 사유' },
  { label: '검증 상태', get: s => L.verification[s.kind] }, { key: 'doi', label: 'DOI' }, { key: 'pmid', label: 'PMID' }, { key: 'url', label: 'URL' },
];

export function render(el, ctx) {
  const items = DB.studies;
  const pname = id => DB.P[id]?.name || id;
  const facets = [
    { key: 'kind', label: '검증 상태', get: s => [s.kind], labels: L.verification, order: ['curated', 'regulatory', 'imported'], open: true },
    { key: 'design', label: '연구 설계 (중복 가능)', get: s => (s.design?.length ? s.design : ['none']), labels: { ...L.design, none: '미기재' }, order: [...Object.keys(L.design), 'none'], open: true },
    { key: 'val', label: '검증 방식', get: s => (s.validation?.length ? s.validation : ['none']), labels: { ...L.validation, none: '미기재' }, order: [...Object.keys(L.validation), 'none'] },
    { key: 'indep', label: '독립성', get: s => [s.independence || 'unknown'], labels: L.independence, order: Object.keys(L.independence) },
    { key: 'centers', label: '기관 구성', get: s => [s.centers], labels: L.centers, order: ['multi', 'single', 'unknown'] },
    { key: 'scope', label: '국내·해외', get: s => [s.scope || 'none'], labels: { ...L.scope, none: '미기재' }, order: ['domestic', 'foreign', 'multinational', 'none'] },
    { key: 'product', label: '제품', get: s => (s.productIds.length ? s.productIds : ['none']), labels: new Proxy({}, { get: (_, k) => (k === 'none' ? '제품 연결 없음' : pname(k)) }) },
    { key: 'link', label: '제품 연결 근거', get: s => [...new Set((s.products || []).map(p => p.linkage))], labels: L.linkage, order: ['confirmed', 'likely', 'unconfirmed'] },
    { key: 'pub', label: '발표 유형', get: s => [s.pub_type], labels: L.pub_type },
    { key: 'grade', label: '근거 수준 (자체)', get: s => [s.grade], order: GRADES, labels: Object.fromEntries(GRADES.map(g => [g, g === '미평가' ? '미평가 (이관)' : `${g} · ${L.grade[g]}`])) },
    { key: 'use', label: '활용 목적·임상 영역', get: s => [s.use_case || '미기재'] },
    { key: 'cond', label: '대상 질환·소견', get: s => (s.conditions?.length ? s.conditions : ['미기재']) },
    { key: 'metric', label: '보고 지표', get: s => (s.metricNames.length ? s.metricNames : ['none']), labels: { ...L.metric, none: '구조화 지표 없음' }, order: [...Object.keys(L.metric), 'none'] },
    { key: 'np', label: '환자 수', get: s => [sizeBucket(s.n_patients)], labels: SIZE_LABEL, order: SIZE_ORDER },
    { key: 'ni', label: '영상 수', get: s => [sizeBucket(s.n_images)], labels: SIZE_LABEL, order: SIZE_ORDER },
    { key: 'if', label: '학술지 IF', get: s => [ifBucket(s)], order: ['IF 10 이상', 'IF 5–10', 'IF 5 미만', 'IF 미확인', '학술지 아님·미매핑'] },
    { key: 'qual', label: '보고 품질', get: s => Object.entries({ fulltext: s.flags.fulltext_checked, ci: s.flags.ci_reported, ref: s.flags.ref_standard, ver: s.flags.version_reported, ext: s.flags.external }).filter(([, v]) => v).map(([k]) => k), labels: flagOpts, order: Object.keys(flagOpts) },
    { key: 'year', label: '연도', get: s => [String(s.year || '미기재')], order: Array.from({ length: 12 }, (_, i) => String(2026 - i)).concat('미기재') },
  ];
  const sorts = [
    { k: 'year', label: '최신순', get: s => s.year, dir: -1 },
    { k: 'grade', label: '근거 수준 높은 순', get: s => ({ A: 5, B: 4, C: 3, D: 2 }[s.grade] ?? null), dir: -1 },
    { k: 'np', label: '환자 수 많은 순', get: s => s.n_patients, dir: -1 },
    { k: 'ni', label: '영상 수 많은 순', get: s => s.n_images, dir: -1 },
    { k: 'auc', label: 'AUROC 높은 순 (구조화 값)', get: s => metricValue(s, 'AUROC'), dir: -1 },
    { k: 'if', label: '학술지 IF 높은 순', get: s => s.jif, dir: -1 },
    { k: 'centers', label: '기관 수 많은 순', get: s => s.n_centers, dir: -1 },
    { k: 'title', label: '제목순', get: s => s.title.toLowerCase(), dir: 1 },
  ];
  const groups = [
    { k: 'year', label: '연도', get: s => String(s.year || '미기재'), order: Array.from({ length: 12 }, (_, i) => String(2026 - i)) },
    { k: 'design', label: '연구 설계', get: s => (s.design || []).map(d => L.design[d]), multi: true, order: Object.values(L.design) },
    { k: 'product', label: '제품', get: s => s.productIds.map(pname), multi: true },
    { k: 'grade', label: '근거 수준', get: s => s.grade, order: GRADES },
    { k: 'pub', label: '발표 유형', get: s => L.pub_type[s.pub_type] },
    { k: 'journal', label: '학술지', get: s => s.journal_name || s.venue_raw || L.pub_type[s.pub_type] },
    { k: 'use', label: '활용 목적', get: s => s.use_case || '미기재' },
    { k: 'kind', label: '검증 상태', get: s => L.verification[s.kind] },
  ];
  const sel = s => `<label class="cmp-check" title="연구 비교에 추가 (최대 5개)"><input type="checkbox" data-cmp="${s.id}" ${store.get('cmp:studies', []).includes(s.id) ? 'checked' : ''}><span class="sr-only">비교</span></label>`;
  const size = s => [s.n_patients != null ? `${fmtN(s.n_patients)}명` : null, s.n_images != null ? `${fmtN(s.n_images)}장` : null].filter(Boolean).join(' · ') || (s.population_text ? esc(s.population_text) : '');
  const prodChips = s => (s.products || []).map(pl => `<a class="chip ${pl.linkage === 'unconfirmed' ? 'outline' : ''}" href="#/products/${pl.id}" title="${esc(L.linkage[pl.linkage])}${pl.version ? ' · ' + esc(pl.version) : ''}">${esc(pname(pl.id))}${pl.linkage === 'unconfirmed' ? '?' : ''}</a>`).join('');
  const sum = st => st.extra.sum || 'brief';

  const kpiDefs = [
    ['all', '전체 연구', () => true, null],
    ['peer', '동료심사 논문', s => s.pub_type === 'peer_reviewed', ['pub', 'peer_reviewed']],
    ['ext', '외부 검증', s => s.validation?.includes('external'), ['val', 'external']],
    ['indep', '독립 연구', s => s.independence === 'independent', ['indep', 'independent']],
    ['multi', '다기관', s => s.centers === 'multi', ['centers', 'multi']],
    ['pro', '전향 연구', s => s.design?.includes('prospective'), ['design', 'prospective']],
    ['rct', 'RCT', s => s.design?.includes('rct'), ['design', 'rct']],
    ['ma', '메타분석', s => s.design?.includes('meta_analysis'), ['design', 'meta_analysis']],
  ];

  const x = explorer(el, ctx, {
    key: 'research', title: '연구', items, byId: DB.S, nameOf: s => `${s.authors || s.id} ${s.year || ''}`, compareKey: 'cmp:studies', compareHref: '#/research-compare',
    placeholder: '제목, 저자, 학술지, 질환, DOI, PMID, 제품, 지표 검색', text: s => s._text, facets, sorts, groups, tiebreak: s => s.title, defaultView: 'card',
    head: `<div class="page-head"><div><div class="eyebrow">Clinical Evidence Explorer</div><h1>연구 근거</h1><p>논문·규제 제출 자료·국제기구 평가를 한 번만 저장하고 여러 제품에 연결함. 직접 검증한 연구와 이관 자료(미검증)를 구분해 보여주며, 수치는 출처 결과 그대로이고 해석은 따로 표시함.</p></div>
      <div class="seg" role="group" aria-label="요약 길이"><button data-sum="brief">짧은 요약</button><button data-sum="detail">자세한 요약</button></div></div>`,
    extraState: q => ({ sum: q.get('sum') || 'brief' }),
    extraSync: (st, nq) => { if (st.extra.sum !== 'brief') nq.set('sum', st.extra.sum); },
    kpis: (filtered, base, st) => `<div class="kpis" style="margin-bottom:20px">${kpiDefs.map(([k, l, f, fk]) => {
      const on = fk && st.sel[fk[0]]?.has(fk[1]);
      return `<button class="kpi" data-kpi="${k}" aria-pressed="${!!on}" title="${fk ? '눌러서 필터 적용/해제' : '필터 모두 해제'}"><div class="v">${filtered.filter(f).length}</div><div class="l">${l}</div><div class="s">전체 ${items.filter(f).length}</div></button>`;
    }).join('')}</div>`,
    selectBox: sel,
    card: (s, st) => `<article class="card hover stack" style="gap:8px" data-open="${s.id}">
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start">
          <div class="row" style="flex-wrap:nowrap;align-items:flex-start;min-width:0">${grade(s.grade, s.grade_reason)}<a class="cell-title" href="#/research/${s.id}" data-open="${s.id}" style="line-height:1.35">${hl(s.title, st.q)}</a></div>
          ${favBtn('study', s.id)}
        </div>
        <div class="xs muted">${hl(s.authors || '', st.q)} ${s.year || ''} · ${journalIF(s, { short: true })}</div>
        <div class="chips">${statusChip(s)}${(s.design || []).slice(0, 3).map(d => `<span class="chip">${esc(L.design[d])}</span>`).join('')}${s.validation?.includes('external') ? '<span class="chip">외부 검증</span>' : ''}${s.independence === 'independent' ? '<span class="chip accent">독립</span>' : ''}${s.centers === 'multi' ? `<span class="chip">다기관${s.n_centers ? ' ' + s.n_centers : ''}</span>` : ''}</div>
        <p class="small" style="margin:0;color:var(--text-2)">${hl(sum(st) === 'detail' ? s.summary_detail || s.summary_brief || '' : s.summary_brief || '', st.q)}</p>
        <div class="card-foot xs muted" style="flex-wrap:wrap"><div class="chips" style="flex:1">${prodChips(s)}</div><span>${size(s)}</span><span>${sel(s)} 비교</span></div>
      </article>`,
    compact: (s, st) => `<div class="compact-item">${sel(s)}<div class="t1">${grade(s.grade)} <a class="cell-title" href="#/research/${s.id}" data-open="${s.id}">${hl(s.title, st.q)}</a> <span class="muted">· ${esc(s.authors || '')} ${s.year || ''} · ${esc(s.venue || '')}</span></div><div class="row xs muted">${size(s)} ${favBtn('study', s.id)}</div></div>`,
    table: {
      cols: [
        { k: 'grade', label: '근거', sort: 'grade', get: s => grade(s.grade, s.grade_reason) },
        { k: 'title', label: '제목', sort: 'title', get: (s, st) => `<a class="cell-title clamp2" href="#/research/${s.id}" data-open="${s.id}" style="min-width:280px;display:-webkit-box">${hl(s.title, st.q)}</a><div class="xs muted">${esc(s.authors || '')}</div>` },
        { k: 'year', label: '연도', sort: 'year', num: true, get: s => s.year ?? '<em class="unk na">–</em>' },
        { k: 'journal', label: '학술지 · IF', sort: 'if', get: s => `<span class="small">${journalIF(s, { short: true })}</span>` },
        { k: 'design', label: '설계', get: s => `<span class="small">${(s.design || []).map(d => esc(L.design[d])).join(', ') || '<em class="unk na">미기재</em>'}</span>` },
        { k: 'val', label: '검증', get: s => `<span class="small">${(s.validation || []).map(v => esc(L.validation[v])).join(', ') || '<em class="unk na">미기재</em>'}</span>` },
        { k: 'indep', label: '독립성', get: s => `<span class="small">${esc(L.independence[s.independence] || '')}</span>` },
        { k: 'centers', label: '기관', sort: 'centers', get: s => `<span class="small">${esc(L.centers[s.centers])}${s.n_centers ? ` ${s.n_centers}` : ''}</span>` },
        { k: 'np', label: '환자', num: true, sort: 'np', get: s => (s.n_patients != null ? fmtN(s.n_patients) : '<em class="unk na">–</em>') },
        { k: 'ni', label: '영상', num: true, sort: 'ni', get: s => (s.n_images != null ? fmtN(s.n_images) : '<em class="unk na">–</em>') },
        { k: 'prod', label: '제품', get: s => `<div class="chips">${prodChips(s)}</div>` },
        { k: 'auc', label: 'AUROC', num: true, sort: 'auc', get: s => metricValue(s, 'AUROC') ?? '<em class="unk na">–</em>' },
        { k: 'ref', label: '참조표준', default: false, get: s => `<span class="small">${esc(s.reference_standard || '')}</span>` },
        { k: 'use', label: '활용 목적', default: false, get: s => `<span class="small">${esc(s.use_case || '')}</span>` },
        { k: 'pub', label: '발표 유형', default: false, get: s => `<span class="small">${esc(L.pub_type[s.pub_type])}</span>` },
        { k: 'status', label: '검증 상태', get: s => statusChip(s) },
        { k: 'doi', label: 'DOI·PMID', default: false, get: s => `<span class="xs mono">${esc(s.doi || '')}${s.pmid ? `<br>PMID ${esc(s.pmid)}` : ''}</span>` },
        { k: 'fav', label: '★', get: s => favBtn('study', s.id) },
      ],
    },
    exportMenu: `<hr style="margin:6px 0"><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-exp="csv">CSV (현재 결과)</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-exp="xls">Excel (현재 결과)</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-exp="json">JSON (현재 결과)</button>`,
    onClick: (e, st, redraw) => {
      const k = e.target.closest('[data-kpi]');
      if (k) {
        const d = kpiDefs.find(x => x[0] === k.dataset.kpi);
        if (!d[3]) { for (const f in st.sel) st.sel[f].clear(); } else { const s = st.sel[d[3][0]]; s.has(d[3][1]) ? s.delete(d[3][1]) : s.add(d[3][1]); }
        redraw(); return;
      }
      const sm = e.target.closest('[data-sum]');
      if (sm) { st.extra.sum = sm.dataset.sum; redraw(); return; }
      const o = e.target.closest('[data-open]');
      if (o && !e.target.closest('.fav, .cmp-check, .chip, [data-cmp]') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        const s = DB.S[o.dataset.open];
        const p = openPanel(studyDetail(s, { panel: true }), { title: `${s.authors || s.id} ${s.year || ''}` });
        bindStudyActions(p);
        return;
      }
      const b = e.target.closest('[data-exp]');
      if (b) {
        const its = x.items();
        if (b.dataset.exp === 'csv') X.csv('cxr-ai-studies', its, studyCols);
        if (b.dataset.exp === 'xls') X.excel('cxr-ai-studies', [{ name: '연구', items: its, cols: studyCols }]);
        if (b.dataset.exp === 'json') X.json('cxr-ai-studies', its.map(({ _text, ...r }) => r));
      }
    },
    afterDraw: (root, its, st) => { root.querySelectorAll('[data-sum]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sum === sum(st))); },
  });
}
