// 출처 목록 (빌드 시 모든 URL을 모아 유형을 추정해 만든 레지스트리)
import { DB } from '../data.js';
import { esc, icon, extLink } from '../ui.js';
import * as X from '../export.js';

export function render(el, { q, setQuery }) {
  let type = q.get('type') || '', term = q.get('q') || '';
  const types = Object.entries(DB.sources.reduce((m, s) => ((m[s.type] = (m[s.type] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Sources</div><h1>출처 목록</h1><p>제품·인허가·연구 데이터에 쓰인 모든 출처 ${DB.sources.length}건. 유형은 도메인으로 자동 분류하며, '참조' 열은 그 출처를 쓰는 데이터를 보여줌.</p></div></div>
    <div class="toolbar"><div class="search-box">${icon('search')}<input class="input" id="sq" type="search" placeholder="제목·URL 검색" value="${esc(term)}" aria-label="출처 검색"></div>
      <select class="select" id="st" aria-label="유형"><option value="">모든 유형</option>${types.map(([t, n]) => `<option ${t === type ? 'selected' : ''} value="${esc(t)}">${esc(t)} (${n})</option>`).join('')}</select>
      <button class="btn" data-dl>${icon('dl')}CSV</button></div><div id="slist"></div>`;
  const ref = r => { const [k, id] = r.split(':'); return k === 'product' ? `<a href="#/products/${id}">${esc(DB.P[id]?.name || id)}</a>` : k === 'study' ? `<a href="#/research/${id}">${esc(id)}</a>` : `<a href="#/regulatory?q=${encodeURIComponent(id)}">${esc(id)}</a>`; };
  const draw = () => {
    const t = term.toLowerCase();
    const rs = DB.sources.filter(s => (!type || s.type === type) && (!t || `${s.title} ${s.url || ''} ${s.publisher || ''}`.toLowerCase().includes(t)));
    el._rs = rs;
    el.querySelector('#slist').innerHTML = `<p class="result-count" style="margin-bottom:8px"><b>${rs.length}</b>건</p><div class="table-wrap"><table class="t"><thead><tr><th>출처</th><th>유형</th><th>일자</th><th>참조</th></tr></thead><tbody>${rs.map(s => `<tr><td style="max-width:460px"><div class="small cell-title">${s.url ? extLink(s.url, s.title) : esc(s.title)}</div>${s.publisher ? `<div class="xs muted">${esc(s.publisher)}${s.note ? ` · ${esc(s.note)}` : ''}</div>` : ''}</td><td><span class="chip">${esc(s.type)}</span></td><td class="num small">${esc(s.date || s.accessed || '')}</td><td class="small">${(s.refs || []).slice(0, 6).map(ref).join(', ')}${(s.refs || []).length > 6 ? ` 외 ${s.refs.length - 6}` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    const n = new URLSearchParams(); if (type) n.set('type', type); if (term) n.set('q', term); setQuery(n);
  };
  el.querySelector('#sq').addEventListener('input', e => { term = e.target.value; draw(); });
  el.querySelector('#st').addEventListener('change', e => { type = e.target.value; draw(); });
  el.addEventListener('click', e => { if (e.target.closest('[data-dl]')) X.csv('cxr-ai-sources', el._rs, [{ key: 'id', label: 'ID' }, { key: 'title', label: '제목' }, { key: 'type', label: '유형' }, { key: 'url', label: 'URL' }, { label: '참조', get: s => s.refs || [] }]); });
  draw();
}
