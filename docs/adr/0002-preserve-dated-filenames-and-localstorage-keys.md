# 날짜 포함 한글 파일명 및 기존 localStorage 키 하위 호환 고정

이미 공개 배포된 **동반 미니앱** 파일명(`apps/한결_*_2026-12-28.html`)과 기존 4개 `localStorage` 키(`hangyeol_table_app_v1`, `hangyeol_subscription_diagnostic_v1`, `hangyeol_body_temp_tax_v1`, `hangyeol_preview_fontsize`) 및 저장 스키마는 하위 호환 불변식으로 고정한다. **허브 카탈로그**가 경로를 자동 퍼센트 인코딩해 링크 드리프트를 방지하므로 공개 URL과 기존 방문자 기록을 깨뜨리지 않는다.

## Considered Options

- **짧은 영문 슬러그로 파일명 변경**: 기존 공개 링크와 독자 북마크가 깨지므로 기각했다.
- **`localStorage` 키 통합/변경**: 기존 브라우저에 저장된 독자 기록이 유실되므로 기각했다.

## Consequences

- 리팩터링은 기존 키·스키마를 유지하면서 손상된 JSON 및 비정상 숫자(`NaN`, 음수) 복구만 강화한다.
- 향후 **동반 미니앱**을 새로 추가할 때만 새 경로를 **허브 카탈로그**에 등록한다.
