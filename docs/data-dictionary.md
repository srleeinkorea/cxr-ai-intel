# 데이터 사전 (Data Dictionary)

원본은 `data/` 아래 YAML 파일이며 사이트는 빌드 산출물 `data/db.json`만 읽는다. 스키마는 `schemas/*.schema.json`(JSON Schema 2020-12).

## 공통 규칙

| 표기 | 뜻 | 화면 표시 |
|---|---|---|
| 항목 없음 / `"@미확인"` | 공개 자료에서 찾지 못함 | 공개 자료 미확인 |
| `"@미공개"` | 제조사·기관이 공개하지 않음 | 미공개 |
| `"@확인필요"` | 자료가 상충하거나 불명확 | 추가 확인 필요 |
| `"@해당없음"` | 적용되지 않음 | 해당 없음 |

- 날짜: `YYYY-MM-DD`. 일(日)을 모르면 `YYYY-MM` 또는 `YYYY`로 적고 임의로 채우지 않는다.
- ID는 한 번 정하면 바꾸지 않는다. 다른 객체는 ID로만 참조한다.
- 콜론(`: `)이 들어간 문자열은 반드시 따옴표로 감싼다 (YAML이 객체로 읽음).

## 1. 제품 `data/products/<id>.yaml` (파일 1개 = 제품 1개)

| 필드 | 형식 | 설명 |
|---|---|---|
| `id` | kebab-case | 파일명과 같아야 함 |
| `name`, `vendor`, `vendor_en`, `country` | 문자열 | 제품명, 제조사(국문·영문), 제조사 국가 |
| `categories` | 목록 | 다중소견 검출 / 결핵 선별 / 응급 트리아지 / 폐결절 검출 / 정상 판별·자율 판독 / 튜브·라인 위치 / 정량 측정 |
| `findings` | 목록 | 검출 소견 |
| `summary` | 문자열 | 1–2문장 요약 |
| `intended_use` | `{text, basis, source}` | 사용 목적과 근거 문서. `source`는 URL 또는 `sources.yaml`의 id |
| `users`, `population` | 문자열 | 사용자, 대상 환자 |
| `key_features` | 목록 | 주요 기능 |
| `website` | URL | |
| `technical` | `{input, output, integration, deployment, processing_time, requirements, limitations}` | 기술 사양 |
| `versions` | `[{label, status, note}]` | `status`: current(현재) / previous(이전) / evaluated(평가 대상) |
| `market` | `{launch, adoption, business_model, differentiators, competitors[]}` | `competitors`는 제품 id |
| `strengths`, `limitations` | 목록 | 분석자 해석으로 표시됨 |
| `claims` | `[{text, type, source}]` | 제조사 주장·언론 보도. 독립 확인되지 않은 내용 |
| `verify_todo` | 목록 | 추가 조사 필요 항목 → 데이터 품질 화면 |
| `sources` | URL 목록 | |
| `meta` | `{registered, last_checked, last_modified, status}` | `status`: 검증완료 / 부분검증 / 미검증 |
| `history` | `[{date, change, reason, source}]` | 변경 이력 |

## 2. 인허가·평가 `data/regulatory/*.yaml`

파일 머리의 `_defaults`가 각 기록에 기본값으로 들어간다.

| 필드 | 설명 |
|---|---|
| `id` | FDA는 K번호, 그 외 `MFDS-…`, `CE-…`, `WHO2025-…` 등 |
| `product` | 제품 id |
| `authority` | FDA / MFDS / CE / WHO / Global Fund / NMPA / 신의료기술평가 / 건강보험 … |
| `pathway` | 510(k), 2등급 허가, EU MDR Class IIb, TB CAD 정책 평가 … |
| `number`, `listed_name` | 허가번호, 등재 품목명 |
| `date` | 허가·발표일 |
| `status` | 허가 / 인증 / 기준 충족 / 기준 미달 / 목록 기재 … |
| `scope` | 허가·평가 범위 |
| `product_code` | FDA 제품코드 (QFM, QIH, MYN, LLZ …) |
| `basis` | **원문 확인** / 목록 확인 / 2차 자료 / 제조사 발표 / 이관 |
| `source` | URL 또는 `sources.yaml`의 id. FDA는 빌드 시 요약서 PDF·DB 주소 자동 생성 |
| `performance` | `{test_set, metrics[{finding, AUC, pAUC, sens, spec, spec_at_90sens}], reader_study, reference_standard, note}` |

