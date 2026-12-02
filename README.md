# 보고사고전시회 온라인 상점

아거반 · 라무반이 함께 여는 **보고사고전시회**(2026.12.3~4)의 사전 주문 웹앱입니다.
React + TypeScript + Vite + Tailwind CSS + Supabase.

## 구조

```
supabase/migrations/   DB 스키마 · RLS · 주문/취소 트랜잭션 함수 · Storage 정책
supabase/seed.sql      예시 카테고리/상품 (선택)
scripts/test-db.mjs    로컬 DB 로직 테스트 (Supabase 불필요, PGlite 사용)
scripts/test-live.mjs  실제 Supabase 대상 동시주문/권한 테스트
src/lib/               Supabase 클라이언트, API, 장바구니, 오류 메시지
src/pages/             HOME · MARKET · PRODUCT · CART · ORDER · ABOUT · 주문조회 · 놀이기록
src/pages/admin/       관리자 (/admin)
```

| 경로 | 화면 |
| --- | --- |
| `/` `/market` `/market/:id` `/cart` `/order` `/about` | 보호자용 |
| `/order/lookup` | 주문번호 + 보호자 확인번호로 조회·취소 |
| `/agb-play-records` | 숨겨진 아거반 놀이기록 (홈 로고 3번 연속 클릭) |
| `/admin` | 교사 관리자 (Supabase Auth 로그인 + DB 관리자 권한) |
| `/admin/settings` | 사이트 설정: 모든 화면 문구 · 이미지 · 색상 · 글꼴, 메뉴 · 버튼 · 홈 화면 칸 순서 |
| `/admin/pages` | 관리자가 직접 만드는 페이지 (제목 · 글 · 사진 · 버튼 블록) |
| `/cheers` | 응원의 말 게시판 (교사가 공개한 글만) |
| `/admin/cheers` | 응원의 말 공개 · 비공개 관리 |
| `/p/:주소` | 관리자가 만든 페이지 (공개한 것만) |

## 실행

```bash
npm install
npm run dev        # http://localhost:5173
npm run test:db    # DB 로직 테스트 (51개)
npm run build
```

`.env.local`이 없으면 **데모 모드**로 실행됩니다. 임시 상품을 보여 주고, 화면 상단에 "주문이 저장되지 않음"을 표시합니다.

## Supabase 연결 방법

1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만듭니다. (Region: Northeast Asia (Seoul) 권장)
2. **SQL Editor → New query**에 `supabase/migrations/` 폴더의 SQL 파일을 **이름 순서대로** 하나씩 붙여 넣고 **Run**을 누릅니다.
   - `20261116000000_init.sql` (상품 · 주문 · 놀이기록)
   - `20261117000000_site_settings.sql` (사이트 설정 · 사이트 이미지)
   - `20261124000000_delete_orders.sql` (관리자 주문 선택 삭제 · 전체 초기화)
   - `20261125000000_product_options.sql` (상품 옵션 · 옵션별 재고 · 상세페이지 사진)
   - `20261126000000_custom_pages.sql` (관리자가 직접 만드는 페이지)
   - `20261201000000_category_limits.sql` (카테고리별 1인 구매 제한)
   - `20261202000000_cheers.sql` (보호자 응원의 말 · 교사 공개 관리)
   - (선택) 예시 상품이 필요하면 `supabase/seed.sql`도 같은 방법으로 실행합니다.
3. **교사 계정 만들기**: Authentication → Users → **Add user → Create new user**
   - 이메일과 비밀번호를 입력하고 *Auto Confirm User*를 체크합니다.
4. **관리자 권한 부여**: SQL Editor에서 아래를 실행합니다. (이메일만 바꾸세요)
   ```sql
   insert into public.admin_profiles (user_id, display_name)
   select id, '아거반 선생님' from auth.users where email = 'teacher@example.com';
   ```
