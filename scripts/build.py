"""데이터 빌드: YAML 원본 → 검증 → 파생 정보 계산 → data/db.json, docs/generated/*.md

    python scripts/build.py            # 빌드
    python scripts/build.py --check    # 검증만 (오류가 있으면 종료 코드 1)

원본(단일 진실 공급원)
  data/products/*.yaml            제품 1개당 파일 1개
  data/regulatory/*.yaml          인허가·정책 평가·조달 목록
  data/research/studies.yaml      직접 검증한 연구
  data/research/imported_*.yaml   이관 연구 (미평가)
  data/sources/journals.yaml      학술지 (IF)
  data/sources/sources.yaml       명명된 출처
  data/meta/*.yaml                용어, 변경 이력, 자료 불일치, 링크 점검 결과
"""
import datetime as dt
import glob
import json
import os
import re
import sys
from collections import Counter, defaultdict

import yaml

try:
    import jsonschema
except ImportError:  # CI에서는 설치됨
    jsonschema = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = dt.date.today().isoformat()
STALE_DAYS = 180
ERRORS, WARNINGS = [], []

UNKNOWN_TOKENS = {'@미확인': '공개 자료 미확인', '@미공개': '미공개', '@해당없음': '해당 없음', '@확인필요': '확인 필요'}
GRADE_ORDER = {'A': 5, 'B': 4, 'C': 3, 'D': 2, 'E': 1, '미평가': 0}


def p(*a):
    return os.path.join(ROOT, *a)


def norm_dates(o):
    if isinstance(o, (dt.date, dt.datetime)):
        return o.isoformat()[:10]
    if isinstance(o, dict):
        return {k: norm_dates(v) for k, v in o.items()}
    if isinstance(o, list):
        return [norm_dates(v) for v in o]
    return o


def load_yaml(path):
    with open(path, encoding='utf-8') as f:
        return norm_dates(yaml.safe_load(f))


def schema(name):
    with open(p('schemas', f'{name}.schema.json'), encoding='utf-8') as f:
        return json.load(f)


def validate(obj, sch, label):
    if not jsonschema:
        return
    for e in jsonschema.Draft202012Validator(sch).iter_errors(obj):
        ERRORS.append(f'[스키마] {label}: {"/".join(map(str, e.path)) or "(root)"} — {e.message}')


# ---------------------------------------------------------------- load
def load_all():
    products = []
    for f in sorted(glob.glob(p('data', 'products', '*.yaml'))):
        d = load_yaml(f)
        if d['id'] != os.path.splitext(os.path.basename(f))[0]:
            ERRORS.append(f'[ID] 파일명과 제품 id 불일치: {f}')
        validate(d, schema('product'), f'product:{d.get("id")}')
        products.append(d)

    regulatory = []
    for f in sorted(glob.glob(p('data', 'regulatory', '*.yaml'))):
        d = load_yaml(f)
        defaults = d.get('_defaults', {})
        for r in d['records']:
            r = {**defaults, **r}
            if r.get('authority') == 'FDA':
                k = r['id']
                yy = k[1:3]
                r.setdefault('number', k)
                r.setdefault('source', f'https://www.accessdata.fda.gov/cdrh_docs/pdf{yy}/{k}.pdf')
                r.setdefault('db_url', f'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID={k}')
            validate(r, schema('regulatory'), f'regulatory:{r.get("id")}')
            regulatory.append(r)

    studies = load_yaml(p('data', 'research', 'studies.yaml'))['studies']
    imported, dups = [], []
    for f in sorted(glob.glob(p('data', 'research', 'imported_*.yaml'))):
        d = load_yaml(f)
        imported += d.get('studies', [])
        dups += d.get('duplicates', [])
    corr_f = p('data', 'research', 'mailink_corrections.yaml')
    if os.path.exists(corr_f):
        corr = load_yaml(corr_f) or {}
        by_id = {s['id']: s for s in imported}
        for sid in list(corr.get('drop') or {}) + list(corr.get('patch') or {}):
            if sid not in by_id:
                raise SystemExit(f'mailink_corrections: {sid} 없음')
        for sid, fields in (corr.get('patch') or {}).items():
            by_id[sid].update(fields)
        for sid, info in (corr.get('drop') or {}).items():
            s = by_id[sid]
            dups.append({'title': s['title'], 'product': (s.get('products') or [{}])[0].get('id'),
                         'matched': info['matched'], 'note': info.get('reason')})
        imported = [s for s in imported if s['id'] not in (corr.get('drop') or {})]
    for s in studies + imported:
        s.setdefault('products', [])
        validate(s, schema('study'), f'study:{s.get("id")}')

    journals = load_yaml(p('data', 'sources', 'journals.yaml'))['journals']
    for j in journals:
        validate(j, schema('journal'), f'journal:{j.get("id")}')
    sources = load_yaml(p('data', 'sources', 'sources.yaml'))['sources']
    meta = {n: load_yaml(p('data', 'meta', f'{n}.yaml')) for n in ('glossary', 'changelog', 'conflicts')}
    lc = p('data', 'meta', 'link_check.json')
    meta['link_check'] = json.load(open(lc, encoding='utf-8')) if os.path.exists(lc) else None
    return products, regulatory, studies, imported, dups, journals, sources, meta


