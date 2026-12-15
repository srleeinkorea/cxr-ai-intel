// 제품 비교 (2–5개): 차이만 보기, 항목 선택, 저장·공유, 내려받기. 직접 비교가 어려운 항목은 표시
import { DB, L, isUnknown } from '../data.js';
import { esc, val, grade, icon, store, toast, plain, menu } from '../ui.js';
import * as X from '../export.js';

const FIELDS = [
  { g: '일반', k: 'vendor', l: '제조사', get: p => `${p.vendor} · ${p.country}` },
  { g: '일반', k: 'cat', l: '범주', get: p => p.categories.join(', ') },
  { g: '일반', k: 'findings', l: '검출 소견', get: p => (p.findings || []).join(', ') },
  { g: '일반', k: 'use', l: '사용 목적', get: p => p.intended_use?.text, warn: '규제기관·품목별로 사용 목적 범위가 다름' },
  { g: '일반', k: 'pop', l: '대상 환자', get: p => p.population },
  { g: '기술', k: 'input', l: '입력', get: p => p.technical?.input },
  { g: '기술', k: 'output', l: '출력', get: p => p.technical?.output },
  { g: '기술', k: 'integration', l: '연동', get: p => p.technical?.integration },
  { g: '기술', k: 'deploy', l: '운영 환경', get: p => p.technical?.deployment },
  { g: '기술', k: 'time', l: '처리 시간', get: p => p.technical?.processing_time, warn: '측정 조건이 공개되지 않으면 비교 불가' },
  { g: '인허가', k: 'mfds', l: '식약처', get: p => regs(p, 'MFDS') },
  { g: '인허가', k: 'fda', l: 'FDA 510(k)', get: p => regs(p, 'FDA') },
  { g: '인허가', k: 'ce', l: 'CE', get: p => regs(p, 'CE') },
  { g: '인허가', k: 'who', l: 'WHO 2025 결핵 CAD', get: p => p.who_2025 || '평가 대상 아님' },
  { g: '인허가', k: 'gf', l: 'Global Fund 조달 목록', get: p => ((DB.regByProduct[p.id] || []).some(r => r.authority === 'Global Fund') ? '기재' : '미기재') },
  { g: '근거', k: 'grade', l: '근거 수준 (자체)', get: p => p.evidence.level, html: p => `${grade(p.evidence.level)} <span class="xs muted">${esc(p.evidence.basis)}</span>` },
  { g: '근거', k: 'n', l: '연결 연구 수', get: p => p.evidence.n_total, warn: '이관·미검증 연구 포함. 연구 수는 근거의 질을 뜻하지 않음' },
  { g: '근거', k: 'nind', l: '독립 연구 수', get: p => p.evidence.n_independent },
  { g: '근거', k: 'whoauc', l: 'WHO 2025 AUROC (지역사회/시설)', get: p => whoAuc(p), warn: null, same: '같은 평가 플랫폼·데이터셋이라 직접 비교 가능' },
  { g: '근거', k: 'whospec', l: 'WHO 2025 특이도@민감도90% (지역사회/시설)', get: p => whoSpec(p), same: '같은 평가 플랫폼·데이터셋이라 직접 비교 가능' },
  { g: '시장', k: 'launch', l: '출시', get: p => p.market?.launch },
  { g: '시장', k: 'adopt', l: '도입 현황', get: p => p.market?.adoption, warn: '제조사 발표 기준이 서로 다름 (기관 수·국가 수·건수)' },
  { g: '시장', k: 'bm', l: '사업 모델·가격', get: p => p.market?.business_model },
  { g: '관리', k: 'complete', l: '정보 완성도', get: p => `${p.completeness}%` },
  { g: '관리', k: 'status', l: '검증 상태 · 최종 확인', get: p => `${p.meta.status} · ${p.meta.last_checked}` },
];
function regs(p, a) { const r = (DB.regByProduct[p.id] || []).filter(x => x.authority === a); return r.length ? r.map(x => `${x.number || x.id}${x.listed_name && a === 'FDA' ? ` (${x.listed_name})` : ''}${x.date ? ` ${x.date}` : ''}`).join('; ') : null; }
function whoRec(p) { return (DB.regByProduct[p.id] || []).find(r => r.id.startsWith('WHO2025-')); }
function whoAuc(p) { const r = whoRec(p); return r ? r.performance.metrics.map(m => m.AUC).join(' / ') : '@해당없음'; }
function whoSpec(p) { const r = whoRec(p); return r ? r.performance.metrics.map(m => `${m.spec_at_90sens}%`).join(' / ') : '@해당없음'; }

