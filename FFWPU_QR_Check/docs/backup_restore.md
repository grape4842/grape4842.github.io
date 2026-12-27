# 백업과 되살리기

## 평소
- Cloudflare D1의 되돌리기(Time Travel)가 항상 켜져 있습니다. 무료 요금제는 지난 7일 안의 원하는 시각으로 되돌릴 수 있습니다. 실수로 지웠을 때는 이것을 먼저 씁니다.
  - 확인: `npx wrangler d1 time-travel info ffwpu-qr-check-db`
  - 되돌리기: `npx wrangler d1 time-travel restore ffwpu-qr-check-db --timestamp=<시각>` (그 뒤에 들어온 기록은 사라집니다)
- 한 달에 한 번 소유자가 「출석 관리 → 백업·삭제 요청」에서 암호화된 전체 백업 파일을 받습니다. 30일이 지나면 출석 관리 첫 화면에 알림이 나옵니다.
- 비밀번호를 잊으면 누구도 파일을 열 수 없습니다. 파일과 비밀번호는 서로 다른 곳에 둡니다.
- 새 파일을 받으면 오래된 파일은 지웁니다. 삭제를 요청한 분의 정보가 옛 파일에 남기 때문입니다.

## 파일로 되살리기 (계정이나 DB를 통째로 잃었을 때)
1. 새 D1을 만들고 `wrangler.jsonc`의 `database_id`를 바꾼 뒤 `npm run db:migrate:remote`로 빈 표를 만듭니다.
2. `server/`에서 백업 파일을 SQL로 바꿉니다: `BACKUP_PASSWORD=… node scripts/restore_backup.mjs 백업.json 되살리기.sql`
3. `npx wrangler d1 execute ffwpu-qr-check-db --remote --file=되살리기.sql`
4. SQL 파일은 암호화되지 않았으니 바로 지웁니다.
5. 백업 뒤에 삭제한 분이 되살아났는지 확인해 다시 삭제합니다.

들어 있지 않은 것: 관리자 비밀번호(Google·카카오·패스키로 로그인하거나 비밀번호를 새로 정합니다), 로그인 상태, 잠깐 쓰는 연결 코드. 식구님 휴대폰 연결과 스캐너 연결은 그대로 살아납니다.
같은 `AUDIT_CHAIN_KEY`를 써야 감사 로그 무결성 확인이 맞습니다.
