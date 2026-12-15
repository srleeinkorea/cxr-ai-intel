// 개요(대시보드)
import { DB, L, CATEGORIES } from '../data.js';
import { esc, grade, icon, journalIF, statusChip, store } from '../ui.js';
import { hbar, vstack } from '../charts.js';

export function render(el) {
  const s = DB.stats;
  const P = DB.products, S = DB.studies;
  const catRows = CATEGORIES.map(c => ({ label: c, value: P.filter(p => p.categories.includes(c)).length, href: `#/products?cat=${encodeURIComponent(c)}` }));
  const years = []; for (let y = s.year_range[0]; y <= s.year_range[1]; y++) years.push(y);
  const yearCols = years.map(y => ({ label: String(y).slice(2), href: `#/research?year=${y}`, parts: [
    { name: '직접 검증', cls: 'bar', value: S.filter(x => x.year === y && x.kind === 'curated').length },
    { name: '규제·정책 자료', cls: 'bar2', value: S.filter(x => x.year === y && x.kind === 'regulatory').length },
    { name: '이관·미검증', cls: 'bar3', value: S.filter(x => x.year === y && x.kind === 'imported').length }] }));
  const gradeRows = ['A', 'B', 'C', 'D', 'E'].map(g => ({ label: `${g} · ${L.grade[g]}`, value: P.filter(p => p.evidence.level === g).length, href: `#/products?grade=${g}` }));
  const recent = S.filter(x => x.kind === 'curated').sort((a, b) => (b.year || 0) - (a.year || 0) || b.id.localeCompare(a.id)).slice(0, 6);
  const highlights = S.filter(x => x.grade === 'A');
  const rec = store.get('recent', []).slice(0, 5);

  el.innerHTML = `
  <div class="page-head" style="margin-bottom:32px"><div>
    <div class="eyebrow">Chest X-ray AI · Research & Intelligence</div>
    <h1 style="font-size:var(--fs-3xl);letter-spacing:-.02em">흉부 X선 AI, 근거와 함께 봅니다</h1>
    <p style="font-size:var(--fs-lg)">판독 보조 AI ${s.n_products}개 제품의 인허가·연구·성능 자료를 출처와 확인 수준을 붙여 정리했습니다. 확인되지 않은 값은 비워 두지 않고 '공개 자료 미확인'으로 표시합니다.</p>
  </div><div class="row"><button class="btn primary" onclick="document.getElementById('searchBtn').click()">${icon('search')}전체 검색 <kbd style="background:transparent;color:inherit;border-color:currentColor;opacity:.7">Ctrl K</kbd></button></div></div>

  <div class="kpis">
    <a class="kpi" href="#/products" style="color:inherit;text-decoration:none"><div class="v">${s.n_products}</div><div class="l">제품</div><div class="s">FDA 510(k) 보유 ${s.n_products_fda}개</div></a>
    <a class="kpi" href="#/research" style="color:inherit;text-decoration:none"><div class="v">${s.n_studies}</div><div class="l">연구·평가 자료</div><div class="s">직접 검증 ${s.n_studies_curated} · 이관 ${s.n_studies_imported} · 규제 ${s.n_studies_regulatory}</div></a>
    <a class="kpi" href="#/research?indep=independent" style="color:inherit;text-decoration:none"><div class="v">${s.n_independent}</div><div class="l">독립 연구</div><div class="s">제조사와 무관한 연구</div></a>
    <a class="kpi" href="#/regulatory" style="color:inherit;text-decoration:none"><div class="v">${s.n_regulatory}</div><div class="l">인허가·평가 기록</div><div class="s">FDA ${s.n_fda}건 원문 대조</div></a>
    <a class="kpi" href="#/regulatory?tab=WHO" style="color:inherit;text-decoration:none"><div class="v">${s.n_products_who2025_met}</div><div class="l">WHO 2025 기준 충족</div><div class="s">결핵 CAD 8종 평가 중</div></a>
    <a class="kpi" href="#/quality" style="color:inherit;text-decoration:none"><div class="v">${s.avg_completeness}%</div><div class="l">평균 정보 완성도</div><div class="s">품질 이슈 ${s.n_issues}건 (높음 ${s.n_issues_high})</div></a>
  </div>

  <div class="grid g2 section">
    <div class="card pad-lg"><div class="section-head"><h3>범주별 제품</h3><a class="small" href="#/products?group=cat">전체 보기</a></div>${hbar(catRows, { labelW: 140 })}<p class="xs muted" style="margin-top:8px">한 제품이 여러 범주에 속할 수 있음</p></div>
    <div class="card pad-lg"><div class="section-head"><h3>연도별 연구·평가 자료</h3><a class="small" href="#/research?group=year">전체 보기</a></div>${vstack(yearCols, { legend: [{ name: '직접 검증', var: '--chart-1' }, { name: '규제·정책 자료', var: '--chart-2' }, { name: '이관·미검증', var: '--chart-3' }] })}</div>
  </div>

  <div class="grid g2 section" style="margin-top:16px">
    <div class="card pad-lg"><div class="section-head"><h3>제품별 최고 근거 수준</h3><a class="small" href="#/methodology">기준</a></div>${hbar(gradeRows, { labelW: 140 })}<p class="xs muted" style="margin-top:8px">자체 기준이며 공식 평가가 아님. 연결 미확인 연구와 이관 자료는 제외하고 계산</p></div>
    <div class="card pad-lg"><div class="section-head"><h3>근거 수준 A 연구</h3><a class="small" href="#/research?grade=A">${highlights.length}건</a></div>
      <ul class="clean stack" style="gap:10px">${highlights.map(x => `<li class="row" style="flex-wrap:nowrap;align-items:flex-start">${grade(x.grade)}<div style="min-width:0"><a href="#/research/${x.id}" class="small cell-title clamp2">${esc(x.title)}</a><div class="xs muted">${esc(x.authors || '')} ${x.year || ''} · ${journalIF(x, { short: true })} · ${esc(x.grade_reason)}</div></div></li>`).join('')}</ul></div>
  </div>

  <section class="section"><div class="section-head"><h2>최근 직접 검증한 연구</h2><a class="small" href="#/research?kind=curated">더 보기</a></div>
    <div class="cards">${recent.map(x => `<article class="card hover stack" style="gap:6px"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">${grade(x.grade)}<a class="cell-title small" href="#/research/${x.id}">${esc(x.title)}</a></div><div class="xs muted">${esc(x.authors || '')} ${x.year || ''} · ${journalIF(x, { short: true })}</div><p class="small clamp2" style="margin:0;color:var(--text-2)">${esc(x.summary_brief || '')}</p></article>`).join('')}</div>
  </section>

  <div class="grid g2 section">
    <div class="callout"><strong>이 자료를 읽는 법.</strong> 제품 간 성능 수치는 시험셋·참조표준·유병률·버전이 달라 대부분 직접 비교할 수 없습니다. 같은 조건의 비교는 WHO 2025 평가 등 일부뿐이며, 화면에 '직접 비교 가능'으로 표시합니다. 근거 수준 A–E는 이 플랫폼이 정한 기준입니다.</div>
    <div class="card"><h3 style="margin-bottom:8px">최근 본 항목</h3>${rec.length ? `<ul class="clean stack" style="gap:4px">${rec.map(r => r.type === 'product' && DB.P[r.id] ? `<li class="small"><span class="chip outline">제품</span> <a href="#/products/${r.id}">${esc(DB.P[r.id].name)}</a></li>` : DB.S[r.id] ? `<li class="small"><span class="chip outline">연구</span> <a href="#/research/${r.id}">${esc(DB.S[r.id].title.slice(0, 70))}</a></li>` : '').join('')}</ul>` : '<p class="small muted">아직 없음</p>'}</div>
  </div>
  <p class="xs muted section" style="margin-top:32px">데이터 기준일 ${esc(DB.generated)} · 출처 ${DB.sources.length}건 · 학술지 ${DB.journals.length}종 (IF 확인 ${s.n_journals_if}종) · <a href="#/updates">변경 이력</a></p>`;
}
