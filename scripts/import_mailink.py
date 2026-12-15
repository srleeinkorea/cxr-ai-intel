"""mailink-ai-spec 저장소의 흉부 X선 제품 연구를 이 플랫폼 형식으로 이관한다 (1회성, 재실행 가능).

원본: https://github.com/srleeinkorea/mailink-ai-spec (data/evidence.yaml, studies_add.yaml, study_notes.yaml, versions.yaml)
결과: data/research/imported_mailink.yaml

- 이관 연구는 verification.basis='이관(mailink-ai-spec)', imported=true 로 표시하고 근거 수준은 '미평가'로 둔다.
- data/research/studies.yaml(직접 검증한 연구)과 제목·DOI가 겹치면 이관하지 않고 duplicates 목록에만 남긴다.
- 연구 설계 태그는 원본 설계 문구에서 보수적으로만 추출한다. 원본이 '제목 기준 자동 분류'라고 밝힌 경우 추출하지 않는다.

사용: python scripts/import_mailink.py [원본 폴더]   (폴더를 생략하면 GitHub raw에서 받음)
"""
import os, re, sys, json, urllib.request
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = 'https://raw.githubusercontent.com/srleeinkorea/mailink-ai-spec/main/data/'
PMAP = {'768': 'lunit-insight-cxr', '9004': 'vuno-med-chest-xray'}


def load(name, src):
    if src:
        return yaml.safe_load(open(os.path.join(src, name), encoding='utf-8'))
    return yaml.safe_load(urllib.request.urlopen(RAW + name, timeout=30).read().decode('utf-8'))


def norm(t):
    return re.sub(r'[^0-9a-z가-힣]', '', (t or '').lower())


def journal_index():
    js = yaml.safe_load(open(os.path.join(ROOT, 'data/sources/journals.yaml'), encoding='utf-8'))['journals']
    idx = {}
    for j in js:
        for k in (j['name'], j.get('abbr', '')):
            idx[norm(k)] = j['id']
            idx[norm(k.replace('The ', ''))] = j['id']
    idx[norm('PLoS ONE')] = 'plos-one'
    idx[norm('International Journal of Tuberculosis and Lung Disease (Open)')] = 'ijtld-open'
    idx[norm('Frontiers / PMC')] = None
    return idx


CONF = re.compile(r'RSNA|ECR|NeurIPS|MIDL|KATRDIC|학회|Workshop|Congress', re.I)


def tags(design):
    d = design or ''
    if '자동 분류' in d or '확인 필요' in d:
        return [], [], 'unknown', 'unknown'
    t, v = [], []
    if re.search('무작위|RCT', d): t.append('rct')
    if '전향' in d: t.append('prospective')
    if '후향' in d: t.append('retrospective')
    if '메타' in d: t.append('meta_analysis')
    if '체계적' in d: t.append('systematic_review')
    if re.search('판독자|판독의|MRMC|reader', d, re.I): t.append('reader_study')
    if re.search('실사용|실제 임상|real', d, re.I): t.append('real_world'); v.append('real_world')
    if '외부' in d: v.append('external')
    if '독립' in d: v.append('independent'); v.append('external') if 'external' not in v else None
    centers = 'multi' if '다기관' in d else ('single' if '단일기관' in d else 'unknown')
    ind = 'independent' if '독립' in d else 'unknown'
    return t, v, centers, ind


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    ev, add, notes, vers = (load(n, src) for n in ('evidence.yaml', 'studies_add.yaml', 'study_notes.yaml', 'versions.yaml'))
    cur = yaml.safe_load(open(os.path.join(ROOT, 'data/research/studies.yaml'), encoding='utf-8'))['studies']
    seen_t = {norm(s['title']): s['id'] for s in cur}
    seen_d = {(s.get('doi') or '').lower(): s['id'] for s in cur if s.get('doi')}
    jidx = journal_index()
    out, dups, n = [], [], 1
    for pid, prod in PMAP.items():
        studies = list((ev.get(pid) or {}).get('evidence', {}).get('studies', [])) + list((add.get(pid) or {}).get('studies', []))
        vmap = (vers.get(pid) or {}).get('map', [])
        for s in studies:
            title = str(s.get('title', '')).strip()
            url = s.get('url') or ''
            doi = None
            m = re.search(r'10\.\d{4,9}/[^\s?#]+', url)
            if m: doi = m.group(0).rstrip('/').lower()
            hit = seen_t.get(norm(title)) or (seen_d.get(doi) if doi else None)
            if hit:
                dups.append({'title': title, 'product': prod, 'matched': hit}); continue
            key = norm(title)
            if key in {norm(o['title']) for o in out}:
                for o in out:
                    if norm(o['title']) == key and prod not in [p['id'] for p in o['products']]:
                        o['products'].append({'id': prod, 'linkage': 'likely'})
                continue
            note = None
            for k, v in notes.items():
                kp, _, kt = str(k).partition('|')
                if kp == pid and kt and title.startswith(kt.strip()[:40]):
                    note = v; break
            if note is None:
                for k, v in notes.items():
                    kp, _, kt = str(k).partition('|')
                    if kp == pid and kt and norm(kt)[:25] and norm(kt)[:25] in norm(title):
                        note = v; break
            note = note or {}
            design = note.get('design') or s.get('design')
            t, v, centers, ind = tags(design)
            venue = str(s.get('venue') or '')
            ver = s.get('version')
            for row in vmap:
                if row and norm(row[0])[:12] and norm(row[0])[:12] in norm(title):
                    ver = ver or row[2] or row[1]
            if s.get('lunit_list') or s.get('vendor_list'):
                linkage = 'likely'
            else:
                linkage = 'likely'
            rec = {
                'id': f'M{n:03d}', 'title': title, 'year': s.get('year'), 'journal': jidx.get(norm(venue)) if not CONF.search(venue) else None,
                'venue_raw': venue or None,
                'pub_type': 'conference' if CONF.search(venue) else ('vendor' if s.get('vendor') else 'peer_reviewed'),
                'doi': doi, 'url': url or None,
                'design': t, 'design_text': design, 'validation': v, 'independence': ind,
                'setting': {'centers': centers},
                'population_text': note.get('n') or s.get('n'),
                'products': [{'id': prod, 'version': str(ver), 'linkage': linkage} if ver else {'id': prod, 'linkage': linkage}],
                'summary_brief': note.get('result') or s.get('result'),
                'summary_detail': note.get('plain'),
                'analyst_note': note.get('expert'),
                'vendor_reported': bool(s.get('vendor')) or None,
                'source_list': ('제조사 논문 목록' if (s.get('lunit_list') or s.get('vendor_list')) else None),
                'status': 'completed',
                'imported': True,
                'verification': {'basis': '이관(mailink-ai-spec)', 'fulltext_checked': False, 'checked': '2026-12-14'},
            }
            out.append({k: v for k, v in rec.items() if v not in (None, [], '', {})})
            n += 1
    hdr = ('# mailink-ai-spec(2026-12-14) 흉부 X선 연구 이관본 — scripts/import_mailink.py 로 생성. 직접 수정하지 말고 검증이 끝난 연구는 studies.yaml로 옮김\n'
           f'# 이관 {len(out)}건, studies.yaml과 중복되어 제외 {len(dups)}건\n')
    open(os.path.join(ROOT, 'data/research/imported_mailink.yaml'), 'w', encoding='utf-8').write(
        hdr + yaml.safe_dump({'studies': out, 'duplicates': dups}, allow_unicode=True, sort_keys=False, width=200))
    print(f'imported {len(out)}, duplicates {len(dups)}')


if __name__ == '__main__':
    main()