# ---------------------------------------------------------------- derive
def regulatory_studies(regulatory, products_by_id):
    """FDA 510(k) 성능 자료와 WHO 2025 정책 평가를 연구(근거) 객체로 노출 — 원본은 인허가 데이터 하나"""
    out = []
    for r in regulatory:
        perf = r.get('performance') or {}
        if r['authority'] == 'FDA' and (perf.get('metrics') or perf.get('reader_study')):
            ms = []
            for m in perf.get('metrics', []):
                for key, name in (('AUC', 'AUROC'), ('sens', 'Sensitivity'), ('spec', 'Specificity')):
                    if m.get(key) is not None:
                        ms.append({'name': name, 'value': m[key], 'condition': m['finding']})
            if perf.get('reader_study'):
                ms.append({'name': 'AidedPerformance', 'text': perf['reader_study']})
            design = ['retrospective', 'diagnostic_accuracy'] + (['reader_study'] if perf.get('reader_study') else [])
            out.append({
                'id': f'R-{r["id"]}', 'title': f'FDA 510(k) {r["id"]} 성능 시험 요약 — {r["listed_name"]}',
                'year': int(r['date'][:4]) if r.get('date') else None, 'pub_type': 'regulatory', 'url': r['source'],
                'design': design, 'validation': [], 'independence': 'vendor_conducted', 'setting': {'centers': 'unknown'},
                'population_text': perf.get('test_set'), 'reference_standard': perf.get('reference_standard'),
                'conditions': sorted({m['finding'] for m in perf.get('metrics', [])}), 'use_case': '규제 제출 성능 시험',
                'products': [{'id': r['product'], 'version': r['listed_name'], 'linkage': 'confirmed'}], 'metrics': ms,
                'summary_brief': f'{r["scope"]}. 제조사가 FDA에 제출한 단독 성능 시험 결과.',
                'summary_detail': perf.get('note'), 'status': 'completed', 'derived_from': r['id'],
                'verification': {'basis': 'FDA 510(k) Summary 원문', 'fulltext_checked': True, 'checked': r.get('checked')},
            })
    who = [r for r in regulatory if r['id'].startswith('WHO2025-')]
    if who:
        ms = []
        for r in who:
            for m in r['performance']['metrics']:
                ms.append({'name': 'AUROC', 'value': m['AUC'], 'condition': f'{m["finding"]} · {r["listed_name"]}'})
                ms.append({'name': 'Specificity', 'value': m['spec_at_90sens'], 'condition': f'{m["finding"]} 민감도 90% 고정 · {r["listed_name"]}'})
        out.append({
            'id': 'R-WHO2025', 'title': 'Use of computer-aided detection software for tuberculosis screening: WHO policy statement',
            'year': 2025, 'pub_type': 'guideline', 'url': 'https://www.who.int/publications/i/item/9789240110373',
            'design': ['retrospective', 'diagnostic_accuracy'], 'validation': ['external', 'independent'], 'independence': 'independent',
            'setting': {'centers': 'multi', 'scope': 'multinational'}, 'reference_standard': '미생물학적 참조표준',
            'conditions': ['결핵'], 'use_case': '결핵 선별',
            'products': [{'id': r['product'], 'version': r.get('version'), 'linkage': 'confirmed'} for r in who], 'metrics': ms,
            'summary_brief': 'WHO가 결핵 CAD 8종을 FIND 독립 플랫폼에서 평가해 6종이 15세 이상 선별 성능 기준(pAUC 0.9, 90% 민감도 시 특이도 40%)을 충족한다고 발표함.',
            'summary_detail': '기준 충족: CAD4TB v7, DrAid v2.4.4-6, Genki Edge v3.4.2, InferRead DR Chest v1.0.1.1, Insight CXR v3.1, qXR v4.0. 미달: JVIEWER-X v5.0.0, Radify Chest v3.8.0. 15세 미만 소아에는 아직 권고하지 않음.',
            'analyst_note': '동료심사 논문은 Kohli 2026(ERJ Open Res, S030)로 별도 등록됨.', 'status': 'completed',
            'verification': {'basis': 'WHO 정책 문서 원문(PDF 표 3–6)', 'fulltext_checked': True, 'checked': '2026-12-15'},
        })
    return out


