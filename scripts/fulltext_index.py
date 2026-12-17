"""원문 색인 만들기: 연구마다 PMID·PMCID·DOI, 오픈액세스 여부, 라이선스, 원문 링크를 모아 data/research/fulltext_index.yaml 로 쓴다.

    python scripts/fulltext_index.py

- 직접 검증 연구(studies.yaml)는 자체 pmid를 쓰고, 이관 연구는 PMID_MAP(PubMed 대조 결과)을 쓴다.
- 오픈액세스 여부와 링크는 Europe PMC REST API(키·이메일 불필요)에서 가져온다.
- 원문 파일 자체는 저장하지 않는다(저작권). 파일 보관은 로컬 전용 폴더에서 별도로 한다.
"""
import json
import os
import sys
import time
import urllib.parse as up
import urllib.request as ur

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'research', 'fulltext_index.yaml')
EPMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?'

# 이관 연구 PubMed 대조 결과 (docs/verification/mailink-pubmed-check.md, 2026-12-16)
PMID_MAP = {
    'M001': '33606779', 'M004': '36171164', 'M005': '39170040', 'M006': '41113659', 'M007': '40873378',
    'M008': '40705715', 'M009': '40594615', 'M010': '39890480', 'M011': '39566875', 'M012': '39732934',
    'M013': '39806695', 'M014': '39405809', 'M015': '39679206', 'M016': '39179744', 'M017': '38758252',
    'M018': '38042019', 'M019': '37884394', 'M020': '36931951', 'M021': '38049250', 'M022': '37703195',
    'M023': '37450425', 'M024': '37367443', 'M025': '37370985', 'M026': '37207379', 'M027': '37143227',
    'M028': '37120423', 'M029': '36980397', 'M030': '36897865', 'M031': '36862644', 'M032': '36776567',
    'M033': '36584194', 'M034': '35762186', 'M035': '35597555', 'M036': '36044215', 'M037': '35715623',
    'M038': '35195744', 'M039': '35076301', 'M040': '34973101', 'M041': '34749731', 'M042': '34264351',
    'M044': '34876075', 'M045': '34463551', 'M046': '34097708', 'M047': '34089072', 'M048': '33879750',
    'M050': '33090731', 'M051': '33243843', 'M052': '33232368', 'M053': '32729263', 'M054': '33778635',
    'M055': '32960729', 'M056': '32857202', 'M057': '32692300', 'M058': '32661584', 'M059': '32599874',
    'M060': '32162001', 'M061': '31900698', 'M062': '30418527', 'M067': '31822774', 'M072': '34668769',
    'M074': '35304676',
}


def epmc(pmid):
    q = up.urlencode({'query': f'EXT_ID:{pmid} AND SRC:MED', 'resultType': 'core', 'format': 'json'})
    for i in range(3):
        try:
            req = ur.Request(EPMC + q, headers={'User-Agent': 'cxr-intel-fulltext/0.1'})
            r = json.loads(ur.urlopen(req, timeout=30).read().decode('utf-8'))
            res = r.get('resultList', {}).get('result', [])
            return res[0] if res else None
        except Exception:
            time.sleep(2)
    return None


def main():
    cur = yaml.safe_load(open(os.path.join(ROOT, 'data/research/studies.yaml'), encoding='utf-8'))['studies']
    imp = yaml.safe_load(open(os.path.join(ROOT, 'data/research/imported_mailink.yaml'), encoding='utf-8'))['studies']
    corr = yaml.safe_load(open(os.path.join(ROOT, 'data/research/mailink_corrections.yaml'), encoding='utf-8')) or {}
    dropped = set(corr.get('drop') or {})
    rows = []
    for s in cur:
        rows.append((s['id'], str(s['pmid']) if s.get('pmid') else None, s.get('url')))
    for s in imp:
        if s['id'] in dropped:
            continue
        rows.append((s['id'], PMID_MAP.get(s['id']), s.get('url')))
    out = {}
    for sid, pmid, url in rows:
        e = {'pmid': pmid} if pmid else {}
        if pmid:
            r = epmc(pmid)
            time.sleep(0.25)
            if r:
                e['doi'] = r.get('doi')
                e['pmcid'] = r.get('pmcid')
                e['open_access'] = r.get('isOpenAccess') == 'Y'
                e['in_pmc'] = r.get('inPMC') == 'Y'
                e['license'] = r.get('license')
                links = []
                for u in (r.get('fullTextUrlList') or {}).get('fullTextUrl', []):
                    links.append({'url': u.get('url'), 'style': u.get('documentStyle'),
                                  'access': u.get('availability'), 'site': u.get('site')})
                e['links'] = links
                e['journal'] = (r.get('journalInfo') or {}).get('journal', {}).get('medlineAbbreviation')
                e['pub_year'] = r.get('pubYear')
        else:
            e['source_url'] = url
            e['note'] = 'PubMed 미수록 — 원 페이지(학회·제조사 등)에서 확인'
        out[sid] = {k: v for k, v in e.items() if v not in (None, [], '')}
        print(sid, pmid, out[sid].get('open_access'), out[sid].get('pmcid'), flush=True)
    hdr = ('# 원문 색인 — scripts/fulltext_index.py 로 생성(Europe PMC). 직접 수정하지 말 것\n'
           f'# 생성일 {time.strftime("%Y-%m-%d")}, 연구 {len(out)}건\n')
    open(OUT, 'w', encoding='utf-8').write(hdr + yaml.safe_dump({'index': out}, allow_unicode=True, sort_keys=False, width=200))
    print('written', OUT)


if __name__ == '__main__':
    sys.exit(main())
