# Hướng dẫn triển khai và kiểm tra staging

Chưa deploy và chưa áp dụng migration production trong Phase 12. Dự án build ra website Vite tĩnh; Vercel hỗ trợ Vite và phục vụ output `dist` ([tài liệu Vite của Vercel](https://vercel.com/docs/frameworks/frontend/vite)). Điều này không chứng minh dự án đã deploy hoặc hoạt động trên tài khoản Vercel cụ thể. Hobby có giới hạn sử dụng và điều kiện áp dụng; xem [giới hạn Vercel](https://vercel.com/docs/limits) và [điều khoản Hobby](https://vercel.com/legal/terms).

README hiện có mô tả cũ rằng game chỉ dùng Canvas 2D và không dùng React; source thực tế đã có React Three Fiber. Dùng source và hướng dẫn này để đối chiếu, không coi các mô tả kiến trúc cũ trong README là kết quả kiểm thử.

## Chuẩn bị

1. Backup database và save, tạo Supabase project staging riêng. Xác minh phiên bản Node theo yêu cầu Vite trong môi trường triển khai; build cục bộ đã chạy bằng Node v26.13.0, chưa kiểm tra chính xác phiên bản Node của Vercel project.
2. Dùng `npm ci` với lockfile và `npm run build` trên môi trường staging có network phù hợp. Phase 12 chỉ chạy `npm run build` với `node_modules` có sẵn; chưa chạy `npm ci` hay build trên Vercel.
3. Cấu hình `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` bằng project URL và publishable/anon key; mọi biến `VITE_` có thể được đóng gói vào trình duyệt. Không dùng service role hay `sb_secret_`. Guard build chỉ là kiểm tra bổ sung, không thay thế quản lý bí mật.
4. Trên Supabase staging, cấu hình Anonymous Sign-Ins và Google provider khi cần; đặt Site URL và redirect URLs phù hợp. Không sao chép thông tin xác thực production vào báo cáo hay frontend.

## Schema

Sau khi review và được phép áp dụng vào **staging**, dùng các migration theo thứ tự: `20261224000000_farm_saves.sql`, `20261225000000_admin_promotions.sql`, `20261226000000_farm_events.sql`; hoặc review file tổng hợp `supabase/farm_life_schema.sql` như một phương án thay thế. Không chạy cả hai mù quáng. File tổng hợp thay policy và function, vì vậy kiểm tra khác biệt schema hiện tại và backup trước. Kiểm thử trên PostgreSQL/Auth giả lập không chứng minh tương thích với project thật.

Chỉ cấp admin bằng cách quản trị thủ công cho Auth user đã xác minh. Kiểm tra RLS và RPC trên tài khoản staging, gồm cross-owner, admin/non-admin, promo đồng thời và khôi phục sau lỗi. Kinh tế và đồng bộ nhiều tab hiện **chưa an toàn server-side**; xem [SECURITY_REPORT.md](SECURITY_REPORT.md) trước khi dùng dữ liệu hoặc giá trị có ý nghĩa.

## Build, route và nghiệm thu

- Vite cấu hình hai entry `index.html` và `admin.html`; `vercel.json` rewrite `/admin` và `/admin/` sang `/admin.html`. Chỉ kiểm tra nội dung cấu hình và `/admin.html` trên Vite preview; rewrite thực tế trên Vercel chưa được kiểm thử.
- Trước khi phát hành, kiểm tra asset, viewport, 3D, tài khoản, admin, promo, events, lưu/khôi phục, offline và hai tab trên staging; benchmark trên thiết bị mục tiêu. Kiểm tra quota và traffic thực tế, đặc biệt GLB ~23,8 MiB tổng, thay vì giả định luôn nằm trong giới hạn miễn phí.
- Chỉ tiến hành deploy production hoặc áp dụng migration thật sau khi người dùng xác nhận kết quả staging và phương án backup/rollback. Không coi build cục bộ là phê duyệt production.