def grade(s):
    """자체 근거 수준(A~D). 공인 등급 체계 아님 — docs/methodology 참조"""
    if s.get('imported'):
        return '미평가', '이관 자료로 설계·독립성 검증 전'
    pt = s.get('pub_type')
    d, v = set(s.get('design', [])), set(s.get('validation', []))
    multi = (s.get('setting') or {}).get('centers') == 'multi'
    if pt in ('conference', 'preprint', 'vendor'):
        return 'D', '학회 초록·프리프린트·제조사 발표'
    if pt == 'regulatory':
        return 'C', '규제기관 제출 자료(제조사 수행)'
    if 'rct' in d and 'reader_study' not in d:
        return 'A', '환자 대상 무작위 대조시험'
    if 'prospective' in d and multi and 'diagnostic_accuracy' in d and s.get('reference_standard'):
        return 'A', '전향적 다기관 진단정확도 연구'
    if 'meta_analysis' in d and s.get('independence') == 'independent':
        return 'A', '독립 메타분석'
    if s.get('independence') == 'independent' or ('external' in v and multi) or 'prospective' in d:
        return 'B', '독립 연구 또는 다기관 외부 검증 또는 전향 연구'
    return 'C', '단일기관·내부 검증·소규모 판독자 연구 등'


def enrich_studies(all_studies, journals_by_id, products_by_id):
    for s in all_studies:
        g, why = grade(s)
        s['grade'], s['grade_reason'] = g, why
        j = journals_by_id.get(s.get('journal'))
        if j:
            s['journal_name'] = j['name']
        if s.get('journal') and not j:
            ERRORS.append(f'[참조] study:{s["id"]} 학술지 id 없음: {s["journal"]}')
        for pl in s.get('products', []):
            if pl['id'] not in products_by_id:
                ERRORS.append(f'[참조] study:{s["id"]} 제품 id 없음: {pl["id"]}')
        s['flags'] = {
            'fulltext_checked': bool(s.get('verification', {}).get('fulltext_checked')),
            'ci_reported': any(m.get('ci') for m in s.get('metrics', [])) or bool(re.search(r'95% ?CI', json.dumps(s.get('metrics', []), ensure_ascii=False))),
            'ref_standard': bool(s.get('reference_standard')),
            'external': 'external' in s.get('validation', []),
            'version_reported': any(pl.get('version') for pl in s.get('products', [])),
        }
        pop = s.get('population') or {}
        s['n_patients'] = pop.get('n_patients')
        s['n_images'] = pop.get('n_images')
        s['n_centers'] = (s.get('setting') or {}).get('n_centers')


