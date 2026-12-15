# CXR AI Intelligence

흉부 X선(CXR) 판독 보조 AI의 **제품·연구 근거·인허가**를 출처와 확인 수준을 붙여 정리한 리서치 & 인텔리전스 웹 플랫폼.

- 제품 24개 · 인허가·평가 기록 63건 · 연구·평가 자료 140건(직접 검증 36, 규제·정책 24, 이관·미검증 80) · 학술지 43종(IF 30종)
- 데이터 기준일 2026-12-15

> 근거 수준 A–E는 이 플랫폼의 **자체 기준**이며 공식 등급이 아님. 의료기기 선택·구매나 임상 판단의 단독 근거로 쓰지 말 것.

## 빠른 시작

```bash
pip install -r requirements.txt
python scripts/build.py        # 검증 + data/db.json 생성
python -m http.server 8000     # http://localhost:8000
```

## 구조

```
index.html               단일 페이지 앱 (해시 라우팅)
css/tokens.css           디자인 토큰 (밝은/어두운 화면)
css/app.css              컴포넌트
js/                      app·data·ui·charts·export + views/
data/products/*.yaml     제품 (파일 1개 = 제품 1개)
data/regulatory/*.yaml   FDA 510(k), 식약처·CE·WHO·Global Fund 등
data/research/           studies.yaml(직접 검증), imported_mailink.yaml(이관)
data/sources/            journals.yaml(IF), sources.yaml(명명 출처)
data/meta/               변경 이력, 자료 불일치, 용어, 링크 점검
data/db.json             빌드 산출물 (사이트가 읽는 유일한 파일)
schemas/                 JSON Schema
scripts/                 build.py, check_links.py, import_mailink.py
tests/                   test_data.py, smoke.mjs
docs/                    문서 (아래)
```

## 문서

| 문서 | 내용 |
|---|---|
| [docs/data-dictionary.md](docs/data-dictionary.md) | 데이터 사전·스키마 |
| [docs/design-system.md](docs/design-system.md) | 디자인 시스템 |
| [docs/ia-features.md](docs/ia-features.md) | 정보 구조·기능 명세 |
| [docs/generated/sources.md](docs/generated/sources.md) | 출처 목록 (자동 생성) |
| [docs/generated/README.md](docs/generated/README.md) | 제품별 요약 문서 (자동 생성) |
| [docs/update-manual.md](docs/update-manual.md) | 데이터 업데이트 매뉴얼 |
| [docs/deploy.md](docs/deploy.md) | 배포 가이드 |
| [docs/qa-report.md](docs/qa-report.md) | QA 결과 |
| [docs/open-issues.md](docs/open-issues.md) | 미해결 과제 |

## 데이터 원칙

- 확인되지 않은 수치·논문·허가번호·출처를 만들지 않는다. 값은 *공개 자료 미확인 / 미공개 / 추가 확인 필요 / 해당 없음*으로 구분한다.
- 출처 결과와 분석자 해석, 제조사 주장을 분리한다.
- 한 연구는 한 번만 저장하고 여러 제품에 ID로 연결한다.
- 개인정보, 환자 데이터, 기밀, API Key를 넣지 않는다.

## 테스트

```bash
python -m unittest discover tests
node tests/smoke.mjs
python scripts/check_links.py   # 출처 링크 점검
```

## 출처·감사

인허가: U.S. FDA 510(k) DB·요약서, WHO 결핵 CAD 정책 문서(2025)·지침(2021), Global Fund 조달 목록 v8. 연구: PubMed. 일부 자료는 [mailink-ai-spec](https://github.com/srleeinkorea/mailink-ai-spec)에서 이관(미검증 표시).
