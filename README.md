# Sunnybrook Farm Tycoon

Game mô phỏng nông trại + tycoon chạy trên Canvas 2D isometric.

Backend local dùng PostgreSQL của Supabase và PostgREST chạy trong Docker. Game vẫn fallback về `localStorage` nếu Docker chưa khởi động.

## Chạy local

```powershell
cd C:\Users\tuyen\.gemini\antigravity\scratch\farm-life-tycoon
npm install
npm run backend:up
npm run dev
```

Mở `http://localhost:5173/` trên trình duyệt.

## Backend Supabase Docker

```powershell
docker compose up -d
docker compose ps
```

- Postgres data được lưu trong Docker volume `sunnybrook-db-data`.
- PostgREST API chạy tại `http://localhost:3000`.
- Bảng lưu game: `farm_saves`.
- Dừng backend: `docker compose down`.
- Xoá dữ liệu hoàn toàn: `docker compose down -v`.

## Điều khiển nhanh

- Chọn hạt giống trong **Cửa hàng**, nhấn ô đất để gieo.
- Nhấn giếng nước màu xanh, sau đó nhấn ô đang trồng để tưới.
- Nhấn ô khi thanh tiến trình đầy để thu hoạch.
- **Xây dựng** mở chuồng trại, lò chế biến và các bệ mở rộng.
- **Đơn hàng** đổi combo nông sản lấy tiền + XP.
- Kéo Canvas để pan, `＋/−` để zoom, **Toàn cảnh** đổi mức zoom.
- Tiến trình tự lưu vào `localStorage`; thu nhập Fruit Stand offline được tính tối đa 24 giờ.

## Đồng bộ Supabase và triển khai Vercel

Dự án hiện tại dùng TypeScript và Canvas, không dùng React. `useFarmSync` là bộ điều khiển đồng bộ cho ứng dụng hiện tại; không phải React hook. Trạng thái trang trại, ô đất, kho, đơn hàng và nông dân được lưu trong JSON `farm_saves.state` để giữ tương thích dữ liệu cũ.

- Local: không đặt `VITE_SUPABASE_URL`; ứng dụng dùng PostgREST tại `http://localhost:3000`. Docker hiện tại là Postgres + PostgREST, không phải toàn bộ Supabase stack. `docker/init.sql` chỉ tự chạy lần đầu khi volume mới được tạo; với volume đã có, áp dụng thủ công phần trigger và hàm đồng hồ mới trong file đó. Không xóa volume nếu muốn giữ dữ liệu.
- Cloud: áp dụng `supabase/migrations/20261224000000_farm_saves.sql` vào dự án Supabase và bật Anonymous Sign-Ins trong Authentication. Trên Vercel cấu hình `VITE_SUPABASE_URL` là Project URL và `VITE_SUPABASE_ANON_KEY` là publishable/anon key, sau đó redeploy. Không đưa service role key vào frontend.
- Người chơi cloud dùng tài khoản ẩn danh Supabase được lưu trong trình duyệt. Xóa dữ liệu trình duyệt có thể làm mất quyền truy cập tài khoản đó; muốn đồng bộ qua thiết bị cần bổ sung luồng liên kết tài khoản. Dữ liệu local không tự chuyển sang Cloud vì danh tính và chính sách bảo mật khác nhau.
- Lưu được gom trong 1,8 giây và thử lại khi lỗi; localStorage giữ bản chưa đồng bộ. Trình duyệt có thể hủy request khi đóng, nên không thể đảm bảo request cuối hoàn tất. Nhiều tab hoặc thiết bị cùng sửa một tài khoản hiện dùng ghi đè lần cuối; chưa có giải quyết xung đột.
- Đồng hồ server được lấy qua RPC; tiến độ cây khi tải một bản cloud dựa trên `updated_at` và thời gian server. Nếu không gọi được RPC hoặc không đọc được HTTP Date, ứng dụng không thể bảo đảm tính thời gian server. Tiền offline hiện vẫn theo logic local cũ, chưa được xác thực bởi server. RLS chỉ giới hạn quyền truy cập, không chống gian lận kinh tế phía client.

## Đăng nhập Google

1. Tạo OAuth client loại Web application trong Google Auth Platform. Thêm callback URL của Supabase (`https://<project-ref>.supabase.co/auth/v1/callback`) vào **Authorized redirect URIs**.
2. Trong Supabase Authentication, bật Google và nhập Client ID/Client Secret. Bật Anonymous Sign-Ins và **Manual Linking** để liên kết tài khoản khách. Không đưa Google Client Secret vào mã nguồn hoặc biến `VITE_`.
3. Trong Supabase Authentication → URL Configuration, đặt Site URL và cho phép địa chỉ ứng dụng sẽ quay lại, ví dụ `http://localhost:5173/` và URL Vercel. Cấu hình `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong `.env.local` hoặc Vercel rồi khởi động lại/build lại ứng dụng.
4. Chọn **Đăng nhập Google**. Chọn OK để liên kết Google với nông trại khách hiện tại (giữ cùng ID), hoặc Hủy để đăng nhập tài khoản Google đã có. Khi chuyển tài khoản, bản nông trại trước đó được giữ trong localStorage dưới khóa `sunnybrook-before-google-switch`; hai nông trại không tự gộp. Nếu Google đã liên kết với tài khoản khác, hãy dùng lựa chọn đăng nhập tài khoản có sẵn.

Docker của dự án chỉ chạy Postgres và PostgREST, không có Supabase Auth: cần Supabase Cloud hoặc một Supabase local đầy đủ đã cấu hình Google để thử tính năng này.

## Quản trị và mã khuyến mãi

Áp dụng lần lượt hai migration trong `supabase/migrations/` trên Supabase Cloud. Sau đó tạo hoặc xác nhận tài khoản quản trị trong Supabase Authentication bằng email và mật khẩu riêng; giao diện đăng nhập quản trị sử dụng **email**, không phải username. Không lưu mật khẩu trong mã nguồn. Nếu email đã có tài khoản, sử dụng tính năng quản lý tài khoản của Supabase để đặt phương thức đăng nhập phù hợp, không tạo tài khoản trùng.

Trong SQL Editor của Supabase, cấp quyền cho đúng tài khoản đã được xác nhận, thay email mẫu bằng email quản trị thực tế:

```sql
insert into public.farm_admins (user_id)
select id from auth.users
where email = 'admin@example.com' and email_confirmed_at is not null
on conflict (user_id) do nothing;
```

Kiểm tra câu lệnh đã thêm đúng một tài khoản. Mở bảng tài khoản trong game rồi chọn **Quản trị**. Tài khoản có quyền có thể tạo, bật/tắt mã và xem tối đa 500 tài khoản mới nhất cùng cấp độ, tiền và ID. Mã có số lượt và chỉ dùng một lần cho mỗi người chơi. ID game chính là Supabase Auth user ID.

Chức năng nhận mã cần nông trại đã đồng bộ, còn migration chỉ chạy trên Supabase Cloud. Tiền và cấp độ hiện vẫn nằm trong trạng thái JSON được client ghi, nên số liệu quản trị chưa chống gian lận. Cơ chế lưu hiện tại cũng chưa giải quyết xung đột nhiều tab/thiết bị; tránh chơi đồng thời khi dùng mã. Nếu mất kết nối trong lúc nhận mã, tải lại sau khi có mạng để lấy kết quả từ server.