def product_evidence(products, studies, regulatory):
    by_p = defaultdict(list)
    for s in studies:
        for pl in s.get('products', []):
            by_p[pl['id']].append((s, pl['linkage']))
    regs = defaultdict(list)
    for r in regulatory:
        regs[r['product']].append(r)
    for pr in products:
        linked = by_p[pr['id']]
        counted = [s for s, l in linked if l in ('confirmed', 'likely') and s['grade'] != '미평가']
        best = max(counted, key=lambda s: GRADE_ORDER[s['grade']], default=None)
        pr['evidence'] = {
            'level': best['grade'] if best else 'E',
            'basis': (f'{best["id"]} — {best["grade_reason"]}' if best else '평가 가능한 공개 근거 미확인'),
            'n_total': len(linked),
            'n_confirmed': sum(1 for _, l in linked if l == 'confirmed'),
            'n_independent': sum(1 for s, l in linked if s.get('independence') == 'independent' and l != 'unconfirmed'),
            'n_peer': sum(1 for s, l in linked if s.get('pub_type') == 'peer_reviewed' and l != 'unconfirmed'),
            'n_imported': sum(1 for s, _ in linked if s.get('imported')),
        }
        rs = regs[pr['id']]
        pr['regulatory_summary'] = {a: sorted({r['status'] for r in rs if r['authority'] == a}) for a in sorted({r['authority'] for r in rs})}
        pr['who_2025'] = next((r['status'] for r in rs if r['id'].startswith('WHO2025-')), None)
        for c in pr.get('market', {}).get('competitors', []) or []:
            if c not in {x['id'] for x in products}:
                ERRORS.append(f'[참조] product:{pr["id"]} 경쟁 제품 id 없음: {c}')


def collect_sources(named, products, regulatory, studies, journals):
    """모든 URL을 출처 목록으로 모음. 도메인으로 유형 추정"""
    by_url, by_id = {}, {}
    for s in named:
        by_id[s['id']] = s
        if s.get('url'):
            by_url[s['url']] = s

    def kind(url):
        u = url.lower()
        rules = [('fda.gov', '정부·규제기관'), ('who.int', '국제기구·가이드라인'), ('theglobalfund', '국제기구·가이드라인'),
                 ('pubmed', '학술 문헌'), ('doi.org', '학술 문헌'), ('ncbi.nlm', '학술 문헌'), ('nature.com', '학술 문헌'),
                 ('springer', '학술 문헌'), ('rsna.org', '학회·학술단체'), ('rcr.ac.uk', '학회·학술단체'), ('ajronline', '학술 문헌'),
                 ('clinicalradiologyonline', '학술 문헌'), ('plos', '학술 문헌'), ('frontiersin', '학술 문헌'), ('kjronline', '학술 문헌'),
                 ('beudamed', '2차 DB'), ('innolitics', '2차 DB'), ('stoptb', '국제기구·가이드라인'), ('github.com/srleeinkorea', '이관 자료'),
                 ('auntminnie', '전문 언론'), ('radiologybusiness', '전문 언론'), ('mobihealthnews', '전문 언론'), ('healthexec', '전문 언론'),
                 ('asiae', '언론'), ('businesswire', '보도자료'), ('prnewswire', '보도자료')]
        for k, t in rules:
            if k in u:
                return t
        return '제조사·기타'

    def add(url, ref):
        if not url or not isinstance(url, str) or not url.startswith('http'):
            return
        s = by_url.get(url)
        if not s:
            s = {'id': f'u{len(by_url) + 1:04d}', 'url': url, 'title': re.sub(r'^https?://(www\.)?', '', url)[:90], 'type': kind(url)}
            by_url[url] = s
        s.setdefault('refs', [])
        if ref not in s['refs']:
            s['refs'].append(ref)

    for pr in products:
        for u in pr.get('sources', []) or []:
            add(u, f'product:{pr["id"]}')
        for c in pr.get('claims', []) or []:
            add(c.get('source'), f'product:{pr["id"]}')
        add((pr.get('intended_use') or {}).get('source'), f'product:{pr["id"]}')
        add(pr.get('website') if str(pr.get('website', '')).startswith('http') else None, f'product:{pr["id"]}')
        for h in pr.get('history', []) or []:
            add(h.get('source'), f'product:{pr["id"]}')
    for r in regulatory:
        src = r.get('source')
        if src in by_id:
            s = by_id[src]
            s.setdefault('refs', []).append(f'regulatory:{r["id"]}')
            r['source_url'] = s.get('url')
            r['source_title'] = s.get('title')
        elif src and src.startswith('http'):
            add(src, f'regulatory:{r["id"]}')
            r['source_url'] = src
        elif src:
            ERRORS.append(f'[참조] regulatory:{r["id"]} 출처 id 없음: {src}')
    for s in studies:
        add(s.get('url'), f'study:{s["id"]}')
    for j in journals:
        for sid in j.get('jif_source', []) or []:
            if sid not in by_id:
                ERRORS.append(f'[참조] journal:{j["id"]} 출처 id 없음: {sid}')
    for pr in products:
        iu = pr.get('intended_use') or {}
        if iu.get('source') in by_id:
            by_id[iu['source']].setdefault('refs', []).append(f'product:{pr["id"]}')
    return list(by_url.values()) + [s for s in named if not s.get('url')]


