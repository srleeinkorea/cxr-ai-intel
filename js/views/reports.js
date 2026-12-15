// 보고서·내보내기: 전체 데이터셋 내려받기, 인쇄용 요약 보고서
import { DB, L } from '../data.js';
import { esc, icon, grade, journalIF, plain } from '../ui.js';
import * as X from '../export.js';
import { productCols } from './products.js';
import { studyCols } from './research.js';
import { regCols } from './regulatory.js';

const journalCols = [{ key: 'id', label: 'ID' }, { key: 'name', label: '학술지' }, { key: 'abbr', label: '약어' }, { key: 'publisher', label: '출판사' }, { key: 'jif_2024', label: 'JIF 2024' }, { key: 'jif_2025', label: 'JIF 2025' }, { key: 'quartile', label: '사분위' }, { label: 'IF 출처', get: j => j.jif_source || [] }, { key: 'note', label: '비고' }];
const sourceCols = [{ key: 'id', label: 'ID' }, { key: 'title', label: '제목' }, { key: 'type', label: '유형' }, { key: 'publisher', label: '발행' }, { key: 'date', label: '일자' }, { key: 'url', label: 'URL' }, { label: '참조', get: s => s.refs || [] }];
const issueCols = [{ key: 'severity', label: '심각도' }, { key: 'kind', label: '유형' }, { key: 'target', label: '대상' }, { key: 'message', label: '내용' }];

export function render(el) {
  const sets = [
    ['products', '제품', DB.products, productCols], ['studies', '연구', DB.studies, studyCols], ['regulatory', '인허가·평가', DB.regulatory, regCols],
    ['journals', '학술지 (IF)', DB.journals, journalCols], ['sources', '출처', DB.sources, sourceCols], ['issues', '품질 이슈', DB.issues, issueCols],
  ];
  el.innerHTML = `<div class="page-head no-print"><div><div class="eyebrow">Reports</div><h1>보고서·내보내기</h1><p>각 목록 화면의 내보내기는 '현재 필터 결과'만, 이 화면은 전체 데이터를 내려받음. CSV는 UTF-8(BOM)이라 엑셀에서 한글이 깨지지 않음.</p></div></div>
    <section class="no-print"><div class="table-wrap auto"><table class="t"><thead><tr><th>데이터셋</th><th class="num">건수</th><th>CSV</th><th>Excel</th><th>JSON</th></tr></thead><tbody>
      ${sets.map(([k, l, items]) => `<tr><td><strong>${l}</strong></td><td class="num">${items.length}</td><td><button class="btn sm" data-x="csv:${k}">${icon('dl')}CSV</button></td><td><button class="btn sm" data-x="xls:${k}">${icon('dl')}Excel</button></td><td><button class="btn sm" data-x="json:${k}">${icon('dl')}JSON</button></td></tr>`).join('')}
      <tr><td><strong>전체 (한 파일)</strong></td><td class="num">—</td><td class="muted small">—</td><td><button class="btn sm primary" data-x="xls:all">${icon('dl')}Excel (시트 6개)</button></td><td><button class="btn sm" data-x="json:all">${icon('dl')}db.json</button></td></tr>
    </tbody></table></div>
    <p class="xs muted" style="margin-top:8px">원본은 저장소의 <code>data/</code> YAML 파일. 내려받은 파일을 고쳐도 사이트에는 반영되지 않음 — 수정은 <code>docs/update-manual.md</code> 절차를 따름.</p></section>

    <section class="section"><div class="section-head no-print"><h2>요약 보고서</h2><button class="btn" data-print>${icon('print')}인쇄 · PDF로 저장</button></div>
      <article class="card pad-lg" id="report">
        <div class="eyebrow">CXR AI Intelligence · 요약 보고서</div>
        <h2 style="font-size:var(--fs-2xl);margin-bottom:4px">흉부 X선 판독 보조 AI 현황</h2>
        <p class="small muted">데이터 기준일 ${esc(DB.generated)} · 제품 ${DB.stats.n_products} · 연구·평가 자료 ${DB.stats.n_studies} · 인허가 기록 ${DB.stats.n_regulatory}</p>
        <div class="callout" style="margin:16px 0">근거 수준(A–E)은 이 플랫폼의 자체 기준이며 공식 평가가 아님. 제품 간 성능 수치는 조건이 달라 직접 비교할 수 없음(WHO 2025 평가 제외).</div>
        <h3 style="margin:16px 0 8px">제품 요약</h3>
        <table class="t compact"><thead><tr><th>제품</th><th>제조사</th><th>범주</th><th>인허가·평가</th><th>근거</th><th class="num">연구</th></tr></thead><tbody>
          ${DB.products.slice().sort((a, b) => a.name.localeCompare(b.name)).map(p => `<tr><td><strong>${esc(p.name)}</strong></td><td class="small">${esc(p.vendor)} (${esc(p.country)})</td><td class="small">${esc(p.categories.join(', '))}</td><td class="small">${esc(p.authorities.join(', ') || '–')}${p.who_2025 ? ` · WHO ${esc(p.who_2025)}` : ''}</td><td>${grade(p.evidence.level)}</td><td class="num">${p.evidence.n_total}</td></tr>`).join('')}
        </tbody></table>
        <h3 style="margin:24px 0 8px">근거 수준 A·B 연구</h3>
        <table class="t compact"><thead><tr><th>근거</th><th>연구</th><th>학술지 · IF</th><th>요약</th></tr></thead><tbody>
          ${DB.studies.filter(s => ['A', 'B'].includes(s.grade)).sort((a, b) => a.grade.localeCompare(b.grade) || (b.year || 0) - (a.year || 0)).map(s => `<tr><td>${grade(s.grade)}</td><td class="small"><strong>${esc(s.title)}</strong><div class="muted">${esc(s.authors || '')} ${s.year || ''}</div></td><td class="small">${journalIF(s, { short: true })}</td><td class="small">${esc(s.summary_brief || '')}</td></tr>`).join('')}
        </tbody></table>
        <p class="xs muted" style="margin-top:16px">출처·방법론: CXR AI Intelligence (${esc(location.href.split('#')[0])})</p>
      </article></section>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-x]');
    if (!b) return;
    const [fmt, k] = b.dataset.x.split(':');
    const clean = arr => arr.map(({ _text, ...r }) => r);
    if (k === 'all') {
      if (fmt === 'xls') X.excel('cxr-ai-intel-all', sets.map(([, l, items, cols]) => ({ name: l, items, cols })));
      else X.json('cxr-ai-intel-db', { generated: DB.generated, products: clean(DB.products), studies: clean(DB.studies), regulatory: DB.regulatory, journals: DB.journals, sources: DB.sources, issues: DB.issues, changelog: DB.changelog });
      return;
    }
    const [, l, items, cols] = sets.find(s => s[0] === k);
    if (fmt === 'csv') X.csv(`cxr-ai-${k}`, items, cols);
    if (fmt === 'xls') X.excel(`cxr-ai-${k}`, [{ name: l, items, cols }]);
    if (fmt === 'json') X.json(`cxr-ai-${k}`, clean(items));
  });
}
