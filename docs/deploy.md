# 배포 가이드 (GitHub Pages)

정적 사이트이므로 서버가 필요 없다. 빌드 산출물 `data/db.json`이 저장소에 포함되어 있어 그대로 올려도 동작한다.

## 1. 로컬 실행

```bash
python scripts/build.py
python -m http.server 8000
# http://localhost:8000
```

`index.html`을 파일로 직접 열면 브라우저 보안 정책 때문에 데이터를 못 읽는다. 반드시 간이 서버를 쓴다.

## 2. GitHub 저장소 만들기 (처음 한 번)

```bash
git init -b main
git add .
git commit -m "Initial commit"
gh repo create <계정>/cxr-ai-intel --public --source . --push
```

## 3. Pages 설정

1. 저장소 → **Settings → Pages → Build and deployment → Source: GitHub Actions**
2. `main`에 푸시하면 `.github/workflows/build.yml`이 검증 → 테스트 → 배포.
3. 주소: `https://<계정>.github.io/cxr-ai-intel/` (해시 라우팅이라 하위 경로에서도 동작)
4. 배포 후 `js/app.js`의 `REPO_URL`에 저장소 주소를 넣으면 사이드바에 '소스·데이터' 링크가 생긴다.

## 4. Actions 없이 배포하려면

Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)`. 이 경우 빌드 검증이 자동으로 돌지 않으므로 푸시 전에 `python scripts/build.py`를 꼭 실행한다. 저장소 루트의 `.nojekyll`은 지우지 않는다.

## 5. 배포 후 확인

- 개요 KPI 숫자가 `python scripts/build.py` 출력과 같은지
- `#/products/lunit-insight-cxr` 같은 상세 주소로 바로 들어가서 새로고침
- 밝은/어두운 화면, 모바일 폭
- 브라우저 콘솔 오류 없음

## 6. 외부 의존성

글꼴 Pretendard만 jsDelivr CDN에서 불러온다. CDN이 막히면 시스템 글꼴로 대체되며 기능에는 영향이 없다. 분석 도구·추적 스크립트는 없다.