def quality(products, regulatory, studies, imported_dups, meta):
    issues = []

    def add(kind, severity, target, msg, field=None):
        issues.append({'kind': kind, 'severity': severity, 'target': target, 'message': msg, 'field': field})

    key_fields = [('intended_use.text', lambda x: (x.get('intended_use') or {}).get('text')), ('population', lambda x: x.get('population')),
                  ('technical.input', lambda x: (x.get('technical') or {}).get('input')), ('technical.output', lambda x: (x.get('technical') or {}).get('output')),
                  ('technical.integration', lambda x: (x.get('technical') or {}).get('integration')),
                  ('technical.processing_time', lambda x: (x.get('technical') or {}).get('processing_time')), ('website', lambda x: x.get('website'))]
    regs_by = defaultdict(list)
    for r in regulatory:
        regs_by[r['product']].append(r)
    for pr in products:
        miss = [f for f, g in key_fields if not g(pr) or str(g(pr)).startswith('@')]
        pr['completeness'] = round(100 * (len(key_fields) - len(miss)) / len(key_fields))
        for f in miss:
            add('필수 정보 누락', 'medium' if f.startswith('intended') else 'low', f'product:{pr["id"]}', f'{f} 값이 확인되지 않음', f)
        if not regs_by[pr['id']]:
            add('인허가 정보 없음', 'high', f'product:{pr["id"]}', '등록된 인허가·평가 기록이 없음')
        if not any(r['authority'] == 'MFDS' for r in regs_by[pr['id']]) and pr['country'] == '대한민국':
            add('인허가 확인 필요', 'medium', f'product:{pr["id"]}', '국내 제조사 제품이나 식약처 기록이 없음')
        for t in pr.get('verify_todo', []) or []:
            add('추가 조사 필요', 'low', f'product:{pr["id"]}', t)
        lc = pr['meta'].get('last_checked')
        if lc and (dt.date.fromisoformat(TODAY) - dt.date.fromisoformat(lc)).days > STALE_DAYS:
            add('최종 확인일 경과', 'medium', f'product:{pr["id"]}', f'최종 확인 {lc} ({STALE_DAYS}일 초과)')
        if pr['meta'].get('status') != '검증완료':
            pass
    for r in regulatory:
        if r['basis'] in ('2차 자료', '제조사 발표', '이관'):
            add('출처 신뢰도 확인', 'medium' if r['basis'] == '이관' else 'low', f'regulatory:{r["id"]}', f'근거가 {r["basis"]}임 — 규제기관 원문 확인 필요')
        if not r.get('source') and r['authority'] != 'FDA':
            add('출처 누락', 'high', f'regulatory:{r["id"]}', '출처가 없음')
        if (r.get('performance') or {}).get('note') and '확인' in r['performance']['note']:
            add('원문 재확인', 'low', f'regulatory:{r["id"]}', r['performance']['note'])
    cur_versions = {pr['id']: [v['label'] for v in pr.get('versions', []) if v['status'] == 'current'] for pr in products}
    for s in studies:
        if not s.get('url') and not s.get('doi'):
            add('출처 누락', 'high', f'study:{s["id"]}', '원문 링크·DOI 없음')
        if s.get('imported'):
            add('이관 자료 검증', 'low', f'study:{s["id"]}', '이관 연구 — 설계·독립성·수치 검증 전')
        elif not s['flags']['fulltext_checked']:
            add('원문 미확인', 'low', f'study:{s["id"]}', '초록 기반 작성 — 원문 확인 필요')
        for pl in s.get('products', []):
            if pl['linkage'] == 'unconfirmed':
                add('제품 연결 확인', 'medium', f'study:{s["id"]}', f'{pl["id"]}와의 연결이 초록에서 확인되지 않음')
            if pl.get('version') and cur_versions.get(pl['id']) and s.get('pub_type') != 'regulatory':
                if not any(str(pl['version']).split()[0].lower() in c.lower() for c in cur_versions[pl['id']]):
                    add('제품 버전 불일치', 'info', f'study:{s["id"]}', f'연구 버전 {pl["version"]} ≠ 현재 버전 {", ".join(cur_versions[pl["id"]])}')
    titles = Counter(re.sub(r'\W', '', s['title'].lower()) for s in studies)
    for t, n in titles.items():
        if n > 1:
            add('데이터 중복', 'high', 'study:*', f'제목이 같은 연구 {n}건: {t[:50]}')
    for d in imported_dups:
        add('중복 이관 제외', 'info', f'study:{d["matched"]}', f'이관 자료와 중복되어 제외: {d["title"][:60]}')
    for c in meta['conflicts']['conflicts']:
        add('자료 간 불일치', 'medium', c['target'], f'{c["field"]}: ' + ' / '.join(c['values']) + f' → {c["action"]}')
    lc = meta.get('link_check')
    if lc:
        for b in lc.get('broken', []):
            add('링크 오류', 'high', ', '.join(b.get('refs', [])[:3]) or 'source', f'{b["status"]} {b["url"]}')
    return issues


