// 목록 탐색기 공통 컴포넌트: 검색 + 다중 패싯 필터(개수) + 정렬(미기재는 항상 마지막) + 그룹(접기) + 카드/표/간단히 보기 + 비교 선택 + URL 상태
import { cmp } from '../data.js';
import { $, $$, esc, icon, store, toggleIn, toast, applyFacets, facetCounts, facetPanel, activeChips, selFromQuery, selToQuery, openPanel, menu } from '../ui.js';

export function explorer(el, ctx, cfg) {
  const { q, setQuery } = ctx;
  const st = {
    q: q.get('q') || '',
    view: q.get('view') || store.get(cfg.key + ':view', cfg.defaultView || 'card'),
    sort: q.get('sort') || cfg.sorts[0].k,
    dir: q.get('dir') === 'asc' ? 1 : q.get('dir') === 'desc' ? -1 : null,
    group: q.get('group') || '',
    cols: q.get('cols') ? q.get('cols').split(',') : store.get(cfg.key + ':cols', cfg.table.cols.filter(c => c.default !== false).map(c => c.k)),
    sel: selFromQuery(cfg.facets, q),
    collapsed: new Set(),
    extra: cfg.extraState ? cfg.extraState(q) : {},
  };
  const sortDef = () => cfg.sorts.find(s => s.k === st.sort) || cfg.sorts[0];
  const dir = () => st.dir ?? sortDef().dir ?? 1;

  el.innerHTML = `
    ${cfg.head}
    <div id="xkpis"></div>
    <div class="explorer">
      <aside class="filters" aria-label="필터"><div class="filters-head"><strong class="small">필터</strong><button class="btn ghost sm" data-clear>모두 해제</button></div><div id="xfacets"></div></aside>
      <section aria-label="결과" style="min-width:0">
        <div class="toolbar">
          <div class="search-box">${icon('search')}<input class="input" id="xq" type="search" placeholder="${esc(cfg.placeholder)}" value="${esc(st.q)}" aria-label="검색"></div>
          <button class="btn filters-mobile" data-mfilter>${icon('filter')}필터</button>
          <label class="sr-only" for="xsort">정렬</label>
          <select class="select" id="xsort">${cfg.sorts.map(s => `<option value="${s.k}" ${s.k === st.sort ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select>
          <button class="btn icon" id="xdir" title="정렬 방향 바꾸기" aria-label="정렬 방향"></button>
          <label class="sr-only" for="xgroup">그룹</label>
          <select class="select" id="xgroup"><option value="">그룹 없음</option>${cfg.groups.map(g => `<option value="${g.k}" ${g.k === st.group ? 'selected' : ''}>그룹: ${esc(g.label)}</option>`).join('')}</select>
          <div class="seg" role="group" aria-label="보기 방식">
            <button data-view="card" title="카드">${icon('grid')}<span class="sr-only">카드</span></button>
            <button data-view="table" title="표">${icon('table')}<span class="sr-only">표</span></button>
            <button data-view="compact" title="간단히">${icon('list')}<span class="sr-only">간단히</span></button>
          </div>
          <span id="xcolmenu"></span>
          ${menu('', `<button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-saveview>${icon('save')}현재 필터 저장</button><button class="btn ghost sm" style="width:100%;justify-content:flex-start" data-copy="url">${icon('link')}현재 화면 링크 복사</button>${cfg.exportMenu || ''}`, { cls: 'btn icon', ico: 'dl' })}
        </div>
        <div class="active-filters" id="xactive"></div>
        <div id="xresults"></div>
      </section>
    </div>
    <div id="xtray"></div>`;

  function filtered() {
    let items = cfg.prefilter ? cfg.prefilter(cfg.items, st) : cfg.items;
    if (st.q.trim()) {
      const terms = st.q.trim().toLowerCase().split(/\s+/);
      items = items.filter(it => { const t = cfg.text(it); return terms.every(x => t.includes(x)); });
    }
    return items;
  }

  function sync() {
    const nq = new URLSearchParams();
    if (st.q) nq.set('q', st.q);
    if (st.view !== (cfg.defaultView || 'card')) nq.set('view', st.view);
    if (st.sort !== cfg.sorts[0].k) nq.set('sort', st.sort);
    if (st.dir) nq.set('dir', st.dir === 1 ? 'asc' : 'desc');
    if (st.group) nq.set('group', st.group);
    selToQuery(cfg.facets, st.sel, nq);
    cfg.extraSync?.(st, nq);
    setQuery(nq);
  }

  function draw() {
    const base = filtered();
    const counts = facetCounts(base, cfg.facets, st.sel);
    const items = applyFacets(base, cfg.facets, st.sel);
    const sd = sortDef();
    items.sort((a, b) => cmp(sd.get(a), sd.get(b), dir()) || cmp(cfg.tiebreak?.(a), cfg.tiebreak?.(b), 1));
    $('#xfacets', el).innerHTML = facetPanel(cfg.facets, counts, st.sel);
    $('#xdir', el).innerHTML = `<span aria-hidden="true">${dir() === 1 ? '↑' : '↓'}</span>`;
    $('#xdir', el).title = dir() === 1 ? '오름차순 (미기재는 마지막)' : '내림차순 (미기재는 마지막)';
    $$('[data-view]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.view === st.view));
    if (cfg.kpis) $('#xkpis', el).innerHTML = cfg.kpis(items, base, st);
    const chips = activeChips(cfg.facets, st.sel) + (cfg.extraChips ? cfg.extraChips(st) : '');
    $('#xactive', el).innerHTML = `<span class="result-count"><b>${items.length}</b> / ${cfg.items.length}건</span>${chips}${chips ? '<button class="btn ghost sm" data-clear>필터 해제</button>' : ''}`;
    $('#xcolmenu', el).innerHTML = st.view === 'table' ? menu('열', cfg.table.cols.map(c => `<label class="check"><input type="checkbox" data-col="${c.k}" ${st.cols.includes(c.k) ? 'checked' : ''}>${esc(c.label)}</label>`).join(''), { cls: 'btn' }) : '';
    $('#xresults', el).innerHTML = items.length ? renderGroups(items) : `<div class="empty"><h3>조건에 맞는 항목이 없음</h3><p class="small">검색어나 필터를 줄여 보세요.</p><button class="btn" data-clear>필터 모두 해제</button></div>`;
    drawTray();
    st._items = items;
    cfg.afterDraw?.(el, items, st);
  }

  function renderGroups(items) {
    const g = cfg.groups.find(x => x.k === st.group);
    if (!g) return renderItems(items);
    const m = new Map();
    for (const it of items) {
      let keys = g.get(it);
      if (!Array.isArray(keys)) keys = [keys];
      if (!keys.length) keys = ['미기재'];
      for (const k of keys) { if (!m.has(k)) m.set(k, []); m.get(k).push(it); }
    }
    let keys = [...m.keys()];
    keys = g.order ? keys.sort((a, b) => (g.order.indexOf(a) + 1 || 999) - (g.order.indexOf(b) + 1 || 999)) : keys.sort((a, b) => m.get(b).length - m.get(a).length);
    if (keys.includes('미기재')) keys = keys.filter(k => k !== '미기재').concat('미기재');
    const note = g.multi ? `<p class="xs muted">한 항목이 여러 그룹에 속할 수 있어 그룹 합계가 전체보다 클 수 있음</p>` : '';
    return note + keys.map(k => {
      const open = !st.collapsed.has(k);
      return `<button class="group-head" data-gk="${esc(k)}" aria-expanded="${open}">${icon('down')}<h3>${esc(g.labels?.[k] ?? k)}</h3><span class="n">${m.get(k).length}</span></button>${open ? renderItems(m.get(k)) : ''}`;
    }).join('');
  }

  function renderItems(items) {
    if (st.view === 'table') {
      const cols = cfg.table.cols.filter(c => st.cols.includes(c.k));
      return `<div class="table-wrap"><table class="t"><thead><tr><th class="first" style="width:28px"><span class="sr-only">선택</span></th>${cols.map(c => `<th class="${c.num ? 'num' : ''}" scope="col">${c.sort ? `<button data-sortcol="${c.sort}" title="정렬">${esc(c.label)}${st.sort === c.sort ? (dir() === 1 ? ' ↑' : ' ↓') : ''}</button>` : esc(c.label)}</th>`).join('')}</tr></thead>
        <tbody>${items.map(it => `<tr><td class="first">${cfg.selectBox(it)}</td>${cols.map(c => `<td class="${c.num ? 'num' : ''}">${c.get(it, st)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    if (st.view === 'compact') return `<div class="compact-list">${items.map(it => cfg.compact(it, st)).join('')}</div>`;
    return `<div class="cards">${items.map(it => cfg.card(it, st)).join('')}</div>`;
  }

  function drawTray() {
    const ids = store.get(cfg.compareKey, []).filter(id => cfg.byId[id]);
    $('#xtray', el).innerHTML = ids.length ? `<div class="tray" role="region" aria-label="비교 선택"><span><b>${ids.length}</b>개 선택</span><span class="names">${ids.map(id => esc(cfg.nameOf(cfg.byId[id]))).join(' · ')}</span>
      <button class="btn sm" data-trayclear>비우기</button><a class="btn sm primary" href="${cfg.compareHref}?ids=${ids.join(',')}" ${ids.length < 2 ? 'aria-disabled="true" onclick="return false" title="2개 이상 선택"' : ''}>비교하기</a></div>` : '';
  }

  // ---------- events ----------
  let t;
  $('#xq', el).addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; sync(); draw(); }, 120); });
  $('#xsort', el).onchange = e => { st.sort = e.target.value; st.dir = null; sync(); draw(); };
  $('#xdir', el).onclick = () => { st.dir = -dir(); sync(); draw(); };
  $('#xgroup', el).onchange = e => { st.group = e.target.value; st.collapsed.clear(); sync(); draw(); };

  const onFacet = e => {
    const cb = e.target.closest('[data-fk]');
    if (!cb) return;
    const s = st.sel[cb.dataset.fk];
    cb.checked ? s.add(cb.value) : s.delete(cb.value);
    sync(); draw();
    const p = $('.panel.left');
    if (p) $('.panel-body', p).innerHTML = facetPanel(cfg.facets, facetCounts(filtered(), cfg.facets, st.sel), st.sel);
  };
  el.addEventListener('change', e => {
    onFacet(e);
    const col = e.target.closest('[data-col]');
    if (col) {
      st.cols = col.checked ? [...st.cols, col.dataset.col] : st.cols.filter(c => c !== col.dataset.col);
      st.cols = cfg.table.cols.map(c => c.k).filter(k => st.cols.includes(k));
      store.set(cfg.key + ':cols', st.cols);
      draw(); $('#xcolmenu .menu', el)?.classList.add('open');
    }
    const cmpb = e.target.closest('[data-cmp]');
    if (cmpb) { toggleIn(cfg.compareKey, cmpb.dataset.cmp, 5); draw(); }
    cfg.onChange?.(e, st, () => { sync(); draw(); });
  });
  el.addEventListener('click', e => {
    const v = e.target.closest('[data-view]');
    if (v) { st.view = v.dataset.view; store.set(cfg.key + ':view', st.view); sync(); draw(); }
    if (e.target.closest('[data-clear]')) { for (const k in st.sel) st.sel[k].clear(); st.q = ''; $('#xq', el).value = ''; cfg.clearExtra?.(st); sync(); draw(); }
    const rm = e.target.closest('[data-rm]');
    if (rm) { st.sel[rm.dataset.rm]?.delete(rm.dataset.v); cfg.removeExtra?.(rm, st); sync(); draw(); }
    const gh = e.target.closest('[data-gk]');
    if (gh) { const k = gh.dataset.gk; st.collapsed.has(k) ? st.collapsed.delete(k) : st.collapsed.add(k); draw(); }
    const sc = e.target.closest('[data-sortcol]');
    if (sc) { if (st.sort === sc.dataset.sortcol) st.dir = -dir(); else { st.sort = sc.dataset.sortcol; st.dir = null; } $('#xsort', el).value = st.sort; sync(); draw(); }
    if (e.target.closest('[data-trayclear]')) { store.set(cfg.compareKey, []); draw(); }
    if (e.target.closest('[data-mfilter]')) {
      const p = openPanel(facetPanel(cfg.facets, facetCounts(filtered(), cfg.facets, st.sel), st.sel), { title: '필터', left: true });
      p.classList.add('filters');
      p.style.maxHeight = 'none';
      p.addEventListener('change', onFacet);
    }
    if (e.target.closest('[data-saveview]')) {
      const name = `${cfg.title} · ${new Date().toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
      const a = store.get('savedviews', []);
      a.unshift({ name, href: location.hash, at: Date.now(), n: st._items.length });
      store.set('savedviews', a.slice(0, 30));
      toast('현재 필터를 저장함 (즐겨찾기·저장 메뉴)');
    }
    cfg.onClick?.(e, st, () => { sync(); draw(); });
  });
  document.addEventListener('store', function h(ev) { if (!document.body.contains(el)) return document.removeEventListener('store', h); if (ev.detail === cfg.compareKey) drawTray(); });

  draw();
  return { st, draw, sync, items: () => st._items };
}
