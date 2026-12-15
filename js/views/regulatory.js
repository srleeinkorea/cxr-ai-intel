// 인허가·정책: 기관별 기록, 제품×기관 현황표, WHO 2025 평가
import { DB } from '../data.js';
import { esc, val, icon, extLink, productLink } from '../ui.js';
import { dots } from '../charts.js';
import * as X from '../export.js';

const TABS = [['all', '전체'], ['MFDS', '식약처'], ['KR', '신의료기술·보험'], ['FDA', 'FDA'], ['CE', 'CE·유럽'], ['WHO', 'WHO'], ['Global Fund', 'Global Fund'], ['other', '기타 국가']];
const MAJOR = ['MFDS', 'FDA', 'CE', 'WHO', 'Global Fund'];
const regCols = [{ key: 'id', label: 'ID' }, { label: '제품', get: r => DB.P[r.product]?.name }, { key: 'authority', label: '기관' }, { key: 'pathway', label: '경로' }, { key: 'number', label: '번호' }, { key: 'listed_name', label: '등재명' }, { key: 'date', label: '일자' }, { key: 'status', label: '상태' }, { key: 'scope', label: '범위' }, { key: 'product_code', label: 'FDA 제품코드' }, { key: 'basis', label: '근거 수준' }, { label: '출처', get: r => r.source_url || r.source }];

