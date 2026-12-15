// 인사이트: 사실(데이터에서 바로 계산)과 분석자 해석을 분리해서 보여줌. 점수·순위는 만들지 않음
import { DB, L } from '../data.js';
import { esc, productLink, grade } from '../ui.js';
import { hbar } from '../charts.js';

const fact = '<span class="label-fact">사실</span>';
const interp = '<span class="label-interp">분석자 해석</span>';

export function render(el) {
  const S = DB.studies.filter(s => s.kind !== 'imported');
  const P = DB.products;
  const linked = (p, f) => (DB.studiesByProduct[p.id] || []).filter(s => s.kind !== 'imported' && (s.products.find(x => x.id === p.id)?.linkage !== 'unconfirmed') && f(s)).length;
  const cols = [
    ['동료심사', s => s.pub_type === 'peer_reviewed'], ['독립', s => s.independence === 'independent'], ['외부 검증', s => s.validation?.includes('external')],
    ['다기관', s => s.centers === 'multi'], ['전향', s => s.design?.includes('prospective')], ['RCT', s => s.design?.includes('rct')], ['메타분석', s => s.design?.includes('meta_analysis')], ['규제 제출', s => s.pub_type === 'regulatory'],
  ];
  const rowsP = P.map(p => ({ p, v: cols.map(([, f]) => linked(p, f)) })).sort((a, b) => b.v.reduce((x, y) => x + y, 0) - a.v.reduce((x, y) => x + y, 0));
  const designRows = Object.keys(L.design).map(d => ({ label: L.design[d], value: S.filter(s => s.design?.includes(d)).length, href: `#/research?kind=curated|regulatory&design=${d}` }));
  const indepRows = Object.keys(L.independence).map(k => ({ label: L.independence[k], value: S.filter(s => (s.independence || 'unknown') === k).length, href: `#/research?kind=curated|regulatory&indep=${k}` }));
  const noIndep = P.filter(p => linked(p, s => s.independence === 'independent') === 0);
  const onlyReg = P.filter(p => { const ss = (DB.studiesByProduct[p.id] || []).filter(s => s.kind !== 'imported'); return ss.length && ss.every(s => s.kind === 'regulatory'); });
  const tb = S.filter(s => s.use_case === '결핵 선별');
  const tbInd = tb.filter(s => s.independence === 'independent').length;
  const multi = S.filter(s => s.use_case === '다중소견 검출');
  const multiInd = multi.filter(s => s.independence === 'independent').length;
  const rct = S.filter(s => s.design?.includes('rct') && !s.design?.includes('reader_study'));
  const kr = P.filter(p => p.country === '대한민국');
  const verMismatch = DB.issues.filter(i => i.kind === '제품 버전 불일치');
  const unconf = DB.issues.filter(i => i.kind === '제품 연결 확인');

  el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Insights</div><h1>인사이트</h1><p>${fact} 표시는 데이터에서 바로 계산한 값, ${interp} 표시는 그 사실을 바탕으로 한 분석자의 해석입니다. 제품 점수나 순위는 만들지 않습니다. 이관·미검증 연구는 이 페이지 계산에서 제외했습니다 (직접 검증 ${S.filter(s => s.kind === 'curated').length}건 + 규제·정책 자료 ${S.filter(s => s.kind === 'regulatory').length}건 기준).</p></div></div>

  <section class="grid g2">
    <div class="card pad-lg"><div class="row" style="margin-bottom:8px"><h3>연구 설계 분포</h3>${fact}</div>${hbar(designRows, { labelW: 150 })}<p class="xs muted">한 연구가 여러 설계에 해당할 수 있음. 막대를 누르면 해당 연구 목록</p></div>
    <div class="card pad-lg"><div class="row" style="margin-bottom:8px"><h3>연구 독립성</h3>${fact}</div>${hbar(indepRows, { labelW: 150 })}<p class="xs muted">'확인 안 됨'은 초록에서 제조사 관여 여부를 확인하지 못한 경우 (제조사 연구라는 뜻이 아님)</p></div>
  </section>

  <section class="section"><div class="section-head"><div class="row"><h2>제품별 근거 구성</h2>${fact}</div><p>숫자 = 해당 유형 연구 수 (연결 미확인 제외)</p></div>
    <div class="table-wrap"><table class="t compact matrix"><thead><tr><th class="first" style="text-align:left">제품</th><th>근거 수준</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>
    ${rowsP.map(({ p, v }) => `<tr><td class="first" style="text-align:left">${productLink(p.id)}</td><td>${grade(p.evidence.level)}</td>${v.map(n => `<td>${n ? `<span class="cell" style="background:color-mix(in srgb, var(--chart-1) ${Math.min(14 + n * 12, 70)}%, transparent);color:${n > 3 ? 'var(--text-inverse)' : 'var(--text)'}">${n}</span>` : '<span class="muted">·</span>'}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div></section>

  <section class="section"><h2 style="margin-bottom:16px">관찰</h2><div class="stack" style="gap:16px">
    ${obs('결핵 선별 분야는 독립 비교 근거가 상대적으로 많음',
      `결핵 선별 연구 ${tb.length}건 중 독립 연구 ${tbInd}건. 다중소견 검출 연구 ${multi.length}건 중 독립 연구 ${multiInd}건. WHO 2025 평가는 8개 제품을 같은 데이터셋으로 평가함.`,
      '결핵 분야는 WHO·Stop TB·FIND 같은 국제기구가 독립 평가를 주도해 제품 간 비교 가능한 자료가 쌓였음. 다중소견·트리아지 제품은 제조사 제출 자료와 단일 제품 연구가 중심이라 제품 간 비교 근거가 부족함.',
      '#/research?kind=curated|regulatory&use=결핵 선별')}
    ${obs('환자 대상 무작위 대조시험(RCT)은 소수',
      `판독자 연구를 제외한 RCT ${rct.length}건: ${rct.map(s => `<a href="#/research/${s.id}">${esc(s.authors)} ${s.year}</a>`).join(', ')}. 응급실 RCT는 전공의 판독 민감도에 차이가 없었고, 건강검진 RCT는 조치가 필요한 결절 검출률이 높았음.`,
      'AI 보조 효과는 사용 환경(응급실 전공의 판독 vs 검진 판독)과 결과 지표에 따라 다르게 나타날 수 있음. 한두 건의 RCT로 일반화하기 어렵고, 환자 결과(진단 지연·생존)까지 본 연구는 확인되지 않음.',
      '#/research?design=rct')}
    ${obs(`독립 연구가 연결되지 않은 제품 ${noIndep.length}개`,
      noIndep.map(p => productLink(p.id)).join(', '),
      '독립 연구가 없다고 성능이 낮다는 뜻은 아님. 다만 구매·도입 검토 시 제조사 자료 외에 현장 검증(파일럿)이 필요한 제품군으로 볼 수 있음.',
      '#/products')}
    ${obs(`공개 근거가 규제 제출 자료뿐인 제품 ${onlyReg.length}개`,
      onlyReg.map(p => productLink(p.id)).join(', ') || '없음',
      'FDA 510(k) 요약서의 단독 성능 시험은 제조사가 수행한 후향 자료라, 실제 임상 환경 성능은 별도 확인이 필요함.',
      '#/research?kind=regulatory')}
    ${obs('연구에서 평가한 버전과 현재 버전이 다른 경우가 많음',
      `버전 불일치로 표시된 연구 ${verMismatch.length}건. 버전을 아예 밝히지 않은 연구도 많음. 같은 제품의 신·구 버전 비교에서 임계값을 다시 맞추지 않으면 성능이 오히려 낮게 나온 사례가 있음(<a href="#/research/S032">S032</a>).`,
      '오래된 버전의 연구 결과를 현재 제품 성능으로 그대로 읽으면 안 됨. 도입 시 현재 버전 기준 자료와 임계값 설정 근거를 요청할 필요가 있음.',
      '#/quality')}
    ${obs(`국내 제조사 제품 ${kr.length}개`,
      kr.map(p => `${productLink(p.id)} (${p.authorities.join(', ') || '기록 없음'})`).join(', '),
      '국내 제품도 해외 인허가(FDA·CE)와 국제기구 평가를 통해 근거를 쌓는 흐름. WHO 2025 평가에서는 Lunit이 기준을 충족했고 JLK는 미달이었음. 국내 신의료기술평가·건강보험 수가 자료는 아직 충분히 수집하지 못함.',
      '#/products?country=대한민국')}
    ${obs('제품명이 초록에 나오지 않는 연구가 있음',
      `제품 연결 미확인 ${unconf.length}건. 이 연구들은 제품 근거 수준 계산에서 제외함.`,
      '원문 확인으로 제품명이 확인되면 근거 수준이 바뀔 수 있음 (데이터 품질 페이지에서 추적).',
      '#/research?link=unconfirmed')}
  </div></section>`;
}

function obs(title, factHtml, interpText, href) {
  return `<article class="card pad-lg"><h3 style="margin-bottom:12px">${esc(title)}</h3>
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start;margin-bottom:10px">${fact}<p class="small" style="margin:0">${factHtml}</p></div>
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start">${interp}<p class="small" style="margin:0;color:var(--text-2)">${esc(interpText)}</p></div>
    ${href ? `<div style="margin-top:12px"><a class="small" href="${href}">관련 자료 보기 →</a></div>` : ''}</article>`;
}
