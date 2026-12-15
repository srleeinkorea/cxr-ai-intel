// 앱 셸: 해시 라우터, 사이드바, 브레드크럼, 테마, 전체 검색(Ctrl+K)
import { DB, loadDB, L } from './data.js';
import { $, $$, esc, icon, store, toggleIn, toast, closePanel, hl } from './ui.js';
import * as overview from './views/overview.js';
import * as products from './views/products.js';
import * as product from './views/product.js';
import * as compare from './views/compare.js';
import * as research from './views/research.js';
import * as study from './views/study.js';
import * as rcompare from './views/research-compare.js';
import * as regulatory from './views/regulatory.js';
import * as insights from './views/insights.js';
import * as quality from './views/quality.js';
import * as updates from './views/updates.js';
import * as reports from './views/reports.js';
import * as methodology from './views/methodology.js';
import * as sources from './views/sources.js';
import * as saved from './views/saved.js';

// 공개 저장소를 만든 뒤 주소를 넣으면 사이드바에 링크가 표시됨
const REPO_URL = '';

const NAV = [
  { g: null, items: [['', '개요', 'home', overview]] },
  { g: '탐색', items: [['products', '제품 데이터베이스', 'db', products, () => DB.products.length], ['research', '연구 근거', 'research', research, () => DB.studies.length], ['regulatory', '인허가·정책', 'shield', regulatory, () => DB.regulatory.length], ['compare', '제품 비교', 'compare', compare]] },
  { g: '분석', items: [['insights', '인사이트', 'bulb', insights], ['quality', '데이터 품질', 'check', quality, () => DB.stats.n_issues_high || ''], ['updates', '업데이트', 'clock', updates]] },
  { g: '자료', items: [['reports', '보고서·내보내기', 'file', reports], ['sources', '출처 목록', 'link', sources, () => DB.sources.length], ['methodology', '방법론·용어', 'book', methodology], ['saved', '즐겨찾기·저장', 'star', saved]] },
];
const ROUTES = {
  '': overview, products, compare, research, 'research-compare': rcompare, regulatory, insights, quality, updates, reports, methodology, sources, saved,
};
const DETAIL = { products: product, research: study };
const TITLE = Object.fromEntries(NAV.flatMap(n => n.items.map(i => [i[0], i[1]])));
TITLE['research-compare'] = '연구 비교';

function renderSidebar(active) {
  $('#sidebar').innerHTML = `
    <a class="brand" href="#/"><span class="brand-mark">CXR</span><span>CXR AI Intelligence<small>흉부 X선 AI 리서치</small></span></a>
    ${NAV.map(n => `${n.g ? `<div class="nav-group">${n.g}</div>` : ''}<div class="nav">${n.items.map(([k, label, ic, , cnt]) => `
      <a href="#/${k}" ${active === k ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span>${cnt ? `<span class="count">${cnt()}</span>` : ''}</a>`).join('')}</div>`).join('')}
    <div class="sidebar-foot">데이터 기준일 ${esc(DB.generated)}<br>자체 정리 자료이며 공식 평가가 아님<br>${REPO_URL ? `<a href="${REPO_URL}" target="_blank" rel="noopener">소스·데이터</a>` : ""}</div>`;
}

export function crumbs(list) {
  $('#crumbs').innerHTML = [['#/', '개요'], ...list].map((c, i, a) => (i === a.length - 1 ? `<span aria-current="page">${esc(c[1])}</span>` : `<a href="${c[0]}">${esc(c[1])}</a><span class="sep">/</span>`)).join('');
  document.title = `${list.length ? list[list.length - 1][1] + ' · ' : ''}CXR AI Intelligence`;
}

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, q: new URLSearchParams(qs || '') };
}
export function setQuery(q) {
  const { parts } = parse();
  const s = q.toString();
  history.replaceState(null, '', `#/${parts.map(encodeURIComponent).join('/')}${s ? '?' + s : ''}`);
}

