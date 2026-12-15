# 업데이트 매뉴얼

## 0. 준비 (처음 한 번)

```bash
pip install -r requirements.txt
```

## 1. 기본 흐름

1. `data/` 아래 YAML을 고친다 (HTML·JS는 건드리지 않음).
2. `python scripts/build.py` — 검증 오류가 있으면 메시지대로 고친다.
3. `python -m http.server` 후 `http://localhost:8000` 에서 확인.
4. `data/meta/changelog.yaml`에 변경 기록을 추가한다.
5. 커밋·푸시하면 GitHub Actions가 다시 검증하고 배포한다.

## 2. 지켜야 할 규칙

- 확인되지 않은 수치·논문·허가번호·출처를 만들지 않는다. 모르면 `"@미확인"`, 상충하면 `"@확인필요"`.
- 기존 검증 자료를 지우거나 바꿀 때는 제품 `history`와 `changelog.yaml`에 **변경 전·후, 사유, 근거 URL**을 남긴다.
- 날짜의 일(日)을 모르면 `YYYY-MM`으로 적는다.
- 개인정보, 환자 데이터, 계약상 기밀, 내부 운영정보, API Key는 넣지 않는다 (공개 저장소).
- 콜론(`: `)이 든 문자열은 따옴표로 감싼다.

## 3. 작업별 방법

### 새 제품
`data/products/`의 비슷한 파일을 복사해 `<id>.yaml`로 저장 → `id`를 파일명과 같게 → 모르는 값은 `"@미확인"` → `meta.status: 미검증`, `history`에 '최초 등록'.

### 새 FDA 510(k)
1. openFDA로 찾기: `https://api.fda.gov/device/510k.json?search=product_code:QFM+AND+decision_date:[20260101+TO+20261231]&limit=100` (제품코드 QFM·QIH·MYN·LLZ, 또는 `applicant:"회사명"`)
2. 요약서 PDF(`https://www.accessdata.fda.gov/cdrh_docs/pdfYY/KNNNNNN.pdf`)에서 Indications for Use와 성능 표를 확인.
3. `data/regulatory/fda_510k.yaml`에 기록 추가. 표가 애매하면 수치를 넣지 말고 `performance.note`에 이유를 적는다 (빌드가 '원문 재확인' 이슈로 표시).

### 새 연구 (직접 검증)
1. PubMed에서 PMID·DOI·초록 확인. DOI는 논문 자체의 것인지 확인(참고문헌 DOI와 혼동 주의).
2. `studies.yaml` 끝에 다음 번호 `S0xx`로 추가. 초록에 없는 값은 비워 둔다.
3. 제품 연결: 초록에 제품명이 있으면 `confirmed`, 제조사 논문 목록 등 간접 근거면 `likely`, 모르면 `unconfirmed`.
4. 원문 전체를 읽었으면 `verification.fulltext_checked: true`.

### 이관 연구를 검증 연구로 옮기기
`imported_mailink.yaml`에서 해당 항목을 확인 → `studies.yaml`에 S번호로 새로 작성 → 이관 파일은 `python scripts/import_mailink.py`를 다시 실행하면 중복으로 자동 제외된다.

### 학술지 IF
JCR 공식 발표나 학회·출판사 공식 발표만 쓴다. `jif_source`에 `sources.yaml`의 출처 id를 넣는다. 매년 6월 JCR 발표 후 `jif_2025` 등 새 연도 필드를 추가한다.

### 링크 점검
`python scripts/check_links.py` → `python scripts/build.py`. (Actions가 매월 1일 자동 실행)

## 4. 정기 점검 주기

| 주기 | 항목 |
|---|---|
| 매월 | FDA 510(k) 신규(제품코드 QFM, QIH, MYN, LLZ), 링크 점검 |
| 분기 | PubMed 신규 논문(`chest radiograph AND (artificial intelligence OR deep learning)` + 제품명), 제조사 발표 |
| 수시 | WHO 결핵 CAD 정책, Global Fund 조달 목록 개정, 식약처 허가·신의료기술평가 고시 |
| 매년 6월 | JCR Impact Factor |

## 5. 테스트

```bash
python -m unittest discover tests
node tests/smoke.mjs
```