5. **회원가입 막기**: Authentication → Sign In / Providers → *Allow new users to sign up*을 **끕니다**.
   - 보호자는 로그인 없이 주문합니다. 교사 계정은 4단계처럼 직접 추가합니다.
6. **키 복사**: Project Settings → API Keys에서 *Project URL*과 **Publishable key**를 복사합니다.
   그다음 프로젝트 폴더에 `.env.local`을 만듭니다. (`.env.example` 참고)
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
   > ⚠️ Secret key / service_role key는 절대 넣지 마세요. 앱이 감지하면 실행을 멈춥니다.
7. `npm run dev`를 다시 실행하면 상단의 데모 배너가 사라집니다.

### 실제 환경 테스트 (행사 전에)

`.env.local`에 아래 두 줄을 추가한 뒤 `npm run test:live`를 실행합니다.

```
TEST_ADMIN_EMAIL=teacher@example.com
TEST_ADMIN_PASSWORD=...
```

테스트용 상품을 만들고 다음을 실제로 확인합니다.
- 동시 주문 20건이 들어와도 재고를 넘지 않는지
- 같은 요청이 중복 처리되지 않는지
- 구매 제한, 취소 시 재고 복구, 타인 주문 접근 차단, 관리자 권한

끝나면 테스트 데이터를 지우는 SQL이 출력됩니다.

## 배포 (Vercel)

1. GitHub에 올린 뒤 Vercel에서 **Import Project**를 누릅니다. (Framework: Vite 자동 인식)
2. **Environment Variables**에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 입력합니다.
3. Deploy를 누릅니다. `vercel.json`에 SPA 라우팅과 보안 헤더가 들어 있습니다.
4. Supabase → Authentication → URL Configuration의 *Site URL*에 배포 주소를 입력합니다.

## 주문 · 보안 설계

- **유아 식별**: 학급 + 이름 + 보호자 확인번호(숫자 4자리, 보호자가 직접 정함)로 유아를 구분합니다.
  - 같은 반에 이름이 같은 유아가 있어도 확인번호가 다르면 다른 유아로 봅니다. 관리자 화면에는 "이름 (A)/(B)"로 표시됩니다.
  - 확인번호는 bcrypt로 해시해 저장합니다. 관리자도 원래 번호를 볼 수 없습니다.
- **조회 · 취소**: 주문번호(무작위 8자리)와 확인번호가 둘 다 맞아야 합니다. 이름만으로는 아무것도 할 수 없습니다. 10회 틀리면 잠깁니다.
- **주문 확정**은 `place_order` 함수 하나가 트랜잭션으로 처리합니다.
  - 상품 행을 `FOR UPDATE`로 잠그고, 재고와 같은 유아의 누적 수량을 확인한 뒤 차감합니다.
  - 하나라도 실패하면 주문과 재고가 모두 롤백됩니다.
  - DB 제약 `sold_count <= stock_total`이 재고 초과를 한 번 더 막습니다.
- **중복 방지**: 브라우저가 요청마다 만드는 `request_id`에 UNIQUE 제약을 둡니다. 같은 요청을 재전송하면 기존 주문을 돌려줍니다.
- **RLS**
  - 보호자: 공개 상품, 카테고리, 공개 놀이기록만 볼 수 있습니다.
  - 주문 테이블: 관리자만 볼 수 있습니다.
  - 재고(`sold_count`): 주문 함수만 바꿀 수 있습니다.
- **놀이기록 사진**: 비공개 버킷에 저장합니다. 공개된 기록에 연결된 사진만 1시간짜리 서명 URL이 발급됩니다. 비공개 기록의 사진은 주소를 알아도 열리지 않습니다.
- **업로드 사진**: 자동으로 축소되고 EXIF(위치정보)가 제거됩니다.
- **개인정보 삭제**: 관리자 → 개인정보 탭에서 행사 후 이름과 확인번호를 일괄 삭제합니다. 상품별 수량 통계는 남습니다.
