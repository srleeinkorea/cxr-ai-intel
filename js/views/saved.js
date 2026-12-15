// 즐겨찾기·저장 (이 브라우저의 Local Storage에만 저장)
import { DB } from '../data.js';
import { esc, store, grade, favBtn, toast } from '../ui.js';

export function render(el) {
  const draw = () => {
    const fp = store.get('fav:product', []).filter(id => DB.P[id]);
    const fs = store.get('fav:study', []).filter(id => DB.S[id]);
    const views = store.get('savedviews', []);
    const cmps = store.get('savedcmp', []);
    const rec = store.get('recent', []);
    el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Saved</div><h1>즐겨찾기·저장</h1><p>이 브라우저에만 저장되며 서버로 보내지 않음. 다른 기기와 공유하려면 각 화면의 '링크 복사'를 쓰세요.</p></div><button class="btn" data-reset>저장 내용 모두 지우기</button></div>
      <div class="grid g2">
        <section class="card pad-lg"><h3 style="margin-bottom:12px">즐겨찾기 제품 (${fp.length})</h3>${fp.length ? `<ul class="clean stack" style="gap:8px">${fp.map(id => `<li class="row" style="justify-content:space-between"><span class="row">${grade(DB.P[id].evidence.level)}<a href="#/products/${id}">${esc(DB.P[id].name)}</a><span class="xs muted">${esc(DB.P[id].vendor)}</span></span>${favBtn('product', id)}</li>`).join('')}</ul>${fp.length > 1 ? `<a class="btn sm" style="margin-top:12px" href="#/compare?ids=${fp.slice(0, 5).join(',')}">즐겨찾기 비교</a>` : ''}` : '<p class="small muted">제품 카드의 ☆를 누르면 여기에 모임</p>'}</section>
        <section class="card pad-lg"><h3 style="margin-bottom:12px">즐겨찾기 연구 (${fs.length})</h3>${fs.length ? `<ul class="clean stack" style="gap:8px">${fs.map(id => `<li class="row" style="flex-wrap:nowrap;justify-content:space-between;align-items:flex-start"><span class="row" style="flex-wrap:nowrap;align-items:flex-start">${grade(DB.S[id].grade)}<a class="small" href="#/research/${id}">${esc(DB.S[id].title)}</a></span>${favBtn('study', id)}</li>`).join('')}</ul>` : '<p class="small muted">연구의 ☆를 누르면 여기에 모임</p>'}</section>
        <section class="card pad-lg"><h3 style="margin-bottom:12px">저장한 필터 (${views.length})</h3>${views.length ? `<ul class="clean stack" style="gap:6px">${views.map((v, i) => `<li class="row" style="justify-content:space-between"><a class="small" href="${esc(v.href)}">${esc(v.name)}</a><span class="row xs muted">${v.n}건 <button class="btn ghost sm" data-delview="${i}">삭제</button></span></li>`).join('')}</ul>` : '<p class="small muted">목록 화면의 내려받기 메뉴 → \'현재 필터 저장\'</p>'}</section>
        <section class="card pad-lg"><h3 style="margin-bottom:12px">저장한 비교 (${cmps.length})</h3>${cmps.length ? `<ul class="clean stack" style="gap:6px">${cmps.map(c => `<li><a class="small" href="#/compare?ids=${c.ids.join(',')}">${esc(c.ids.map(id => DB.P[id]?.name).join(' vs '))}</a></li>`).join('')}</ul>` : '<p class="small muted">제품 비교 화면의 \'비교 저장\'</p>'}</section>
        <section class="card pad-lg"><h3 style="margin-bottom:12px">최근 본 항목</h3>${rec.length ? `<ul class="clean stack" style="gap:4px">${rec.map(r => (r.type === 'product' && DB.P[r.id] ? `<li class="small"><span class="chip outline">제품</span> <a href="#/products/${r.id}">${esc(DB.P[r.id].name)}</a></li>` : DB.S[r.id] ? `<li class="small"><span class="chip outline">연구</span> <a href="#/research/${r.id}">${esc(DB.S[r.id].title.slice(0, 80))}</a></li>` : '')).join('')}</ul>` : '<p class="small muted">없음</p>'}</section>
      </div>`;
  };
  el.addEventListener('click', e => {
    const d = e.target.closest('[data-delview]');
    if (d) { const a = store.get('savedviews', []); a.splice(+d.dataset.delview, 1); store.set('savedviews', a); draw(); }
    if (e.target.closest('[data-reset]')) { ['fav:product', 'fav:study', 'savedviews', 'savedcmp', 'recent', 'cmp:products', 'cmp:studies'].forEach(k => store.set(k, [])); toast('저장 내용을 지움'); draw(); }
  });
  document.addEventListener('store', function h() { if (!document.body.contains(el)) return document.removeEventListener('store', h); draw(); });
  draw();
}
