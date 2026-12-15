// 데이터 품질: 빌드 단계에서 자동 계산한 이슈 목록
import { DB } from '../data.js';
import { esc, icon } from '../ui.js';
import { hbar } from '../charts.js';
import * as X from '../export.js';

const SEV = { high: ['높음', 'neg'], medium: ['중간', 'warn'], low: ['낮음', 'info'], info: ['참고', ''] };
const targetLink = t => {
  const [type, id] = t.split(':');
  if (type === 'product' && DB.P[id]) return `<a href="#/products/${id}">${esc(DB.P[id].name)}</a>`;
  if (type === 'study' && DB.S[id]) return `<a href="#/research/${id}">${esc(id)}</a> <span class="xs muted">${esc(DB.S[id].title.slice(0, 50))}…</span>`;
  if (type === 'regulatory') return `<a href="#/regulatory?q=${encodeURIComponent(id)}">${esc(id)}</a>`;
  return esc(t);
};

export function render(el, { q, setQuery }) {
  let kind = q.get('kind') || '', sev = q.get('sev') || '', type = q.get('type') || '';
  const I = DB.issues;
  const kinds = Object.entries(I.reduce((m, i) => ((m[i.kind] = (m[i.kind] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const P = DB.products;
  const fresh = P.filter(p => (Date.parse(DB.generated) - Date.parse(p.meta.last_checked)) / 864e5 <= 180).length;
  const lc = DB.link_check;
  el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Data Quality</div><h1>데이터 품질</h1><p>빌드할 때마다 필수 정보 누락, 출처 누락, 최종 확인일 경과, 자료 간 불일치, 중복, 제품 버전 불일치, 제품 연결 미확인 등을 자동 점검함. 기준은 <code>scripts/build.py</code> 참조.</p></div></div>
    <div class="kpis">
      <div class="kpi"><div class="v">${DB.stats.avg_completeness}%</div><div class="l">평균 정보 완성도</div><div class="s">제품 핵심 7개 항목 기준</div></div>
      <div class="kpi"><div class="v">${DB.stats.verified_rate}%</div><div class="l">부분 이상 검증 제품</div><div class="s">${P.filter(p => p.meta.status !== '미검증').length}/${P.length}</div></div>
      <div class="kpi"><div class="v">${fresh}/${P.length}</div><div class="l">180일 내 확인</div><div class="s">최종 확인일 기준</div></div>
      <div class="kpi"><div class="v">${I.length}</div><div class="l">품질 이슈</div><div class="s">높음 ${I.filter(i => i.severity === 'high').length} · 중간 ${I.filter(i => i.severity === 'medium').length}</div></div>
      <div class="kpi"><div class="v">${lc ? lc.broken?.length ?? 0 : '–'}</div><div class="l">링크 오류</div><div class="s">${lc ? `점검 ${esc(lc.checked)} · ${lc.total}개` : '아직 점검하지 않음'}</div></div>
    </div>
    <div class="grid g2 section" style="margin-top:24px">
      <div class="card pad-lg"><h3 style="margin-bottom:12px">이슈 유형</h3>${hbar(kinds.map(([k, n]) => ({ label: k, value: n, href: `#/quality?kind=${encodeURIComponent(k)}` })), { labelW: 140 })}</div>
      <div class="card pad-lg"><h3 style="margin-bottom:12px">제품별 정보 완성도</h3>${hbar(P.slice().sort((a, b) => a.completeness - b.completeness).slice(0, 12).map(p => ({ label: p.name, value: p.completeness, href: `#/products/${p.id}`, cls: p.completeness < 50 ? 'bar3' : 'bar' })), { labelW: 170, max: 100, unit: '%' })}<p class="xs muted">완성도가 낮은 12개 제품</p></div>
    </div>
    <section class="section"><div class="section-head"><h2>자료 간 불일치</h2><p>${DB.conflicts.length}건</p></div>
      <div class="table-wrap auto"><table class="t"><thead><tr><th>대상</th><th>항목</th><th>서로 다른 값</th><th>원인</th><th>처리</th></tr></thead><tbody>${DB.conflicts.map(c => `<tr><td>${targetLink(c.target)}</td><td>${esc(c.field)}</td><td class="small">${c.values.map(esc).join('<br>')}</td><td class="small">${esc(c.cause)}</td><td class="small">${esc(c.action)}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="section"><div class="section-head"><h2>이슈 목록</h2></div>
      <div class="toolbar">
        <select class="select" id="qk" aria-label="유형"><option value="">모든 유형</option>${kinds.map(([k, n]) => `<option ${k === kind ? 'selected' : ''} value="${esc(k)}">${esc(k)} (${n})</option>`).join('')}</select>
        <select class="select" id="qs" aria-label="심각도"><option value="">모든 심각도</option>${Object.entries(SEV).map(([k, [l]]) => `<option ${k === sev ? 'selected' : ''} value="${k}">${l}</option>`).join('')}</select>
        <select class="select" id="qt" aria-label="대상"><option value="">모든 대상</option>${['product', 'study', 'regulatory', 'journal'].map(t => `<option ${t === type ? 'selected' : ''} value="${t}">${{ product: '제품', study: '연구', regulatory: '인허가', journal: '학술지' }[t]}</option>`).join('')}</select>
        <span class="grow"></span><button class="btn" data-dl>${icon('dl')}CSV</button>
      </div><div id="qlist"></div></section>`;
  const draw = () => {
    const rs = I.filter(i => (!kind || i.kind === kind) && (!sev || i.severity === sev) && (!type || i.target.startsWith(type + ':')));
    el._rs = rs;
    el.querySelector('#qlist').innerHTML = `<p class="result-count" style="margin-bottom:8px"><b>${rs.length}</b>건</p><div class="table-wrap"><table class="t"><thead><tr><th>심각도</th><th>유형</th><th>대상</th><th>내용</th></tr></thead><tbody>${rs.map(i => `<tr><td><span class="chip ${SEV[i.severity][1]}">${SEV[i.severity][0]}</span></td><td class="small">${esc(i.kind)}</td><td class="small">${targetLink(i.target)}</td><td class="small">${esc(i.message)}</td></tr>`).join('')}</tbody></table></div>`;
    const n = new URLSearchParams(); if (kind) n.set('kind', kind); if (sev) n.set('sev', sev); if (type) n.set('type', type); setQuery(n);
  };
  el.addEventListener('change', e => { if (e.target.id === 'qk') kind = e.target.value; if (e.target.id === 'qs') sev = e.target.value; if (e.target.id === 'qt') type = e.target.value; draw(); });
  el.addEventListener('click', e => { if (e.target.closest('[data-dl]')) X.csv('cxr-ai-quality-issues', el._rs, [{ key: 'severity', label: '심각도' }, { key: 'kind', label: '유형' }, { key: 'target', label: '대상' }, { key: 'message', label: '내용' }]); });
  draw();
}