FDA·WHO 2025 성능 자료는 빌드 때 연구 객체(`R-K…`, `R-WHO2025`)로도 노출된다. 원본은 하나뿐이다.

## 3. 연구 `data/research/studies.yaml` (직접 검증), `imported_mailink.yaml` (이관)

| 필드 | 설명 |
|---|---|
| `id` | `S###`(직접 검증), `M###`(이관), `R-…`(빌드 시 생성) |
| `title`, `authors`, `n_authors`, `year` | 서지 |
| `journal` | `journals.yaml` id (IF 표시에 사용) · `venue_raw`: 원문 표기 |
| `pub_type` | peer_reviewed / conference / preprint / regulatory / guideline / vendor / trial_registry |
| `doi`, `pmid`, `pmcid`, `url`, `trial_registration` | 식별자 |
| `design` | 목록(중복 가능): prospective, retrospective, rct, diagnostic_accuracy, reader_study, real_world, systematic_review, meta_analysis |
| `validation` | 목록: internal, external, independent, real_world |
| `independence` | independent / vendor_funded / vendor_conducted / unknown |
| `setting` | `{centers: single/multi/unknown, n_centers, countries[], scope: domestic/foreign/multinational}` |
| `population` | `{n_patients, n_images}` — 환자 수와 영상 수는 섞지 않음. 이관 자료는 `population_text` |
| `reference_standard`, `conditions[]`, `use_case` | |
| `products` | `[{id, version, linkage}]` — linkage: confirmed(제품명 확인) / likely(연결 추정) / unconfirmed |
| `metrics` | `[{name, value, ci, condition, text}]` — name: AUROC, Sensitivity, Specificity, PPV, NPV, Accuracy, F1, ReadingTime, AidedPerformance, ClinicalOutcome, Other |
| `summary_brief`, `summary_detail` | 출처 결과 요약 |
| `analyst_note`, `limitations` | 분석자 해석 (화면에서 분리 표시) |
| `coi`, `funding` | 이해상충, 연구비 |
| `verification` | `{basis, fulltext_checked, checked}` |
| `imported` | 이관 자료 표시 (근거 수준 '미평가') |

## 4. 학술지 `data/sources/journals.yaml`

`id, name, abbr, publisher, jif_2024, jif_2025, quartile, jif_source[], note`. IF는 공식 출처(`jif_source`의 출처 id)가 있을 때만 적는다.

## 5. 출처 `data/sources/sources.yaml`

이름 붙인 출처(`id, title, publisher, type, date, url, accessed, note`). 나머지 URL은 빌드 때 자동으로 출처 목록에 들어가고 도메인으로 유형이 추정된다.

## 6. 메타 `data/meta/`

| 파일 | 내용 |
|---|---|
| `changelog.yaml` | 데이터 변경 이력 `{date, type, target, field, before, after, summary, reason, source}` |
| `conflicts.yaml` | 자료 간 불일치 `{id, target, field, values[], cause, action}` |
| `glossary.yaml` | 용어 |
| `link_check.json` | `scripts/check_links.py` 결과 |

## 7. 빌드 산출 필드 (`db.json`에만 있음)

- 연구: `grade`, `grade_reason`, `flags{fulltext_checked, ci_reported, ref_standard, external, version_reported}`, `journal_name`, `n_patients`, `n_images`, `n_centers`
- 제품: `evidence{level, basis, n_total, n_confirmed, n_independent, n_peer, n_imported}`, `regulatory_summary`, `who_2025`, `completeness`
- 전체: `stats`, `issues`(품질 이슈), `sources`(출처 레지스트리)
