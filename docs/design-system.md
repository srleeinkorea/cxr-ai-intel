# 디자인 시스템

편집형(editorial) SaaS 톤. 정보 밀도는 높게, 장식은 최소로. 토큰은 `css/tokens.css`, 컴포넌트는 `css/app.css`.

## 원칙

1. **색은 의미로만**: 남색(accent)은 선택·링크·근거 수준 A, 초록은 확인됨·사실, 주황은 주의·해석, 빨강은 미달·오류.
2. **사실과 해석을 시각적으로 분리**: `label-fact`(사실), `label-interp`(분석자 해석), `label-vendor`(제조사 발표).
3. **모르는 값도 정보다**: `.unk`(회색 이탤릭 + 대시)로 '공개 자료 미확인'·'미공개' 등을 구분해 표시.
4. 숫자는 `tabular-nums`로 정렬, 표의 숫자 열은 오른쪽 정렬.

## 토큰

| 분류 | 토큰 |
|---|---|
| 글꼴 | `--font-sans` Pretendard Variable → Inter → 시스템 글꼴, `--font-mono` |
| 크기 | `--fs-xs` 12 · `sm` 13 · `md` 14 · `lg` 16 · `xl` 20 · `2xl` 24 · `3xl` 32 |
| 간격 (8px 그리드) | `--sp-1` 4 · `2` 8 · `3` 12 · `4` 16 · `5` 24 · `6` 32 · `7` 48 · `8` 64 |
| 모서리 | `--r-sm` 6 · `md` 8 · `lg` 12 · `full` |
| 배경 | `--bg`(오프화이트 #fafaf9) · `--bg-elev`(카드 흰색) · `--bg-sunken` · `--bg-hover` · `--bg-selected` |
| 글자 | `--text`(slate 900) · `--text-2` · `--text-3` |
| 강조 | `--accent` 남색 #1e3a8a · `--accent-soft` · `--focus` |
| 상태 | `--pos` / `--warn` / `--neg` / `--info` + 각 `-soft` |
| 근거 수준 | `--g-a` … `--g-e`, `--g-n`(미평가) |
| 차트 | `--chart-1..3`, `--chart-grid` |

어두운 화면은 `[data-theme="dark"]`에서 같은 이름의 토큰만 바꾼다. 컴포넌트는 hex 값을 직접 쓰지 않는다.

## 컴포넌트

| 클래스 | 용도 |
|---|---|
| `.btn` (`.primary`, `.ghost`, `.sm`, `.icon`) | 버튼. `aria-pressed="true"`면 선택 상태 |
| `.seg` | 보기 전환(카드/표/간단히), 탭 |
| `.input`, `.select`, `.search-box` | 입력 |
| `.chip` (`.accent`, `.pos`, `.warn`, `.neg`, `.info`, `.outline`) | 태그·상태 |
| `.grade.A`…`.E`, `.grade.N` | 근거 수준 배지 |
| `.card`, `.cards`, `.kpi`, `.kpis` | 카드, KPI 타일(버튼이면 필터 토글) |
| `.callout` (`.warn`) | 주의 문구 |
| `.t` (`.compact`, `.kv`), `.table-wrap` | 표. 머리글 고정(sticky), 첫 열 고정(`.first`) |
| `.explorer`, `.filters`, `.check` | 목록 + 패싯 필터 |
| `.detail`, `.toc`, `.dsec` | 상세 화면과 고정 섹션 내비게이션 |
| `.panel` (`.left`) | 오른쪽 상세 패널 / 왼쪽 모바일 필터 서랍 |
| `.palette` | 전체 검색 (Ctrl K, `/`) |
| `.tray` | 비교 선택 바 |
| `.chart` | SVG 차트 (`js/charts.js`) |

## 반응형

- 1080px 이하: 상세 화면의 섹션 내비게이션이 위쪽 가로 탭으로 바뀜
- 860px 이하: 사이드바 → 햄버거 메뉴, 필터 → '필터' 버튼으로 여는 서랍, 1열 카드, KPI 3열

## 접근성

- 본문 건너뛰기 링크, 모든 아이콘 버튼에 `aria-label`
- 포커스 링 `--focus` 2px, 패널은 `role="dialog"` + Esc로 닫기 + 포커스 복귀
- 색만으로 뜻을 전하지 않음 (칩에 글자, 근거 수준 배지에 문자)
- `prefers-reduced-motion` 존중, 인쇄용 스타일(`@media print`)