export function render(el, { q, setQuery }) {
  let tab = q.get('tab') || 'all';
  let term = q.get('q') || '';
  const inTab = r => tab === 'all' || (tab === 'KR' ? ['신의료기술평가', '건강보험'].includes(r.authority) : tab === 'other' ? !MAJOR.includes(r.authority) && !['신의료기술평가', '건강보험'].includes(r.authority) : r.authority === tab);
  const who = DB.regulatory.filter(r => r.id.startsWith('WHO2025-')).sort((a, b) => b.performance.metrics[0].spec_at_90sens - a.performance.metrics[0].spec_at_90sens);

  el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Regulatory & Policy</div><h1>인허가·정책</h1><p>규제기관 허가, 국제기구 평가, 조달 목록을 기관별로 따로 관리함. '근거' 열은 원문 확인 / 목록 확인 / 2차 자료 / 제조사 발표 / 이관을 구분함.</p></div></div>
    <section><div class="section-head"><h2>제품 × 기관 현황</h2><p>칸을 누르면 해당 기록으로 이동</p></div><div id="matrix"></div></section>
    <section class="section"><div class="section-head"><h2>WHO 2025 결핵 CAD 정책 평가</h2><p>같은 데이터셋에서 평가해 제품 간 직접 비교가 가능한 유일한 공개 자료</p></div>
      <div class="grid g2">
        <div class="card"><div class="small muted" style="margin-bottom:8px">민감도 90% 고정 시 특이도 (지역사회 데이터) · 기준선 40%</div>${dots(who.map(r => ({ label: r.listed_name, value: r.performance.metrics[0].spec_at_90sens, color: r.status === '기준 충족' ? 'var(--chart-1)' : 'var(--neg)', title: `${r.listed_name}: ${r.performance.metrics[0].spec_at_90sens}% (${r.status})` })), { min: 20, max: 60, fmt: v => `${v}%`, labelW: 190 })}</div>
        <div class="card"><div class="small muted" style="margin-bottom:8px">AUROC (지역사회 데이터)</div>${dots(who.map(r => ({ label: r.listed_name, value: r.performance.metrics[0].AUC, color: r.status === '기준 충족' ? 'var(--chart-1)' : 'var(--neg)' })), { min: 0.7, max: 0.9, fmt: v => v.toFixed(2), labelW: 190 })}</div>
      </div>
      <p class="xs muted" style="margin-top:8px">기준: pAUC(특이도 40–60% 구간) 0.9 이상(신뢰구간 상한 포함) 및 민감도 90%에서 특이도 40% 이상. 15세 미만 미권고. 출처 ${extLink('https://www.who.int/publications/i/item/9789240110373', 'WHO policy statement (2025-06-10)')}</p>
    </section>
    <section class="section"><div class="section-head"><h2>기록</h2></div>
      <div class="toolbar"><div class="seg" role="tablist" aria-label="기관">${TABS.map(([k, l]) => `<button role="tab" data-tab="${k}">${l}</button>`).join('')}</div>
        <div class="search-box">${icon('search')}<input class="input" id="rq" type="search" placeholder="번호, 제품, 범위 검색" value="${esc(term)}" aria-label="인허가 검색"></div>
        <button class="btn" data-dl>${icon('dl')}CSV</button></div>
      <div id="rlist"></div></section>`;

  const matrix = () => {
    const auths = ['MFDS', '신의료기술평가', 'FDA', 'CE', 'WHO', 'Global Fund', 'NMPA'];
    el.querySelector('#matrix').innerHTML = `<div class="table-wrap"><table class="t compact matrix"><thead><tr><th class="first" style="text-align:left">제품</th>${auths.map(a => `<th>${a}</th>`).join('')}</tr></thead><tbody>
      ${DB.products.slice().sort((a, b) => b.authorities.length - a.authorities.length || a.name.localeCompare(b.name)).map(p => `<tr><td class="first" style="text-align:left">${productLink(p.id)}</td>${auths.map(a => {
        const rs = (DB.regByProduct[p.id] || []).filter(r => r.authority === a);
        if (!rs.length) return '<td><span class="muted" aria-label="기록 없음">·</span></td>';
        const miss = rs.every(r => /미달/.test(r.status));
        const weak = rs.every(r => ['이관', '2차 자료', '제조사 발표'].includes(r.basis));
        return `<td><a class="cell" href="#/regulatory?tab=${['신의료기술평가'].includes(a) ? 'KR' : ['NMPA'].includes(a) ? 'other' : encodeURIComponent(a)}&q=${encodeURIComponent(p.name)}" style="background:var(${miss ? '--warn-soft' : weak ? '--info-soft' : '--pos-soft'});color:var(${miss ? '--warn' : weak ? '--info' : '--pos'})" title="${esc(rs.map(r => `${r.number || r.id} ${r.status} (${r.basis})`).join('\n'))}">${rs.length}</a></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="legend"><span><i style="background:var(--pos-soft);border:1px solid var(--pos)"></i>원문·목록 확인</span><span><i style="background:var(--info-soft);border:1px solid var(--info)"></i>2차 자료·제조사 발표·이관만</span><span><i style="background:var(--warn-soft);border:1px solid var(--warn)"></i>평가 기준 미달</span><span>· = 공개 기록 미확인 (허가가 없다는 뜻은 아님)</span></div>`;
  };
  const list = () => {
    const t = term.trim().toLowerCase();
    const rs = DB.regulatory.filter(inTab).filter(r => !t || `${r.id} ${r.number || ''} ${r.listed_name || ''} ${r.scope || ''} ${DB.P[r.product]?.name} ${DB.P[r.product]?.vendor} ${r.status} ${r.pathway}`.toLowerCase().includes(t))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    el.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    el.querySelector('#rlist').innerHTML = `<p class="result-count" style="margin-bottom:8px"><b>${rs.length}</b>건</p>${rs.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>제품</th><th>기관·경로</th><th>번호·등재명</th><th>일자</th><th>상태</th><th>범위</th><th>근거·출처</th></tr></thead><tbody>
      ${rs.map(r => `<tr><td>${productLink(r.product)}</td><td><strong>${esc(r.authority)}</strong><div class="xs muted">${esc(r.pathway)}</div></td>
        <td>${r.authority === 'FDA' ? extLink(r.db_url, r.id) : esc(r.number || r.id)}<div class="xs muted">${esc(r.listed_name || '')}${r.product_code ? ` · ${esc(r.product_code)}` : ''}</div></td>
        <td class="num">${val(r.date, { empty: '미기재' })}</td><td><span class="chip ${/미달/.test(r.status) ? 'warn' : /충족|허가|기재|인증/.test(r.status) ? 'pos' : ''}">${esc(r.status)}</span></td>
        <td class="small">${val(r.scope, { empty: '' })}</td><td><span class="chip ${r.basis === '원문 확인' ? 'pos' : r.basis === '목록 확인' ? 'info' : 'warn'}">${esc(r.basis)}</span><div class="xs">${r.source_url ? extLink(r.source_url, '출처') : r.source?.startsWith?.('http') ? extLink(r.source, 'PDF') : ''}</div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>${tab === 'KR' ? '신의료기술평가·건강보험 기록이 거의 없음' : '해당 기록 없음'}</h3><p class="small">${tab === 'KR' ? '신의료기술평가·건강보험 수가 고시는 의료기기 허가와 별개로 관리함. 공개 고시를 확인하는 대로 추가 예정.' : '검색어를 바꿔 보세요.'}</p></div>`}`;
    const n = new URLSearchParams(); if (tab !== 'all') n.set('tab', tab); if (term) n.set('q', term); setQuery(n);
    el._rs = rs;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; list(); }
    if (e.target.closest('[data-dl]')) X.csv('cxr-ai-regulatory', el._rs, regCols);
  });
  el.querySelector('#rq').addEventListener('input', e => { term = e.target.value; list(); });
  matrix(); list();
}
export { regCols };