export function render(el, { q, setQuery }) {
  let ids = (q.get('ids') ? q.get('ids').split(',') : store.get('cmp:products', [])).filter(id => DB.P[id]).slice(0, 5);
  let diffOnly = q.get('diff') === '1';
  let fields = q.get('f') ? q.get('f').split(',') : FIELDS.map(f => f.k);

  function sync() {
    const n = new URLSearchParams();
    if (ids.length) n.set('ids', ids.join(','));
    if (diffOnly) n.set('diff', '1');
    if (fields.length !== FIELDS.length) n.set('f', fields.join(','));
    setQuery(n);
    store.set('cmp:products', ids);
  }
  function draw() {
    const ps = ids.map(id => DB.P[id]);
    const avail = DB.products.filter(p => !ids.includes(p.id));
    const rows = FIELDS.filter(f => fields.includes(f.k)).map(f => {
      const vs = ps.map(p => f.get(p));
      const norm = vs.map(v => plain(v));
      const diff = new Set(norm).size > 1;
      return { f, vs, diff };
    }).filter(r => !diffOnly || r.diff);
    let lastG = null;
    el.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">Comparison</div><h1>제품 비교</h1><p>2–5개 제품을 같은 항목으로 비교함. <span class="chip warn">비교 주의</span> 표시는 기준이 달라 직접 비교하기 어려운 항목, <span class="chip pos">직접 비교 가능</span>은 같은 조건에서 나온 값임.</p></div></div>
      <div class="toolbar">
        <label class="sr-only" for="addp">제품 추가</label>
        <select class="select" id="addp" ${ids.length >= 5 ? 'disabled' : ''}><option value="">+ 제품 추가 (${ids.length}/5)</option>${avail.map(p => `<option value="${p.id}">${esc(p.name)} — ${esc(p.vendor)}</option>`).join('')}</select>
        <label class="check"><input type="checkbox" id="diff" ${diffOnly ? 'checked' : ''}>차이 나는 항목만</label>
        ${menu('항목 선택', FIELDS.map(f => `<label class="check"><input type="checkbox" data-field="${f.k}" ${fields.includes(f.k) ? 'checked' : ''}>${esc(f.g)} · ${esc(f.l)}</label>`).join(''))}
        <span class="grow"></span>
        <button class="btn" data-save ${ids.length < 2 ? 'disabled' : ''}>${icon('save')}비교 저장</button>
        <button class="btn" data-copy="url">${icon('link')}공유 링크</button>
        ${menu('내려받기', `<button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-dl="csv">CSV</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-dl="xls">Excel</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-print>인쇄·PDF</button>`, { ico: 'dl' })}
      </div>
      ${ps.length < 2 ? `<div class="empty"><h3>비교할 제품을 2개 이상 고르세요</h3><p class="small">위에서 추가하거나 <a href="#/products">제품 데이터베이스</a>에서 체크하세요.</p>
        <div class="row" style="justify-content:center;margin-top:12px">${[['lunit-insight-cxr', 'qure-qxr', 'delft-cad4tb'], ['annalise-enterprise-cxr', 'lunit-insight-cxr', 'qure-qxr'], ['lunit-insight-cxr', 'vuno-med-chest-xray', 'jlk-jviewer-x']].map(s => `<a class="btn sm" href="#/compare?ids=${s.join(',')}">${s.map(i => esc(DB.P[i]?.name)).join(' vs ')}</a>`).join('')}</div></div>` : `
      <div class="table-wrap"><table class="t">
        <thead><tr><th class="first" style="min-width:170px">항목</th>${ps.map(p => `<th style="min-width:200px"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><a href="#/products/${p.id}" style="font-size:var(--fs-md);color:var(--text);font-weight:600">${esc(p.name)}</a><button class="btn ghost sm icon" data-rmp="${p.id}" aria-label="${esc(p.name)} 빼기">${icon('x')}</button></div></th>`).join('')}</tr></thead>
        <tbody>${rows.map(({ f, vs, diff }) => {
          const gh = f.g !== lastG ? `<tr class="group"><td class="first" colspan="${ps.length + 1}">${esc(f.g)}</td></tr>` : '';
          lastG = f.g;
          return `${gh}<tr class="${diff && !diffOnly ? 'diff' : ''}"><th class="first" scope="row" style="font-weight:500;background:var(--bg-elev)">${esc(f.l)}${f.warn ? `<div><span class="chip warn" title="${esc(f.warn)}">비교 주의</span></div>` : ''}${f.same ? `<div><span class="chip pos" title="${esc(f.same)}">직접 비교 가능</span></div>` : ''}</th>${ps.map((p, i) => `<td class="small">${f.html ? f.html(p) : val(vs[i])}</td>`).join('')}</tr>`;
        }).join('')}</tbody></table></div>
      <p class="xs muted" style="margin-top:8px">노란 행 = 제품 간 값이 다른 항목. 경고 표시 항목은 <a href="#/methodology">방법론</a>의 비교 원칙 참조.</p>`}
      ${(() => { const sv = store.get('savedcmp', []); return sv.length ? `<div class="section"><h3 style="margin-bottom:8px">저장한 비교</h3><div class="chips">${sv.map((s, i) => `<span class="chip outline"><a href="#/compare?ids=${s.ids.join(',')}">${esc(s.ids.map(id => DB.P[id]?.name).join(' vs '))}</a><button data-delsave="${i}" aria-label="삭제">×</button></span>`).join('')}</div></div>` : ''; })()}`;
  }
  el.addEventListener('change', e => {
    if (e.target.id === 'addp' && e.target.value) { ids.push(e.target.value); sync(); draw(); }
    if (e.target.id === 'diff') { diffOnly = e.target.checked; sync(); draw(); }
    const fk = e.target.closest('[data-field]');
    if (fk) { fields = fk.checked ? [...fields, fk.dataset.field] : fields.filter(k => k !== fk.dataset.field); sync(); draw(); el.querySelector('.menu')?.classList.add('open'); }
  });
  el.addEventListener('click', e => {
    const r = e.target.closest('[data-rmp]');
    if (r) { ids = ids.filter(i => i !== r.dataset.rmp); sync(); draw(); }
    if (e.target.closest('[data-save]')) { const a = store.get('savedcmp', []); a.unshift({ ids: [...ids], at: Date.now() }); store.set('savedcmp', a.slice(0, 20)); toast('비교를 저장함'); draw(); }
    const ds = e.target.closest('[data-delsave]');
    if (ds) { const a = store.get('savedcmp', []); a.splice(+ds.dataset.delsave, 1); store.set('savedcmp', a); draw(); }
    const dl = e.target.closest('[data-dl]');
    if (dl) {
      const ps = ids.map(id => DB.P[id]);
      const rowsF = FIELDS.filter(f => fields.includes(f.k));
      const items = rowsF.map(f => ({ f, vals: ps.map(p => plain(f.get(p))) }));
      const cols = [{ label: '구분', get: r => r.f.g }, { label: '항목', get: r => r.f.l }, ...ps.map((p, i) => ({ label: p.name, get: r => r.vals[i] })), { label: '비교 주의', get: r => r.f.warn || '' }];
      dl.dataset.dl === 'csv' ? X.csv('cxr-ai-compare', items, cols) : X.excel('cxr-ai-compare', [{ name: '제품 비교', items, cols }]);
    }
  });
  sync(); draw();
}
