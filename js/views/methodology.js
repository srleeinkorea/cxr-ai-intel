// 방법론·용어
import { DB, L, UNKNOWN } from '../data.js';
import { esc, grade, extLink } from '../ui.js';

export function render(el, { q }) {
  const term = q.get('term');
  const gcount = g => DB.studies.filter(s => s.grade === g).length;
  el.innerHTML = `<div class="detail"><nav class="toc" aria-label="섹션">${[['scope', '범위'], ['grade', '근거 수준 A–E'], ['values', '값 표시 규칙'], ['tax', '분류 기준'], ['compare', '비교 원칙'], ['if', 'Impact Factor'], ['sources', '출처 확인 수준'], ['limits', '한계'], ['glossary', '용어']].map(([k, l]) => `<a href="#/methodology" data-sec="${k}">${l}</a>`).join('')}</nav>
  <div class="prose" style="max-width:none">
    <div class="eyebrow">Methodology</div><h1>방법론·용어</h1>
    <section class="dsec" id="s-scope"><h2>범위와 수집 방법</h2>
      <p>대상: 흉부 X선(CXR) 영상을 입력으로 판독을 돕는 AI 소프트웨어 — 다중소견 검출, 결핵 선별, 응급 트리아지, 폐결절 검출, 정상 판별·자율 판독, 튜브·라인 위치, 정량 측정. CT·초음파 AI, 연구용 공개 모델은 제외.</p>
      <ul class="bul"><li><strong>인허가</strong>: FDA 510(k) DB(openFDA·요약서 PDF 원문), WHO 정책 문서, Global Fund 조달 목록, 식약처·CE 기록(일부 이관·2차 자료)</li>
      <li><strong>연구</strong>: PubMed 검색 후 서지·초록 확인(직접 검증), FDA 요약서 성능 시험, WHO 평가, mailink-ai-spec 저장소 이관(미검증)</li>
      <li><strong>학술지 IF</strong>: JCR 공식 발표 또는 학회 공식 발표만 사용</li></ul>
      <p>확인되지 않은 수치·논문·허가번호·출처는 만들지 않음. 값을 찾지 못하면 비워 두지 않고 상태를 표시함(아래 '값 표시 규칙').</p></section>

    <section class="dsec" id="s-grade"><h2>근거 수준 A–E (자체 기준)</h2>
      <div class="callout warn" style="margin-bottom:16px"><strong>공식 등급이 아님.</strong> GRADE·Oxford CEBM 같은 공인 체계를 그대로 적용한 것이 아니라, 이 플랫폼이 연구 설계·검증 방식·독립성·발표 형태를 기준으로 정한 분류임. 연구의 질(비뚤림 위험)을 평가한 것이 아님.</div>
      <table class="t"><thead><tr><th>수준</th><th>연구 단위 기준</th><th class="num">연구 수</th></tr></thead><tbody>
        <tr><td>${grade('A')}</td><td>동료심사 논문이면서 ① 환자 대상 무작위 대조시험(RCT, 판독자 연구 제외), ② 전향적 다기관 진단정확도 연구(참조표준 명시), ③ 독립 메타분석 중 하나</td><td class="num">${gcount('A')}</td></tr>
        <tr><td>${grade('B')}</td><td>동료심사 논문 또는 국제기구 평가이면서 독립 연구, 다기관 외부 검증, 전향 연구 중 하나</td><td class="num">${gcount('B')}</td></tr>
        <tr><td>${grade('C')}</td><td>단일기관·내부 검증·소규모 판독자 연구, 또는 규제기관 제출 성능 시험(제조사 수행)</td><td class="num">${gcount('C')}</td></tr>
        <tr><td>${grade('D')}</td><td>학회 초록, 프리프린트, 제조사 자료</td><td class="num">${gcount('D')}</td></tr>
        <tr><td>${grade('E')}</td><td>(제품 단위) 평가 가능한 공개 근거 없음</td><td class="num">–</td></tr>
        <tr><td>${grade('미평가')}</td><td>이관 자료로 설계·독립성을 아직 검증하지 않음 — 제품 근거 수준 계산에서 제외</td><td class="num">${gcount('미평가')}</td></tr>
      </tbody></table>
      <p style="margin-top:12px"><strong>제품 근거 수준</strong> = 그 제품과 '제품명 확인' 또는 '연결 추정'으로 연결된 연구 중 가장 높은 수준. '연결 미확인' 연구와 미평가 연구는 제외. 각 제품 화면에 어떤 연구 때문에 그 수준이 되었는지 표시함. 연구 수가 많다고 수준이 올라가지 않음.</p>
      <p class="small">계산 코드: <code>scripts/build.py</code>의 <code>grade()</code> · <code>product_evidence()</code></p></section>

    <section class="dsec" id="s-values"><h2>값 표시 규칙</h2>
      <table class="t"><thead><tr><th>표시</th><th>뜻</th><th>원본 표기</th></tr></thead><tbody>
        <tr><td><em class="unk">공개 자료 미확인</em></td><td>찾아봤지만 공개 자료에서 확인하지 못함 (없다는 뜻은 아님)</td><td><code>@미확인</code> 또는 항목 없음</td></tr>
        <tr><td><em class="unk">미공개</em></td><td>제조사·기관이 공개하지 않는 정보 (예: 가격)</td><td><code>@미공개</code></td></tr>
        <tr><td><em class="unk">추가 확인 필요</em></td><td>자료끼리 상충하거나 불명확해 확인이 더 필요함</td><td><code>@확인필요</code></td></tr>
        <tr><td><em class="unk na">해당 없음</em></td><td>그 제품에 적용되지 않는 항목</td><td><code>@해당없음</code></td></tr>
        <tr><td><em class="unk na">미기재</em></td><td>(연구) 원문·초록에 해당 정보가 적혀 있지 않음</td><td>값 없음</td></tr>
      </tbody></table>
      <p style="margin-top:12px">정렬할 때 미기재 값은 0으로 취급하지 않고 항상 맨 뒤에 둠. 필터에서는 '미기재'를 따로 고를 수 있음. 환자 수와 영상 수는 섞지 않고 따로 관리함.</p></section>

    <section class="dsec" id="s-tax"><h2>분류 기준</h2>
      <h3>연구 설계 (중복 가능)</h3><ul class="bul">${Object.entries(L.design).map(([k, v]) => `<li><strong>${v}</strong> <code>${k}</code></li>`).join('')}</ul>
      <h3>검증 방식</h3><ul class="bul"><li><strong>내부 검증</strong>: 개발 기관·데이터에서 평가</li><li><strong>외부 검증</strong>: 개발에 쓰지 않은 기관·집단 데이터로 평가</li><li><strong>독립 검증</strong>: 제조사와 무관한 연구진이 평가</li><li><strong>실사용 검증</strong>: 실제 진료 흐름에서 연속 환자로 평가</li></ul>
      <h3>독립성</h3><ul class="bul"><li><strong>독립 연구</strong>: 제조사 소속 저자·연구비가 없음이 초록·원문에서 확인됨, 또는 국제기구 주도 평가</li><li><strong>제조사 지원</strong>: 제조사가 연구비·소프트웨어 제공 / <strong>제조사 수행</strong>: 제조사가 직접 수행(FDA 제출 시험 등)</li><li><strong>확인 안 됨</strong>: 초록만으로 판단 불가 — 제조사 연구라는 뜻이 아님</li></ul>
      <h3>제품 연결</h3><ul class="bul"><li><strong>제품명 확인</strong>: 초록·원문에 제품명 명시</li><li><strong>연결 추정</strong>: 제조사 논문 목록, 개발 연구진 등 간접 근거</li><li><strong>연결 미확인</strong>: 제품명이 없음 — 근거 수준 계산에서 제외</li></ul>
      <h3>검증 상태</h3><ul class="bul"><li><strong>직접 검증</strong>: PubMed 서지·초록으로 확인(원문 전체 확인 여부는 따로 표시)</li><li><strong>규제 문서 원문</strong>: FDA 요약서·WHO 문서에서 직접 추출</li><li><strong>이관·미검증</strong>: mailink-ai-spec 저장소(2026-12-14)에서 옮겨 온 자료. 설계 태그는 원본 표기에서 보수적으로만 뽑았고, 원본이 '제목 기준 자동 분류'라고 밝힌 설계는 쓰지 않음</li></ul></section>

    <section class="dsec" id="s-compare"><h2>비교 원칙</h2><ul class="bul">
      <li>연구마다 시험셋, 참조표준(Xpert·CT·전문의 합의 등), 유병률, 임계값, 제품 버전이 다르므로 AUROC·민감도 같은 수치로 제품 순위를 매기지 않음.</li>
      <li>같은 평가 안에서 같은 조건으로 나온 값(예: WHO 2025, Codlin 2021, Qin 2021)만 '직접 비교 가능'으로 표시함.</li>
      <li>비교 표의 '비교 주의'는 항목 정의 자체가 제품마다 달라(사용 목적 범위, 도입 현황 집계 기준 등) 나란히 놓기만 하는 항목임.</li>
      <li>출처 결과(<span class="label-fact">사실</span>)와 분석자 해석(<span class="label-interp">해석</span>), 제조사 주장(<span class="label-vendor">제조사 발표</span>)은 항상 구분해 표시함.</li></ul></section>

    <section class="dsec" id="s-if"><h2>학술지 Impact Factor 표기</h2>
      <p>연구 목록·상세에 학술지 이름과 함께 <strong>JIF 2024</strong>(Clarivate JCR 2025년판, 2025년 6월 발표)를 표시함. Radiology·Radiology: AI는 RSNA가 공식 발표한 JIF 2025도 함께 적음. 집계 사이트의 추정치는 쓰지 않으며, 공식 출처에서 확인하지 못한 학술지는 'IF 확인 필요'로 둠.</p>
      <p>IF는 학술지 단위 지표라 개별 논문의 질을 뜻하지 않음. 근거 수준 계산에 사용하지 않음.</p>
      <table class="t compact"><thead><tr><th>학술지</th><th class="num">JIF 2024</th><th class="num">JIF 2025</th><th>사분위</th></tr></thead><tbody>${DB.journals.slice().sort((a, b) => (b.jif_2024 ?? -1) - (a.jif_2024 ?? -1)).map(j => `<tr><td>${esc(j.name)}</td><td class="num">${j.jif_2024 ?? '<em class="unk na">확인 필요</em>'}</td><td class="num">${j.jif_2025 ?? ''}</td><td>${esc(j.quartile || '')}</td></tr>`).join('')}</tbody></table>
      <p class="xs muted" style="margin-top:8px">출처: ${DB.sources.filter(s => /jif|jcr/.test(s.id)).map(s => extLink(s.url, s.title)).join(' · ')}</p></section>

    <section class="dsec" id="s-sources"><h2>출처 확인 수준</h2><table class="t"><tbody>
      <tr><th style="width:140px">원문 확인</th><td>규제기관·국제기구 원문 문서에서 직접 확인</td></tr>
      <tr><th>목록 확인</th><td>공식 DB·목록에서 확인했으나 상세 문서는 미확인</td></tr>
      <tr><th>2차 자료</th><td>유럽 DB 집계 사이트, 전문 언론 등</td></tr>
      <tr><th>제조사 발표</th><td>보도자료·홈페이지</td></tr>
      <tr><th>이관</th><td>이전 정리 자료(mailink-ai-spec)에서 옮김 — 원문 재확인 필요</td></tr></tbody></table></section>

    <section class="dsec" id="s-limits"><h2>한계</h2><ul class="bul">
      <li>직접 검증 연구는 대부분 초록 기준이며 원문 전체를 보지 않았음(각 연구에 표시).</li>
      <li>식약처 허가, 신의료기술평가, 건강보험 수가 자료는 아직 일부만 확보함.</li>
      <li>제품 정보는 공개 자료 기준이며 제조사 확인을 거치지 않았음.</li>
      <li>의료기기 선택·구매나 임상 판단의 근거로 단독 사용하지 말 것.</li></ul></section>

    <section class="dsec" id="s-glossary"><h2>용어</h2><dl>${DB.glossary.map(g => `<div id="t-${esc(g.term)}" style="padding:10px 12px;border-radius:8px;${term === g.term ? 'background:var(--bg-selected)' : ''}"><dt><strong>${esc(g.term)}</strong> <span class="muted">${esc(g.ko)}</span></dt><dd style="margin:2px 0 0;color:var(--text-2)">${esc(g.def)}</dd></div>`).join('')}</dl></section>
  </div></div>`;
  const links = [...el.querySelectorAll('.toc a')];
  links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); el.querySelector('#s-' + a.dataset.sec).scrollIntoView({ behavior: 'smooth' }); }));
  const io = new IntersectionObserver(ents => { for (const en of ents) if (en.isIntersecting) links.forEach(a => a.classList.toggle('on', 's-' + a.dataset.sec === en.target.id)); }, { rootMargin: '-80px 0px -70% 0px' });
  el.querySelectorAll('.dsec').forEach(s => io.observe(s));
  if (term) setTimeout(() => document.getElementById('t-' + term)?.scrollIntoView({ block: 'center' }), 50);
}