def stats(products, regulatory, studies, journals, issues):
    peer = [s for s in studies if s.get('pub_type') == 'peer_reviewed']
    years = [s['year'] for s in studies if s.get('year')]
    return {
        'n_products': len(products), 'n_regulatory': len(regulatory), 'n_studies': len(studies),
        'n_studies_curated': sum(1 for s in studies if not s.get('imported') and not s['id'].startswith('R-')),
        'n_studies_imported': sum(1 for s in studies if s.get('imported')), 'n_studies_regulatory': sum(1 for s in studies if s['id'].startswith('R-')),
        'n_peer': len(peer), 'n_external': sum(1 for s in studies if 'external' in s.get('validation', [])),
        'n_independent': sum(1 for s in studies if s.get('independence') == 'independent'),
        'n_multicenter': sum(1 for s in studies if (s.get('setting') or {}).get('centers') == 'multi'),
        'n_prospective': sum(1 for s in studies if 'prospective' in s.get('design', [])),
        'year_range': [min(years), max(years)] if years else None,
        'n_fda': sum(1 for r in regulatory if r['authority'] == 'FDA'),
        'n_products_fda': len({r['product'] for r in regulatory if r['authority'] == 'FDA'}),
        'n_products_who2025_met': sum(1 for pr in products if pr.get('who_2025') == '기준 충족'),
        'verified_rate': round(100 * sum(1 for pr in products if pr['meta']['status'] != '미검증') / len(products)),
        'avg_completeness': round(sum(pr['completeness'] for pr in products) / len(products)),
        'n_issues': len(issues), 'n_issues_high': sum(1 for i in issues if i['severity'] == 'high'),
        'n_journals_if': sum(1 for j in journals if j.get('jif_2024')),
    }


