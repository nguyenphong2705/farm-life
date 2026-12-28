# Báo cáo bảo mật – Phase 12

Ngày kiểm tra: 29/12/2026. Các kiểm thử database dùng PostgreSQL 16 trong container tạm `--network none`, không gắn volume hiện có, với `auth.uid()` và `auth.users` giả lập. Image khai báo volume ẩn danh cho dữ liệu; container được chạy với `--rm` và đã dừng. Không kiểm tra cấu hình hay dữ liệu Supabase production.

## Kết quả nghiêm trọng

1. **Client có thể sửa tiền, XP, tài sản và cờ nhận thưởng của chính mình.** RLS hiện giới hạn `player_id = auth.uid()` nhưng cho `authenticated` update toàn bộ `state` JSON. `scripts/phase12/security-check.sql` đã thực sự ghi lại trường `money` dưới role owner. Quyền sở hữu hàng không xác thực nghiệp vụ kinh tế. Trồng trọt, đơn hàng, nhiệm vụ, thành tựu, sản xuất, du lịch và tiện ích hiện vẫn phần lớn được tính ở client.
2. **Mất cập nhật nhiều tab và có thể mất thưởng khuyến mãi.** `saveFarm` upsert cả snapshot mà không có revision/CAS. `stale-save-check.sql` đã tái hiện hai snapshot ghi lần lượt làm mất thay đổi đầu; cũng tái hiện snapshot cũ ghi đè tiền sau RPC redeem trong khi bản ghi redemption vẫn tồn tại. Đây là mô phỏng thứ tự ghi trong SQL, chưa phải kiểm thử hai tab trình duyệt. Người chơi có thể mất thưởng và không đổi lại được mã.
3. **Chống nhận trùng chưa đồng nhất.** Promo có ràng buộc `(code, player_id)` và khóa dòng promotion. Kiểm thử hai người tranh một lượt và hai yêu cầu đồng thời của cùng người đều chỉ ghi một lần. Các phần thưởng client khác chỉ có cờ trong JSON có thể bị sửa hoặc ghi đè; kiểm tra lặp một phiên client không chứng minh an toàn server.
4. **Docker local không an toàn để công khai.** `docker/init.sql` cho role anon đọc/ghi mọi save và compose dùng cấu hình phát triển. File Compose đã được sửa để hai cổng bind về `127.0.0.1`, nhưng container hiện hữu chưa được khởi động lại và vẫn có thể giữ cấu hình cũ. Ngay cả khi bind localhost, mọi client có quyền truy cập local vẫn có thể đọc/ghi. Không dùng dữ liệu production.

## Đã kiểm tra và chỉnh sửa

- Ba migration riêng và schema tổng hợp đã được chạy trên hai database giả lập. RLS chặn đọc/ghi chéo owner trong các ca kiểm tra; anon không có quyền đọc bảng hoặc gọi redeem; non-admin không đổi event, admin giả lập đổi được event. Schema tổng hợp chạy lại trên fixture mà vẫn giữ hai hàng mẫu. Đây không thay thế kiểm tra trên dự án thật, Auth, PostgREST, kết nối, tải hoặc migration từ schema không tương thích.
- Đã bổ sung migration events còn thiếu vào `supabase/farm_life_schema.sql`; chỉ sửa file, **không áp dụng** lên database thật. File tổng hợp thay policy/function nên phải backup và review trước khi chạy.
- Đã giới hạn cổng PostgreSQL/PostgREST trong `docker-compose.yml` về localhost và chạy `docker compose config -q` thành công; chưa áp dụng thay đổi vào container đang chạy.
- Đã thêm guard Vite từ chối build nếu biến `VITE_` bắt đầu bằng `sb_secret_` hoặc có JWT payload role `service_role`; đã thử riêng cả hai dạng bằng giá trị giả và build bị chặn. Guard chỉ nhận diện các dạng đã biết và không phát hiện mọi bí mật, không thu hồi khóa đã lộ, không kiểm tra các bundle cũ. `.env`, `.env.*` được gitignore; `.env.example` vẫn có thể theo dõi. Không in giá trị biến môi trường trong báo cáo.

## Việc bắt buộc trước khi tin cậy kinh tế

- Thiết kế sổ cái/số dư và quyền sở hữu server-owned; chuyển mua/bán, XP, đơn hàng và thưởng sang RPC/giao dịch xác thực. Không dựa vào JSON do client chỉnh để xác định giá trị được nhận.
- Dùng revision/CAS hoặc cơ chế tương đương cho mọi bản lưu; giải quyết xung đột tab và đồng bộ sau RPC một cách nguyên tử. Bổ sung idempotency key/unique constraint cho từng giao dịch, khóa phù hợp, server time và kiểm thử retries/concurrent/crash.
- Di chuyển dữ liệu cũ bằng kế hoạch có backup, diễn tập và rollback; không chỉ revoke quyền ghi hiện tại vì sẽ làm hỏng workflow cũ. Tách chế độ local khỏi production và đánh giá policy/Auth thực tế bằng tài khoản kiểm thử biệt lập.
- Rà soát phụ thuộc, rate limits, session/OAuth và xử lý server-side với môi trường staging. Chưa có kiểm thử xâm nhập, audit package, kiểm chứng Google OAuth hay kiểm thử Supabase production.