let lastPath = null;
function route() {
  closePanel();
  $('#sidebar').classList.remove('on');
  const { parts, q } = parse();
  const [base = '', id] = parts;
  const host = $('#content');
  // 화면마다 새 루트 요소를 써서 이전 화면의 이벤트 리스너가 남지 않게 함
  const el = document.createElement('div');
  host.replaceChildren(el);
  const view = id && DETAIL[base] ? DETAIL[base] : ROUTES[base];
  renderSidebar(base);
  if (!view) {
    crumbs([['', '찾을 수 없음']]);
    el.innerHTML = `<div class="empty"><h3>페이지를 찾을 수 없음</h3><p><a href="#/">개요로 이동</a></p></div>`;
    return;
  }
  if (!id) crumbs(base ? [[`#/${base}`, TITLE[base]]] : []);
  const path = parts.join('/');
  try {
    view.render(el, { id, q, setQuery, crumbs, base });
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="empty"><h3>화면을 그리는 중 오류가 발생함</h3><p class="mono small">${esc(err.message)}</p></div>`;
  }
  if (path !== lastPath) { window.scrollTo(0, 0); host.focus({ preventScroll: true }); }
  lastPath = path;
}

// ---------- theme ----------
function setThemeBtn() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#themeBtn').innerHTML = icon(dark ? 'sun' : 'moon');
  $('#themeBtn').title = dark ? '밝은 화면' : '어두운 화면';
}

// ---------- global search palette ----------
function searchAll(q) {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const terms = t.split(/\s+/);
  const hit = s => terms.every(x => s.includes(x));
  const out = [];
  for (const p of DB.products) if (hit(p._text)) out.push({ k: '제품', href: `#/products/${p.id}`, title: p.name, sub: `${p.vendor} · ${p.categories.join(', ')}` });
  for (const s of DB.studies) if (hit(s._text)) out.push({ k: '연구', href: `#/research/${s.id}`, title: s.title, sub: `${s.authors || ''} ${s.year || ''} · ${s.venue || ''}` });
  for (const r of DB.regulatory) if (hit(`${r.id} ${r.number || ''} ${r.listed_name || ''} ${r.authority} ${r.scope || ''}`.toLowerCase())) out.push({ k: r.authority, href: `#/regulatory?q=${encodeURIComponent(r.number || r.id)}`, title: `${r.number || r.id} ${r.listed_name || ''}`, sub: `${r.pathway} · ${r.status} · ${r.date || ''}` });
  for (const g of DB.glossary) if (hit(`${g.term} ${g.ko} ${g.def}`.toLowerCase())) out.push({ k: '용어', href: `#/methodology?term=${encodeURIComponent(g.term)}`, title: `${g.term} (${g.ko})`, sub: g.def });
  return out.slice(0, 40);
}
function openPalette() {
  if ($('.palette')) return;
  const ov = document.createElement('div'); ov.className = 'overlay on';
  const p = document.createElement('div'); p.className = 'palette'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', '전체 검색');
  p.innerHTML = `<input type="search" placeholder="제품, 연구(제목·저자·DOI·PMID), 허가번호, 용어 검색" aria-label="검색어" autocomplete="off"><ul role="listbox"></ul>`;
  document.body.append(ov, p);
  const inp = p.querySelector('input'), ul = p.querySelector('ul');
  let sel = 0, res = [];
  const close = () => { ov.remove(); p.remove(); };
  const draw = () => {
    res = searchAll(inp.value);
    if (!inp.value.trim()) {
      const rec = store.get('recent', []).slice(0, 8).map(r => r.type === 'product' ? DB.P[r.id] && { k: '최근 제품', href: `#/products/${r.id}`, title: DB.P[r.id].name, sub: DB.P[r.id].vendor } : DB.S[r.id] && { k: '최근 연구', href: `#/research/${r.id}`, title: DB.S[r.id].title, sub: DB.S[r.id].venue }).filter(Boolean);
      res = rec;
      ul.innerHTML = rec.length ? `<li class="h">최근 본 항목</li>` : `<li class="h">예: Lunit, 결핵, RCT, K211733, 10.1148, 메타분석</li>`;
    } else ul.innerHTML = res.length ? '' : `<li class="h">결과 없음</li>`;
    ul.innerHTML += res.map((r, i) => `<li><a href="${r.href}" class="${i === sel ? 'on' : ''}" role="option"><span class="k">${esc(r.k)}</span><span style="min-width:0"><div class="clamp2">${hl(r.title, inp.value)}</div><div class="xs muted clamp2">${hl(r.sub || '', inp.value)}</div></span></a></li>`).join('');
  };
  inp.oninput = () => { sel = 0; draw(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, res.length - 1); draw(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
    if (e.key === 'Enter' && res[sel]) { location.hash = res[sel].href; close(); }
    if (e.key === 'Escape') close();
  };
  ul.onclick = e => { if (e.target.closest('a')) close(); };
  ov.onclick = close;
  draw(); inp.focus();
}

// ---------- global delegated actions ----------
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) {
    const [type, id] = f.dataset.fav.split(':');
    const a = toggleIn('fav:' + type, id);
    const on = a.includes(id);
    $$(`[data-fav="${type}:${id}"]`).forEach(b => b.setAttribute('aria-pressed', on));
    toast(on ? '즐겨찾기에 추가함' : '즐겨찾기에서 뺌');
    e.preventDefault();
  }
  const c = e.target.closest('[data-copy]');
  if (c) { navigator.clipboard?.writeText(c.dataset.copy === 'url' ? location.href : c.dataset.copy).then(() => toast('복사함')); e.preventDefault(); }
  if (e.target.closest('[data-print]')) window.print();
});

async function init() {
  $('#menuBtn').innerHTML = icon('menu');
  $('#searchBtn').innerHTML = `${icon('search')}<span class="lbl">검색</span><kbd>Ctrl K</kbd>`;
  setThemeBtn();
  $('#themeBtn').onclick = () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; store.set('theme', t); setThemeBtn();
  };
  $('#menuBtn').onclick = () => { const s = $('#sidebar'); const o = s.classList.toggle('on'); $('#menuBtn').setAttribute('aria-expanded', o); };
  $('#searchBtn').onclick = openPalette;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openPalette(); }
  });
  try {
    await loadDB();
  } catch (err) {
    $('#content').innerHTML = `<div class="empty"><h3>데이터를 불러오지 못함</h3><p class="small">${esc(err.message)}<br>로컬에서 열 때는 파일을 직접 열지 말고 간이 서버를 사용: <code>python -m http.server</code></p></div>`;
    return;
  }
  window.addEventListener('hashchange', route);
  route();
}
init();