def write_docs(products, regulatory, studies, journals_by_id):
    out = p('docs', 'generated')
    os.makedirs(out, exist_ok=True)
    tok = lambda v: UNKNOWN_TOKENS.get(v, v) if isinstance(v, str) else ('' if v is None else str(v))
    idx = ['# 제품 상세 문서 (자동 생성)', '', f'> `scripts/build.py`가 `data/`에서 생성함. 직접 수정하지 말 것. 생성일 {TODAY}', '',
           '| 제품 | 제조사 | 범주 | 근거 수준* | FDA | WHO 2025 |', '|---|---|---|---|---|---|']
    for pr in products:
        rs = [r for r in regulatory if r['product'] == pr['id']]
        fda = ', '.join(r['id'] for r in rs if r['authority'] == 'FDA') or '-'
        idx.append(f'| [{pr["name"]}]({pr["id"]}.md) | {pr["vendor"]} | {", ".join(pr["categories"])} | {pr["evidence"]["level"]} | {fda} | {pr.get("who_2025") or "-"} |')
        lines = [f'# {pr["name"]}', '', f'- 제조사: {pr["vendor"]} ({pr.get("vendor_en", "")}), {pr["country"]}', f'- 범주: {", ".join(pr["categories"])}',
                 f'- 근거 수준(자체 기준): **{pr["evidence"]["level"]}** — {pr["evidence"]["basis"]}', '', pr['summary'], '', '## 사용 목적', '',
                 tok((pr.get('intended_use') or {}).get('text')), f'\n_근거: {tok((pr.get("intended_use") or {}).get("basis"))}_', '', '## 기술 사양', '', '| 항목 | 내용 |', '|---|---|']
        for k, label in (('input', '입력'), ('output', '출력'), ('integration', '연동'), ('deployment', '운영 환경'), ('processing_time', '처리 시간'), ('requirements', '요구사항'), ('limitations', '제한사항')):
            lines.append(f'| {label} | {tok((pr.get("technical") or {}).get(k, "@미확인"))} |')
        lines += ['', '## 인허가·평가', '', '| 기관 | 경로 | 번호/명칭 | 일자 | 상태 | 근거 |', '|---|---|---|---|---|---|']
        for r in rs:
            lines.append(f'| {r["authority"]} | {r["pathway"]} | {r.get("number") or r.get("listed_name", "")} | {r.get("date") or "-"} | {r["status"]} | {r["basis"]} |')
        lines += ['', '## 연결된 연구', '']
        for s in studies:
            for pl in s.get('products', []):
                if pl['id'] == pr['id']:
                    j = journals_by_id.get(s.get('journal'), {})
                    ifs = f' (IF {j["jif_2024"]})' if j.get('jif_2024') else ''
                    lines.append(f'- [{s["grade"]}] {s["title"]} — {j.get("abbr") or s.get("venue_raw") or s.get("pub_type")}{ifs}, {s.get("year") or ""} · 연결: {pl["linkage"]}')
        open(os.path.join(out, f'{pr["id"]}.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    idx.append('\n\\* 자체 근거 수준(A~E)이며 공인 등급 체계가 아님. 기준은 Methodology 페이지 참조.')
    open(os.path.join(out, 'README.md'), 'w', encoding='utf-8').write('\n'.join(idx) + '\n')


def write_sources_doc(srcs, journals):
    out = p('docs', 'generated')
    os.makedirs(out, exist_ok=True)
    lines = ['# 출처 목록 (자동 생성)', '', f'> `scripts/build.py`가 생성함. 생성일 {TODAY}. 사이트의 \'출처 목록\' 화면과 같은 내용', '']
    for t in sorted({s.get('type', '') for s in srcs}):
        rows = [s for s in srcs if s.get('type') == t]
        lines += [f'## {t} ({len(rows)})', '']
        for s in sorted(rows, key=lambda x: x.get('title', '')):
            refs = ', '.join((s.get('refs') or [])[:5])
            lines.append(f"- [{s.get('title')}]({s.get('url', '')})" + (f" — {s.get('publisher')}" if s.get('publisher') else '') + (f" · 참조: {refs}" if refs else ''))
        lines.append('')
    lines += ['## 학술지 Impact Factor', '', '| 학술지 | JIF 2024 | JIF 2025 | 사분위 | 출처 |', '|---|---|---|---|---|']
    for j in sorted(journals, key=lambda x: -(x.get('jif_2024') or -1)):
        lines.append(f"| {j['name']} | {j.get('jif_2024') or '확인 필요'} | {j.get('jif_2025') or ''} | {j.get('quartile') or ''} | {', '.join(j.get('jif_source') or [])} |")
    open(os.path.join(out, 'sources.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


def main():
    check_only = '--check' in sys.argv
    products, regulatory, studies, imported, dups, journals, sources, meta = load_all()
    ids = Counter([x['id'] for x in products] + [x['id'] for x in regulatory] + [x['id'] for x in studies + imported] + [x['id'] for x in journals])
    for k, n in ids.items():
        if n > 1:
            ERRORS.append(f'[ID] 중복 id: {k} ({n}회)')
    products_by_id = {x['id']: x for x in products}
    journals_by_id = {x['id']: x for x in journals}
    for r in regulatory:
        if r['product'] not in products_by_id:
            ERRORS.append(f'[참조] regulatory:{r["id"]} 제품 id 없음: {r["product"]}')
    all_studies = studies + imported + regulatory_studies(regulatory, products_by_id)
    enrich_studies(all_studies, journals_by_id, products_by_id)
    product_evidence(products, all_studies, regulatory)
    srcs = collect_sources(sources, products, regulatory, all_studies, journals)
    issues = quality(products, regulatory, all_studies, dups, meta)
    st = stats(products, regulatory, all_studies, journals, issues)

    for e in ERRORS:
        print('ERROR', e)
    for w in WARNINGS:
        print('WARN ', w)
    if ERRORS:
        print(f'검증 실패: 오류 {len(ERRORS)}건')
        sys.exit(1)
    print(f'검증 통과 — 제품 {st["n_products"]}, 인허가 {st["n_regulatory"]}, 연구 {st["n_studies"]} (직접 {st["n_studies_curated"]}, 이관 {st["n_studies_imported"]}, 규제 {st["n_studies_regulatory"]}), 품질 이슈 {st["n_issues"]}')
    if check_only:
        return
    db = {'generated': TODAY, 'version': 1, 'stats': st, 'products': products, 'regulatory': regulatory, 'studies': all_studies,
          'journals': journals, 'sources': srcs, 'issues': issues, 'glossary': meta['glossary']['terms'],
          'changelog': meta['changelog']['entries'], 'conflicts': meta['conflicts']['conflicts'], 'duplicates': dups,
          'link_check': {k: v for k, v in (meta['link_check'] or {}).items() if k != 'ok'} or None}
    with open(p('data', 'db.json'), 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, separators=(',', ':'))
    write_docs(products, regulatory, all_studies, journals_by_id)
    write_sources_doc(srcs, journals)
    print('작성: data/db.json, docs/generated/')


if __name__ == '__main__':
    main()
