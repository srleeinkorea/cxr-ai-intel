// 연구 비교 (2–5편)
import { DB, L, metricValue } from '../data.js';
import { esc, val, grade, icon, store, journalIF, statusChip, fmtN } from '../ui.js';
import * as X from '../export.js';

const ROWS = [
  ['서지', '저자·연도', s => `${esc(s.authors || '')} ${s.year || ''}`],
  ['서지', '학술지 · IF', s => journalIF(s)],
  ['서지', '발표 유형', s => esc(L.pub_type[s.pub_type])],
  ['서지', '검증 상태', s => statusChip(s)],
  ['설계', '근거 수준 (자체)', s => `${grade(s.grade)} <span class="xs muted">${esc(s.grade_reason)}</span>`],
  ['설계', '연구 설계', s => (s.design || []).map(d => esc(L.design[d])).join(', ') || '<em class="unk">미기재</em>'],
  ['설계', '검증 방식', s => (s.validation || []).map(v => esc(L.validation[v])).join(', ') || '<em class="unk">미기재</em>'],
  ['설계', '독립성', s => esc(L.independence[s.independence] || '')],
  ['설계', '기관', s => `${esc(L.centers[s.centers])}${s.n_centers ? ` ${s.n_centers}개` : ''}${s.countries?.length ? ` · ${esc(s.countries.join(', '))}` : ''}`],
  ['대상', '환자 수', s => (s.n_patients != null ? fmtN(s.n_patients) : '<em class="unk">미기재</em>')],
  ['대상', '영상 수', s => (s.n_images != null ? fmtN(s.n_images) : s.population_text ? esc(s.population_text) : '<em class="unk">미기재</em>')],
  ['대상', '참조표준', s => val(s.reference_standard, { empty: '미기재' })],
  ['대상', '대상 질환', s => esc((s.conditions || []).join(', ')) || '<em class="unk">미기재</em>'],
  ['제품', '평가 제품 (버전)', s => (s.products || []).map(pl => `<a href="#/products/${pl.id}">${esc(DB.P[pl.id]?.name)}</a>${pl.version ? ` <span class="xs muted">${esc(pl.version)}</span>` : ''}`).join('<br>') || '<em class="unk">연결 없음</em>'],
  ['결과', 'AUROC (구조화 최댓값)', s => metricValue(s, 'AUROC') ?? '<em class="unk na">–</em>'],
  ['결과', '지표', s => (s.metrics || []).map(m => `<div><strong>${esc(L.metric[m.name])}</strong> ${m.value ?? ''}${m.ci ? ` (${esc(m.ci)})` : ''} <span class="muted">${esc(m.condition || '')} ${esc(m.text || '')}</span></div>`).join('') || '<em class="unk">없음</em>'],
  ['결과', '요약', s => esc(s.summary_brief || '')],
  ['해석', '분석자 해석·한계', s => `${esc(s.analyst_note || '')}${s.limitations ? `<div class="muted">한계: ${esc(s.limitations)}</div>` : ''}`],
];

export function render(el, { q, setQuery, crumbs }) {
  crumbs([['#/research', '연구 근거'], ['', '연구 비교']]);
  let ids = (q.get('ids') ? q.get('ids').split(',') : store.get('cmp:studies', [])).filter(id => DB.S[id]).slice(0, 5);
  const draw = () => {
    const ss = ids.map(id => DB.S[id]);
    const n = new URLSearchParams(); if (ids.length) n.set('ids', ids.join(',')); setQuery(n); store.set('cmp:studies', ids);
    let lastG = null;
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Research comparison</div><h1>연구 비교</h1><p>설계·대상·참조표준이 다르면 수치를 직접 비교할 수 없음. 차이를 확인하는 용도로 사용.</p></div>
      <div class="row"><button class="btn" data-copy="url">${icon('link')}공유 링크</button><button class="btn" data-dl ${ss.length < 2 ? 'disabled' : ''}>${icon('dl')}CSV</button><button class="btn" data-print>${icon('print')}인쇄</button></div></div>
      ${ss.length < 2 ? `<div class="empty"><h3>비교할 연구를 2편 이상 고르세요</h3><p class="small"><a href="#/research">연구 근거</a> 목록에서 '비교'를 체크하세요.</p></div>` : `
      <div class="table-wrap"><table class="t"><thead><tr><th class="first" style="min-width:140px">항목</th>${ss.map(s => `<th style="min-width:240px"><div class="row" style="flex-wrap:nowrap;justify-content:space-between;align-items:flex-start"><a href="#/research/${s.id}" class="clamp2" style="color:var(--text);font-weight:600;white-space:normal">${esc(s.title)}</a><button class="btn ghost sm icon" data-rm="${s.id}" aria-label="빼기">${icon('x')}</button></div></th>`).join('')}</tr></thead>
      <tbody>${ROWS.map(([g, l, f]) => { const gh = g !== lastG ? `<tr class="group"><td class="first" colspan="${ss.length + 1}">${g}</td></tr>` : ''; lastG = g; return `${gh}<tr><th class="first" scope="row" style="font-weight:500;background:var(--bg-elev)">${l}</th>${ss.map(s => `<td class="small">${f(s)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`}`;
  };
  el.addEventListener('click', e => {
    const r = e.target.closest('[data-rm]');
    if (r) { ids = ids.filter(i => i !== r.dataset.rm); draw(); }
    if (e.target.closest('[data-dl]')) {
      const ss = ids.map(id => DB.S[id]);
      const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      X.csv('cxr-ai-study-compare', ROWS, [{ label: '구분', get: r => r[0] }, { label: '항목', get: r => r[1] }, ...ss.map(s => ({ label: `${s.authors || s.id} ${s.year || ''}`, get: r => strip(r[2](s)) }))]);
    }
  });
  draw();
}
