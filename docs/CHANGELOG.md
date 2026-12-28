# Changelog kiểm tra Phase 12

## 29/12/2026

- Rà soát code RLS, sync, Auth, promo, event, asset và cấu hình build; ghi nhận các giới hạn trong báo cáo bảo mật và hiệu năng.
- Bổ sung guard build từ chối một số dạng Supabase secret/service-role trong biến `VITE_`; mở rộng `.gitignore` cho file `.env` và cho phép `.env.example`.
- Đổi bind cổng trong file `docker-compose.yml` sang localhost; không khởi động lại hoặc chỉnh container hiện có.
- Bổ sung migration events vào `supabase/farm_life_schema.sql`. Không áp dụng file này lên database thật.
- Thêm script kiểm tra asset/GLB, logic gameplay giả lập, đo kích thước JSON và fixture SQL kiểm thử role/RPC trong PostgreSQL tạm.
- Chạy build, kiểm thử tự động, Vite preview HTTP và PostgreSQL cách ly; đã dừng container. Tái hiện lỗi owner sửa tiền và snapshot cũ ghi đè thưởng, chưa khắc phục kiến trúc kinh tế hay xung đột nhiều tab.
- Chưa deploy, benchmark GPU/FPS, xác thực Google OAuth, thử UI trong trình duyệt hoặc kết nối Supabase production.
