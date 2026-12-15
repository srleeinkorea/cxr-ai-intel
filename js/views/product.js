// 제품 상세 — 10개 섹션 + 고정 섹션 내비게이션
import { DB, L, metricValue } from '../data.js';
import { esc, val, grade, favBtn, icon, extLink, journalIF, linkageChip, statusChip, pushRecent, store, toggleIn, productLink } from '../ui.js';

const SECTIONS = [['overview', '개요'], ['use', '사용 목적·대상'], ['tech', '기술 사양'], ['versions', '버전'], ['reg', '인허가·평가'], ['evidence', '연구 근거'], ['perf', '공개 성능 수치'], ['market', '시장·경쟁'], ['sw', '강점·한계'], ['src', '출처·이력·품질']];

const authOrder = ['MFDS', '신의료기술평가', '건강보험', 'FDA', 'CE', 'WHO', 'Global Fund', 'NMPA'];

export function render(el, { id, crumbs }) {
  const p = DB.P[id];
  if (!p) { crumbs([['#/products', '제품 데이터베이스'], ['', '없음']]); el.innerHTML = `<div class="empty"><h3>제품을 찾을 수 없음: ${esc(id)}</h3><a href="#/products">목록으로</a></div>`; return; }
  crumbs([['#/products', '제품 데이터베이스'], ['', p.name]]);
  pushRecent('product', id);
  const regs = (DB.regByProduct[id] || []).slice().sort((a, b) => (authOrder.indexOf(a.authority) + 1 || 99) - (authOrder.indexOf(b.authority) + 1 || 99) || String(b.date || '').localeCompare(String(a.date || '')));
  const studies = (DB.studiesByProduct[id] || []).slice().sort((a, b) => ({ A: 5, B: 4, C: 3, D: 2, E: 1 }[b.grade] || 0) - ({ A: 5, B: 4, C: 3, D: 2, E: 1 }[a.grade] || 0) || (b.year || 0) - (a.year || 0));
  const issues = DB.issues.filter(i => i.target === `product:${id}`);
  const t = p.technical || {};
  const inCmp = store.get('cmp:products', []).includes(id);
  const lk = s => (s.products.find(x => x.id === id) || {});

  const regRow = r => `<tr>
      <td><strong>${esc(r.authority)}</strong><div class="xs muted">${esc(r.pathway)}</div></td>
      <td>${r.authority === 'FDA' ? extLink(r.db_url, r.id) : esc(r.number || r.listed_name || r.id)}${r.listed_name && r.authority === 'FDA' ? `<div class="xs muted">${esc(r.listed_name)}</div>` : ''}${r.product_code ? `<div class="xs muted">제품코드 ${esc(r.product_code)}</div>` : ''}</td>
      <td>${val(r.date, { empty: '미기재' })}</td>
      <td><span class="chip ${/충족|허가|기재|인증/.test(r.status) && !/미달/.test(r.status) ? 'pos' : /미달/.test(r.status) ? 'warn' : ''}">${esc(r.status)}</span></td>
      <td class="small">${val(r.scope, { empty: '' })}</td>
      <td><span class="chip ${r.basis === '원문 확인' ? 'pos' : r.basis === '목록 확인' ? 'info' : 'warn'}" title="근거 확인 수준">${esc(r.basis)}</span> ${r.source_url ? extLink(r.source_url, '출처') : r.source && r.authority === 'FDA' ? extLink(r.source, '요약서 PDF') : ''}</td></tr>`;
  const fdaPerf = regs.filter(r => r.performance?.metrics?.length || r.performance?.reader_study);
  const mfds = regs.filter(r => r.authority === 'MFDS');
  const hta = regs.filter(r => r.authority === '신의료기술평가');
  const ins = regs.filter(r => r.authority === '건강보험');

  el.innerHTML = `
  <div class="hero">
    <div style="min-width:0;flex:1">
      <div class="eyebrow">${esc(p.categories.join(' · '))}</div>
      <h1>${esc(p.name)}</h1>
      <div class="sub">${esc(p.vendor)}${p.vendor_en ? ` (${esc(p.vendor_en)})` : ''} · ${esc(p.country)}</div>
    </div>
    <div class="row no-print">
      ${favBtn('product', id)}
      <button class="btn" data-addcmp aria-pressed="${inCmp}">${icon('compare')}${inCmp ? '비교 목록에 있음' : '비교에 추가'}</button>
      <button class="btn" data-copy="url">${icon('link')}링크</button>
      <button class="btn" data-print>${icon('print')}인쇄·PDF</button>
    </div>
  </div>
  <div class="detail">
    <nav class="toc" aria-label="섹션">${SECTIONS.map(([k, l]) => `<a href="#/products/${id}" data-sec="${k}">${l}</a>`).join('')}</nav>
    <div style="min-width:0">

    <section class="dsec" id="s-overview"><h2>개요</h2>
      <p style="font-size:var(--fs-lg);color:var(--text-2)">${esc(p.summary)}</p>
      <dl class="facts">
        <div><dt>근거 수준 (자체 기준)</dt><dd class="row">${grade(p.evidence.level)} <span class="small">${esc(L.grade[p.evidence.level])}</span></dd></div>
        <div><dt>연결 연구</dt><dd>${p.evidence.n_total}건 <span class="xs muted">(독립 ${p.evidence.n_independent} · 동료심사 ${p.evidence.n_peer})</span></dd></div>
        <div><dt>인허가·평가 기관</dt><dd>${p.authorities.length ? esc(p.authorities.join(', ')) : '<em class="unk">기록 없음</em>'}</dd></div>
        <div><dt>WHO 2025 결핵 CAD</dt><dd>${p.who_2025 ? esc(p.who_2025) : '<span class="muted">평가 대상 아님</span>'}</dd></div>
        <div><dt>정보 완성도</dt><dd>${p.completeness}%</dd></div>
        <div><dt>검증 상태 · 최종 확인</dt><dd>${esc(p.meta.status)} · ${esc(p.meta.last_checked)}</dd></div>
      </dl>
      <p class="xs muted" style="margin-top:8px">근거 수준 사유: ${esc(p.evidence.basis)}. <a href="#/methodology">기준 보기</a></p>
      ${p.key_features?.length ? `<h3 style="margin:24px 0 8px">주요 기능</h3><ul class="bul">${p.key_features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      ${p.findings?.length ? `<h3 style="margin:24px 0 8px">검출 소견</h3><div class="chips">${p.findings.map(f => `<a class="chip" href="#/products?finding=${encodeURIComponent(f)}">${esc(f)}</a>`).join('')}</div>` : ''}
    </section>

    <section class="dsec" id="s-use"><h2>사용 목적·대상</h2>
      <table class="t kv"><tbody>
        <tr><th>사용 목적</th><td>${val(p.intended_use?.text)}${p.intended_use?.basis ? `<div class="xs muted" style="margin-top:4px">근거: ${esc(p.intended_use.basis)} ${p.intended_use.source?.startsWith('http') ? extLink(p.intended_use.source, '원문') : ''}</div>` : ''}</td></tr>
        <tr><th>사용자</th><td>${val(p.users)}</td></tr>
        <tr><th>대상 환자</th><td>${val(p.population)}</td></tr>
        <tr><th>웹사이트</th><td>${p.website?.startsWith?.('http') ? extLink(p.website) : val(p.website)}</td></tr>
      </tbody></table>
    </section>

    <section class="dsec" id="s-tech"><h2>기술 사양</h2>
      <table class="t kv"><tbody>
        ${[['input', '입력'], ['output', '출력'], ['integration', '연동 (PACS·RIS·EMR)'], ['deployment', '운영 환경 (클라우드·온프레미스)'], ['processing_time', '처리 시간'], ['requirements', '시스템 요구사항'], ['limitations', '기술적 제한사항']].map(([k, l]) => `<tr><th>${l}</th><td>${val(t[k])}</td></tr>`).join('')}
      </tbody></table>
      <p class="xs muted" style="margin-top:8px">표시 규칙: '공개 자료 미확인' = 찾지 못함 · '미공개' = 제조사가 공개하지 않음 · '추가 확인 필요' = 자료가 상충하거나 불명확 · '해당 없음'</p>
    </section>

    <section class="dsec" id="s-versions"><h2>버전</h2>
      ${p.versions?.length ? `<table class="t"><thead><tr><th>버전·품목</th><th>구분</th><th>비고</th></tr></thead><tbody>${p.versions.map(v => `<tr><td><strong>${esc(v.label)}</strong></td><td><span class="chip ${v.status === 'current' ? 'pos' : v.status === 'evaluated' ? 'info' : ''}">${{ current: '현재', previous: '이전', evaluated: '평가 대상' }[v.status]}</span></td><td class="small">${esc(v.note || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">버전 정보 공개 자료 미확인</p>'}
      <p class="xs muted" style="margin-top:8px">연구에서 평가한 버전이 현재 버전과 다르면 연구 목록에 버전이 함께 표시됨. 버전이 바뀌면 임계값과 성능이 달라질 수 있음(예: S032 Lunit 신·구 버전 비교).</p>
    </section>

    <section class="dsec" id="s-reg"><h2>인허가·평가</h2>
      ${regs.length ? `<div class="table-wrap auto"><table class="t"><thead><tr><th>기관·경로</th><th>번호·품목</th><th>일자</th><th>상태</th><th>범위</th><th>근거</th></tr></thead><tbody>${regs.map(regRow).join('')}</tbody></table></div>` : '<div class="callout warn">등록된 인허가·평가 기록 없음 — 공개 자료 미확인</div>'}
      <div class="grid g3" style="margin-top:16px">
        <div class="card"><div class="small muted">식약처(MFDS) 허가</div><div style="margin-top:4px">${mfds.length ? mfds.map(r => esc(r.number || r.id)).join(', ') : p.country === '대한민국' ? '<em class="unk">기록 없음 (확인 필요)</em>' : '<em class="unk">공개 자료 미확인</em>'}</div></div>
        <div class="card"><div class="small muted">신의료기술평가</div><div style="margin-top:4px">${hta.length ? hta.map(r => `${esc(r.pathway)} · ${esc(r.status)}`).join('<br>') : '<em class="unk">공개 자료 미확인</em>'}</div></div>
        <div class="card"><div class="small muted">건강보험 수가</div><div style="margin-top:4px">${ins.length ? ins.map(r => esc(r.status)).join(', ') : '<em class="unk">공개 자료 미확인</em>'}</div></div>
      </div>
      <p class="xs muted" style="margin-top:8px">의료기기 허가, 신의료기술평가, 건강보험 수가는 서로 다른 절차라 따로 표시함.</p>
    </section>

    <section class="dsec" id="s-evidence"><h2>연구 근거 <span class="muted small">${studies.length}건</span></h2>
      ${studies.length ? `<div class="row" style="margin-bottom:12px"><a class="btn sm" href="#/research?product=${id}">연구 탐색기에서 필터해 보기 ${icon('ext')}</a></div>
      <div class="table-wrap auto"><table class="t"><thead><tr><th>근거</th><th>연구</th><th>설계</th><th class="num">규모</th><th>제품 연결</th></tr></thead><tbody>${studies.map(s => `<tr>
        <td>${grade(s.grade, s.grade_reason)}</td>
        <td><a class="cell-title" href="#/research/${s.id}">${esc(s.title)}</a><div class="xs muted">${esc(s.authors || '')} ${s.year || ''} · ${journalIF(s, { short: true })} ${statusChip(s)}</div></td>
        <td class="small">${(s.design || []).map(d => esc(L.design[d])).join(', ') || '<em class="unk">미기재</em>'}</td>
        <td class="num small">${s.n_patients ? `${s.n_patients.toLocaleString()}명` : s.n_images ? `${s.n_images.toLocaleString()}장` : '<em class="unk na">미기재</em>'}</td>
        <td>${linkageChip(lk(s).linkage)}${lk(s).version ? `<div class="xs muted">${esc(lk(s).version)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="callout warn">연결된 공개 연구 없음</div>'}
    </section>

    <section class="dsec" id="s-perf"><h2>공개 성능 수치</h2>
      <div class="callout" style="margin-bottom:16px"><strong>직접 비교 주의.</strong> 아래 수치는 시험셋·참조표준·유병률·버전이 서로 달라 제품 간 순위 비교에 쓸 수 없음. 같은 평가 안의 수치(예: WHO 2025)만 같은 조건임.</div>
      ${fdaPerf.length ? fdaPerf.map(r => `<div class="card" style="margin-bottom:12px">
        <div class="row" style="justify-content:space-between"><strong>${esc(r.authority)} ${esc(r.number || r.id)} · ${esc(r.listed_name || '')}</strong><span class="xs muted">${esc(r.date || '')} ${r.source_url ? extLink(r.source_url, '출처') : r.source ? extLink(r.source, '요약서') : ''}</span></div>
        ${r.performance.test_set ? `<div class="small muted" style="margin:4px 0 8px">시험셋: ${esc(r.performance.test_set)}${r.performance.reference_standard ? ` · 참조표준: ${esc(r.performance.reference_standard)}` : ''}</div>` : ''}
        ${r.performance.metrics?.length ? `<table class="t compact"><thead><tr><th>소견</th>${['AUC', 'pAUC', 'sens', 'spec', 'spec_at_90sens'].filter(k => r.performance.metrics.some(m => m[k] != null)).map(k => `<th class="num">${{ AUC: 'AUROC', pAUC: 'pAUC', sens: '민감도(%)', spec: '특이도(%)', spec_at_90sens: '특이도@민감도90%' }[k]}</th>`).join('')}</tr></thead><tbody>
          ${r.performance.metrics.map(m => `<tr><td>${esc(m.finding)}</td>${['AUC', 'pAUC', 'sens', 'spec', 'spec_at_90sens'].filter(k => r.performance.metrics.some(x => x[k] != null)).map(k => `<td class="num">${m[k] ?? '<em class="unk na">–</em>'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
        ${r.performance.reader_study ? `<p class="small" style="margin:8px 0 0"><strong>판독자 연구:</strong> ${esc(r.performance.reader_study)}</p>` : ''}
        ${r.performance.note ? `<p class="xs muted" style="margin:6px 0 0">비고: ${esc(r.performance.note)}</p>` : ''}
      </div>`).join('') : '<p class="muted">규제 문서·국제기구 평가의 구조화된 성능 수치 없음. 연구별 수치는 연구 근거에서 확인.</p>'}
    </section>

    <section class="dsec" id="s-market"><h2>시장·경쟁</h2>
      <table class="t kv"><tbody>
        <tr><th>출시</th><td>${val(p.market?.launch)}</td></tr>
        <tr><th>도입 현황</th><td>${val(p.market?.adoption)}</td></tr>
        <tr><th>사업 모델·가격</th><td>${val(p.market?.business_model)}</td></tr>
        <tr><th>차별점 <span class="label-interp">해석</span></th><td>${val(p.market?.differentiators)}</td></tr>
        <tr><th>경쟁 제품</th><td>${p.market?.competitors?.length ? p.market.competitors.map(c => productLink(c)).join(', ') + ` <a class="btn sm" style="margin-left:8px" href="#/compare?ids=${[id, ...p.market.competitors.slice(0, 3)].join(',')}">함께 비교</a>` : val(null)}</td></tr>
      </tbody></table>
    </section>

    <section class="dsec" id="s-sw"><h2>강점·한계</h2>
      <div class="grid g2">
        <div class="card"><div class="row" style="margin-bottom:8px"><strong>강점</strong><span class="label-interp">분석자 해석</span></div>${p.strengths?.length ? `<ul class="bul">${p.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '<p class="muted small">정리된 내용 없음</p>'}</div>
        <div class="card"><div class="row" style="margin-bottom:8px"><strong>한계·주의</strong><span class="label-interp">분석자 해석</span></div>${p.limitations?.length ? `<ul class="bul">${p.limitations.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '<p class="muted small">정리된 내용 없음</p>'}</div>
      </div>
      ${p.claims?.length ? `<h3 style="margin:24px 0 8px">제조사 발표·언론 보도</h3><p class="xs muted">독립적으로 확인되지 않은 주장. 규제기관·학술 자료와 구분해서 읽어야 함.</p><ul class="clean stack" style="gap:8px">${p.claims.map(c => `<li class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="label-vendor" style="flex:none">${esc(c.type)}</span><span class="small">${esc(c.text)} ${c.source ? extLink(c.source, '출처') : ''}</span></li>`).join('')}</ul>` : ''}
    </section>

    <section class="dsec" id="s-src"><h2>출처·이력·품질</h2>
      <h3 style="margin-bottom:8px">출처</h3>
      <ul class="bul small">${[...new Set([p.intended_use?.source, ...(p.sources || [])].filter(u => u?.startsWith?.('http')))].map(u => `<li>${extLink(u)}</li>`).join('') || '<li class="muted">없음</li>'}</ul>
      <h3 style="margin:24px 0 8px">변경 이력</h3>
      <ul class="clean timeline">${(p.history || []).map(h => `<li><div class="small"><strong>${esc(h.date)}</strong> · ${esc(h.change)}</div><div class="xs muted">${esc(h.reason || '')} ${h.source ? extLink(h.source, '근거') : ''}</div></li>`).join('')}</ul>
      <h3 style="margin:24px 0 8px">추가 조사 필요 · 품질 이슈 <span class="muted small">${issues.length}</span></h3>
      ${issues.length ? `<ul class="clean stack" style="gap:6px">${issues.map(i => `<li class="row small" style="flex-wrap:nowrap"><span class="dot ${i.severity === 'high' ? 'neg' : i.severity === 'medium' ? 'warn' : 'info'}"></span><span class="chip outline">${esc(i.kind)}</span><span>${esc(i.message)}</span></li>`).join('')}</ul>` : '<p class="muted small">없음</p>'}
      <p class="xs muted" style="margin-top:16px">등록 ${esc(p.meta.registered)} · 최종 확인 ${esc(p.meta.last_checked)} · 최종 수정 ${esc(p.meta.last_modified || p.meta.last_checked)} · 원본 <code>data/products/${esc(id)}.yaml</code></p>
    </section>
    </div>
  </div>`;

  // sticky TOC + active section
  const links = [...el.querySelectorAll('.toc a')];
  links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); el.querySelector('#s-' + a.dataset.sec).scrollIntoView({ behavior: 'smooth' }); }));
  const io = new IntersectionObserver(ents => {
    for (const en of ents) if (en.isIntersecting) links.forEach(a => a.classList.toggle('on', 's-' + a.dataset.sec === en.target.id));
  }, { rootMargin: '-80px 0px -70% 0px' });
  el.querySelectorAll('.dsec').forEach(s => io.observe(s));
  el.querySelector('[data-addcmp]').onclick = e => {
    const a = toggleIn('cmp:products', id, 5);
    const on = a.includes(id);
    e.currentTarget.setAttribute('aria-pressed', on);
    e.currentTarget.innerHTML = `${icon('compare')}${on ? '비교 목록에 있음' : '비교에 추가'}`;
  };
}
