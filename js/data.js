// 데이터 로딩·색인·라벨. 모든 값은 data/db.json(빌드 산출물)에서 옴
export const DB = { ready: false };

export const L = {
  design: { prospective: '전향', retrospective: '후향', rct: '무작위 대조시험(RCT)', diagnostic_accuracy: '진단정확도', reader_study: '판독자 연구(MRMC)', real_world: '실사용(Real-world)', systematic_review: '체계적 문헌고찰', meta_analysis: '메타분석' },
  validation: { internal: '내부 검증', external: '외부 검증', independent: '독립 검증', real_world: '실사용 검증' },
  independence: { independent: '독립 연구', vendor_funded: '제조사 지원', vendor_conducted: '제조사 수행', unknown: '확인 안 됨' },
  pub_type: { peer_reviewed: '동료심사 논문', conference: '학회 발표', preprint: '프리프린트', regulatory: '규제 제출 자료', guideline: '국제기구 정책·평가', vendor: '제조사 자료', trial_registry: '임상시험 등록' },
  centers: { single: '단일기관', multi: '다기관', unknown: '미기재' },
  scope: { domestic: '국내', foreign: '해외', multinational: '다국가' },
  linkage: { confirmed: '제품명 확인', likely: '연결 추정', unconfirmed: '연결 미확인' },
  verification: { curated: '직접 검증(초록·원문)', imported: '이관·미검증', regulatory: '규제 문서 원문' },
  metric: { AUROC: 'AUROC', Sensitivity: '민감도', Specificity: '특이도', PPV: 'PPV', NPV: 'NPV', Accuracy: '정확도', F1: 'F1', ReadingTime: '판독 시간', AidedPerformance: '판독 보조 효과', ClinicalOutcome: '임상 결과', Other: '기타 지표' },
  grade: { A: '높음', B: '중간 이상', C: '중간', D: '제한적', E: '공개 근거 없음', '미평가': '미평가' },
  status: { completed: '완료', ongoing: '진행 중', planned: '계획' },
};
export const UNKNOWN = { '@미확인': '공개 자료 미확인', '@미공개': '미공개', '@해당없음': '해당 없음', '@확인필요': '추가 확인 필요' };
export const CATEGORIES = ['다중소견 검출', '결핵 선별', '응급 트리아지', '폐결절 검출', '정상 판별·자율 판독', '튜브·라인 위치', '정량 측정'];

export async function loadDB() {
  const res = await fetch('data/db.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`data/db.json ${res.status}`);
  const d = await res.json();
  Object.assign(DB, d);
  DB.P = Object.fromEntries(d.products.map(p => [p.id, p]));
  DB.J = Object.fromEntries(d.journals.map(j => [j.id, j]));
  DB.S = Object.fromEntries(d.studies.map(s => [s.id, s]));
  DB.R = Object.fromEntries(d.regulatory.map(r => [r.id, r]));
  DB.regByProduct = group(d.regulatory, r => r.product);
  DB.studiesByProduct = {};
  for (const s of d.studies) {
    s.kind = s.imported ? 'imported' : s.id.startsWith('R-') ? 'regulatory' : 'curated';
    s.productIds = (s.products || []).map(x => x.id);
    s.centers = s.setting?.centers || 'unknown';
    s.scope = s.setting?.scope;
    s.countries = s.setting?.countries || [];
    s.jif = DB.J[s.journal]?.jif_2024 ?? null;
    s.venue = DB.J[s.journal]?.abbr || DB.J[s.journal]?.name || s.venue_raw || L.pub_type[s.pub_type];
    s.metricNames = [...new Set((s.metrics || []).map(m => m.name))];
    s._text = [s.title, s.authors, s.journal_name, s.venue_raw, s.doi, s.pmid, s.pmcid, s.trial_registration, s.reference_standard, s.use_case,
      ...(s.conditions || []), ...s.countries, s.summary_brief, s.summary_detail, s.design_text, s.population_text,
      ...(s.metrics || []).map(m => `${m.name} ${L.metric[m.name] || ''} ${m.condition || ''} ${m.text || ''}`),
      ...s.productIds.map(id => `${DB.P[id]?.name} ${DB.P[id]?.vendor} ${DB.P[id]?.vendor_en}`), ...(s.products || []).map(x => x.version || '')]
      .filter(Boolean).join(' ').toLowerCase();
    for (const pl of s.products || []) (DB.studiesByProduct[pl.id] ||= []).push(s);
  }
  for (const p of d.products) {
    p._text = [p.name, p.vendor, p.vendor_en, p.country, p.summary, ...(p.categories || []), ...(p.findings || []), ...(p.key_features || []),
      ...(DB.regByProduct[p.id] || []).map(r => `${r.id} ${r.number || ''} ${r.listed_name || ''}`)].join(' ').toLowerCase();
    p.authorities = [...new Set((DB.regByProduct[p.id] || []).map(r => r.authority))];
  }
  DB.ready = true;
  return DB;
}

export function group(arr, fn) {
  const m = {};
  for (const x of arr) { const k = fn(x); (m[k] ||= []).push(x); }
  return m;
}

export function isUnknown(v) { return v == null || v === '' || (typeof v === 'string' && v.startsWith('@')); }

/** 숫자 비교용 값. 미기재는 null → 정렬 시 항상 마지막 */
export function sortVal(v) { return v == null || v === '' ? null : v; }

export function cmp(a, b, dir = 1) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'string' || typeof b === 'string') return String(a).localeCompare(String(b), 'ko') * dir;
  return (a - b) * dir;
}

/** 대표 지표값: 연구별 AUROC 최댓값 등 (구조화 수치가 있는 것만) */
export function metricValue(s, name) {
  const vs = (s.metrics || []).filter(m => m.name === name && typeof m.value === 'number').map(m => m.value);
  return vs.length ? Math.max(...vs) : null;
}

export function studyProducts(s) { return (s.products || []).map(pl => ({ ...pl, p: DB.P[pl.id] })).filter(x => x.p); }

export function sizeBucket(n) {
  if (n == null) return 'none';
  if (n < 500) return 'lt500';
  if (n < 1000) return '500-1k';
  if (n < 5000) return '1k-5k';
  if (n < 10000) return '5k-10k';
  return 'ge10k';
}
export const SIZE_LABEL = { lt500: '500 미만', '500-1k': '500–999', '1k-5k': '1,000–4,999', '5k-10k': '5,000–9,999', ge10k: '10,000 이상', none: '미기재' };
