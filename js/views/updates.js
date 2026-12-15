// 업데이트: 데이터 변경 이력(changelog) + 제품별 history + 최근 확인
import { DB } from '../data.js';
import { esc, extLink } from '../ui.js';

const TYPE = { 신규: 'pos', 수정: 'warn', 삭제: 'neg', 검증: 'info' };

export function render(el) {
  const prodHist = DB.products.flatMap(p => (p.history || []).map(h => ({ ...h, product: p }))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const recentChecked = DB.products.slice().sort((a, b) => String(b.meta.last_checked).localeCompare(String(a.meta.last_checked))).slice(0, 10);
  el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Updates</div><h1>업데이트</h1><p>데이터 변경은 날짜·대상·변경 전후·사유·근거를 함께 기록함 (<code>data/meta/changelog.yaml</code>, 제품별 <code>history</code>). 기존 검증 자료를 삭제하거나 바꿀 때는 반드시 사유와 근거를 남김.</p></div></div>
    <section><h2 style="margin-bottom:12px">데이터 변경 이력</h2>
      <div class="table-wrap auto"><table class="t"><thead><tr><th>날짜</th><th>유형</th><th>대상</th><th>내용</th><th>변경 전 → 후</th><th>사유·근거</th></tr></thead><tbody>
      ${DB.changelog.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(c => `<tr><td class="num">${esc(c.date)}</td><td><span class="chip ${TYPE[c.type] || ''}">${esc(c.type)}</span></td><td class="small mono">${esc(c.target)}</td><td class="small">${esc(c.summary || c.field || '')}</td><td class="small">${c.before != null ? `${esc(c.before)} → <strong>${esc(c.after)}</strong>` : '<span class="muted">–</span>'}</td><td class="small">${esc(c.reason || '')}<div class="xs">${c.source?.startsWith?.('http') ? extLink(c.source, '근거') : esc(c.source || '')}</div></td></tr>`).join('')}
      </tbody></table></div></section>
    <div class="grid g2 section">
      <section class="card pad-lg"><h3 style="margin-bottom:12px">제품별 이력</h3><ul class="clean timeline">${prodHist.slice(0, 30).map(h => `<li><div class="small"><strong>${esc(h.date)}</strong> · <a href="#/products/${h.product.id}">${esc(h.product.name)}</a> — ${esc(h.change)}</div><div class="xs muted">${esc(h.reason || '')}</div></li>`).join('')}</ul></section>
      <section class="card pad-lg"><h3 style="margin-bottom:12px">최근 확인한 제품</h3><table class="t compact"><tbody>${recentChecked.map(p => `<tr><td><a href="#/products/${p.id}">${esc(p.name)}</a></td><td class="num small">${esc(p.meta.last_checked)}</td><td><span class="chip">${esc(p.meta.status)}</span></td></tr>`).join('')}</tbody></table>
      <p class="xs muted" style="margin-top:12px">정기 점검: 매월 FDA 510(k) 신규 목록(제품코드 QFM·QIH·MYN·LLZ) · 분기마다 PubMed 신규 논문 · WHO·Global Fund 목록 개정 시. 절차는 <code>docs/update-manual.md</code></p></section>
    </div>`;
}
