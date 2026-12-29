# 빌드 타임 인라인 기반 오프라인 동반 미니앱 유지

**동반 미니앱**(`apps/*.html`)은 외부 네트워크 호출이나 런타임 `<script src>`·외부 CDN 참조 없이 단독 파일로도 열려야 하므로, 공용 **오프라인 런타임**과 앱별 계산 모듈은 무의존성 Node 22 ESM 스크립트를 통해 빌드 시점에 단일 HTML 파일로 인라인한다. 이를 통해 GitHub Pages 정적 배포와 오프라인 단파일 배포를 동시에 만족한다.

## Considered Options

- **런타임 외부 `<script src>` 분리**: `file://` 단독 배포 시 상대 경로가 깨지고 오프라인 단일 파일 원칙에 어긋나므로 기각했다.
- **프레임워크/번들러(Vite, Webpack 등) 도입**: 정적 HTML 5장 규모의 공개 허브에 과도한 `node_modules`와 빌드 복잡도를 도입하므로 기각했다.

## Consequences

- 빌드된 정적 HTML(`index.html`, `3min-preview.html`, `apps/*.html`)도 저장소에 함께 커밋한다.
- PR 검증 워크플로(`verify`)는 빌드 결과와 커밋된 파일 사이의 불일치(drift)를 실패로 차단한다.
