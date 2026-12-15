"""출처 링크 점검: data/db.json의 모든 출처 URL에 요청을 보내 응답 코드를 기록 → data/meta/link_check.json

    python scripts/check_links.py           # 점검 후 결과 저장 (그다음 build.py를 다시 실행하면 품질 이슈에 반영)

- 일부 사이트(학술지 출판사 등)는 자동 요청을 403으로 막으므로 403/429는 'blocked'로 따로 분류하고 오류로 보지 않음
- 요청에 개인 정보는 넣지 않음 (일반 User-Agent)
"""
import concurrent.futures as cf
import datetime as dt
import json
import os
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'Mozilla/5.0 (compatible; cxr-ai-intel-linkcheck/1.0)'


def check(url):
    for method in ('HEAD', 'GET'):
        try:
            req = urllib.request.Request(url, method=method, headers={'User-Agent': UA, 'Accept': '*/*'})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status
        except urllib.error.HTTPError as e:
            if method == 'HEAD' and e.code in (403, 405, 400, 404, 501):
                continue
            return e.code
        except Exception as e:  # 타임아웃·DNS 등
            if method == 'HEAD':
                continue
            return f'ERR {type(e).__name__}'
    return 'ERR'


def main():
    db = json.load(open(os.path.join(ROOT, 'data', 'db.json'), encoding='utf-8'))
    srcs = [s for s in db['sources'] if s.get('url', '').startswith('http')]
    with cf.ThreadPoolExecutor(8) as ex:
        res = list(ex.map(lambda s: (s, check(s['url'])), srcs))
    ok, blocked, broken = [], [], []
    for s, code in res:
        row = {'url': s['url'], 'status': code, 'refs': s.get('refs', [])}
        if isinstance(code, int) and code < 400:
            ok.append(row)
        elif code in (401, 403, 429, 999):
            blocked.append(row)
        else:
            broken.append(row)
    out = {'checked': dt.date.today().isoformat(), 'total': len(srcs), 'ok': len(ok), 'blocked': blocked, 'broken': broken}
    json.dump(out, open(os.path.join(ROOT, 'data', 'meta', 'link_check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'정상 {len(ok)} · 자동 요청 차단 {len(blocked)} · 오류 {len(broken)} / {len(srcs)}')
    for b in broken:
        print('  BROKEN', b['status'], b['url'])


if __name__ == '__main__':
    main()
