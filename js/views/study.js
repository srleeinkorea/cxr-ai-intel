// 연구 상세 — 패널(목록에서 열기)과 단독 페이지(#/research/:id)에서 함께 사용
import { DB, L } from '../data.js';
import { esc, val, grade, favBtn, icon, extLink, journalIF, linkageChip, statusChip, pushRecent, store, toggleIn } from '../ui.js';

const metricRow = m => `<tr><td>${esc(L.metric[m.name] || m.name)}</td><td class="num">${m.value != null ? `<strong>${m.value}${['Sensitivity', 'Specificity', 'PPV', 'NPV', 'Accuracy'].includes(m.name) && m.value > 1 ? '%' : ''}</strong>` : ''}${m.ci ? ` <span class="xs muted">(95% CI ${esc(m.ci)})</span>` : ''}</td><td class="small">${esc(m.condition || '')}${m.text ? `${m.condition ? ' · ' : ''}${esc(m.text)}` : ''}</td></tr>`;

export function studyDetail(s, { panel = false } = {}) {
  const j = DB.J[s.journal];
  const inCmp = store.get('cmp:studies', []).includes(s.id);
  const pop = [s.n_patients != null ? `환자 ${s.n_patients.toLocaleString()}명` : null, s.n_images != null ? `영상 ${s.n_images.toLocaleString()}장` : null].filter(Boolean).join(' · ');
  const ids = [s.doi && `DOI ${extLink('https://doi.org/' + s.doi, s.doi)}`, s.pmid && `PMID ${extLink('https://pubmed.ncbi.nlm.nih.gov/' + s.pmid + '/', s.pmid)}`, s.pmcid && `${extLink('https://www.ncbi.nlm.nih.gov/pmc/articles/' + s.pmcid + '/', s.pmcid)}`, s.trial_registration && `등록 ${esc(s.trial_registration)}`].filter(Boolean);
  return `
  <div class="stack" style="gap:20px">
    <div>
      <div class="row" style="margin-bottom:8px">${grade(s.grade, s.grade_reason)}<span class="small muted">자체 근거 수준 ${esc(L.grade[s.grade] || s.grade)} — ${esc(s.grade_reason)}</span></div>
      ${panel ? `<h2 style="font-size:var(--fs-xl)">${esc(s.title)}</h2>` : ''}
      <div class="small" style="margin-top:6px;color:var(--text-2)">${esc(s.authors || '')}${s.n_authors > 1 ? ` <span class="muted">(저자 ${s.n_authors}명)</span>` : ''} · ${s.year || '연도 미기재'}</div>
      <div class="small" style="margin-top:2px">${journalIF(s)}${j?.jif_2025 ? ` <span class="if">· JIF 2025 <b>${j.jif_2025}</b></span>` : ''} · ${esc(L.pub_type[s.pub_type] || s.pub_type)}</div>
      <div class="row" style="margin-top:8px">${statusChip(s)}${ids.length ? `<span class="xs muted">${ids.join(' · ')}</span>` : ''}</div>
      <div class="row no-print" style="margin-top:12px">
        ${favBtn('study', s.id)}
        <button class="btn sm" data-scmp="${s.id}" aria-pressed="${inCmp}">${icon('compare')}${inCmp ? '비교 목록에 있음' : '연구 비교에 추가'}</button>
        ${s.url ? `<a class="btn sm" href="${esc(s.url)}" target="_blank" rel="noopener">${icon('ext')}원문·출처</a>` : '<span class="chip warn">원문 링크 없음</span>'}
        ${panel ? `<a class="btn sm" href="#/research/${s.id}">전체 화면</a>` : `<button class="btn sm" data-print>${icon('print')}인쇄</button>`}
      </div>
    </div>

    <section><div class="row" style="margin-bottom:6px"><h3>요약</h3><span class="label-fact">출처 결과</span></div>
      <p style="color:var(--text)">${val(s.summary_brief, { empty: '요약 없음' })}</p>
      ${s.summary_detail ? `<details ${panel ? '' : 'open'}><summary class="small" style="cursor:pointer;color:var(--accent-text)">자세한 요약</summary><p class="small" style="margin-top:8px;color:var(--text-2)">${esc(s.summary_detail)}</p></details>` : ''}
    </section>

    <section><h3 style="margin-bottom:8px">연구 설계</h3>
      <table class="t kv"><tbody>
        <tr><th>설계</th><td>${(s.design || []).length ? s.design.map(d => `<span class="chip">${esc(L.design[d])}</span>`).join(' ') : '<em class="unk">미기재</em>'}${s.design_text ? `<div class="xs muted" style="margin-top:4px">원문 표기: ${esc(s.design_text)}</div>` : ''}</td></tr>
        <tr><th>검증 방식</th><td>${(s.validation || []).length ? s.validation.map(v => `<span class="chip">${esc(L.validation[v])}</span>`).join(' ') : '<em class="unk">미기재</em>'}</td></tr>
        <tr><th>독립성</th><td>${esc(L.independence[s.independence] || '확인 안 됨')}${s.coi ? `<div class="xs muted">이해상충: ${esc(s.coi)}</div>` : ''}${s.funding ? `<div class="xs muted">연구비: ${esc(s.funding)}</div>` : ''}</td></tr>
        <tr><th>기관</th><td>${esc(L.centers[s.centers])}${s.n_centers ? ` (${s.n_centers}개)` : ''}${s.scope ? ` · ${esc(L.scope[s.scope])}` : ''}${s.countries?.length ? ` · ${esc(s.countries.join(', '))}` : ''}</td></tr>
        <tr><th>규모</th><td>${pop || (s.population_text ? esc(s.population_text) : '<em class="unk">미기재</em>')}</td></tr>
        <tr><th>참조표준</th><td>${val(s.reference_standard, { empty: '미기재' })}</td></tr>
        <tr><th>대상 질환·소견</th><td>${(s.conditions || []).length ? esc(s.conditions.join(', ')) : '<em class="unk">미기재</em>'}</td></tr>
        <tr><th>활용 목적</th><td>${val(s.use_case, { empty: '미기재' })}</td></tr>
      </tbody></table>
    </section>

    <section><h3 style="margin-bottom:8px">평가 제품</h3>
      ${(s.products || []).length ? `<ul class="clean stack" style="gap:6px">${s.products.map(pl => `<li class="row"><a href="#/products/${pl.id}"><strong>${esc(DB.P[pl.id]?.name || pl.id)}</strong></a>${pl.version ? `<span class="chip outline">${esc(pl.version)}</span>` : '<span class="xs muted">버전 미기재</span>'}${linkageChip(pl.linkage)}</li>`).join('')}</ul>
      <p class="xs muted" style="margin-top:6px">제품명 확인 = 초록·원문에 제품명 명시 · 연결 추정 = 제조사 논문 목록 등 간접 근거 · 연결 미확인 = 제품명이 확인되지 않음</p>` : '<p class="small muted">특정 제품과 연결하지 않음 (제품명 미공개 또는 여러 제품 익명 비교)</p>'}
    </section>

    <section><div class="row" style="margin-bottom:8px"><h3>결과 지표</h3><span class="label-fact">출처 결과</span></div>
      ${(s.metrics || []).length ? `<table class="t compact"><thead><tr><th>지표</th><th class="num">값</th><th>조건·설명</th></tr></thead><tbody>${s.metrics.map(metricRow).join('')}</tbody></table>` : '<p class="small muted">구조화된 지표 없음 — 요약 참고</p>'}
    </section>

    ${s.analyst_note || s.limitations ? `<section><div class="row" style="margin-bottom:8px"><h3>분석자 해석·한계</h3><span class="label-interp">해석</span></div>
      ${s.analyst_note ? `<p class="small" style="color:var(--text-2)">${esc(s.analyst_note)}${s.kind === 'imported' ? ' <span class="xs muted">(이관 자료의 해석)</span>' : ''}</p>` : ''}
      ${s.limitations ? `<p class="small" style="color:var(--text-2)"><strong>한계:</strong> ${esc(s.limitations)}</p>` : ''}
    </section>` : ''}

    <section class="xs muted">확인 근거: ${esc(s.verification?.basis || '')} · 원문 전체 확인 ${s.verification?.fulltext_checked ? '예' : '아니오'} · 확인일 ${esc(s.verification?.checked || '')}${s.source_list ? ` · 목록 출처: ${esc(s.source_list)}` : ''}${s.derived_from ? ` · 인허가 기록 ${esc(s.derived_from)}에서 생성` : ''} · ID ${esc(s.id)}</section>
  </div>`;
}

export function bindStudyActions(root) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-scmp]');
    if (!b) return;
    const a = toggleIn('cmp:studies', b.dataset.scmp, 5);
    const on = a.includes(b.dataset.scmp);
    b.setAttribute('aria-pressed', on);
    b.innerHTML = `${icon('compare')}${on ? '비교 목록에 있음' : '연구 비교에 추가'}`;
  });
}

export function render(el, { id, crumbs }) {
  const s = DB.S[id];
  if (!s) { crumbs([['#/research', '연구 근거'], ['', '없음']]); el.innerHTML = `<div class="empty"><h3>연구를 찾을 수 없음: ${esc(id)}</h3><a href="#/research">목록으로</a></div>`; return; }
  crumbs([['#/research', '연구 근거'], ['', `${s.authors || s.id} ${s.year || ''}`]]);
  pushRecent('study', id);
  el.innerHTML = `<div style="max-width:860px"><div class="eyebrow">${esc(L.pub_type[s.pub_type] || '')}</div><h1 style="margin-bottom:16px">${esc(s.title)}</h1>${studyDetail(s)}</div>`;
  bindStudyActions(el);
}
