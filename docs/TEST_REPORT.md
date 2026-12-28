# Báo cáo kiểm thử – Phase 12

Ngày kiểm tra: 29/12/2026. Không deploy và không chạy migration trên database thật.

## Đã chạy

| Kiểm tra | Kết quả và phạm vi |
| --- | --- |
| `npm run build` | Thành công; còn cảnh báo chunk lớn. |
| Guard credential Vite | Giá trị giả `sb_secret_…` và JWT giả có role `service_role` trong biến VITE đều bị từ chối khi build; không kiểm tra mọi loại bí mật. |
| `check-assets.mjs` | 47 đường dẫn literal tồn tại; 50 GLB có header, JSON chunk và tài nguyên nhúng hợp lệ. Không phải kiểm thử render. |
| `check-legacy-save.mjs` | Save cũ giả lập và JSON round-trip; không phải save người dùng thật. |
| `check-gameplay-phase12.mjs` | Logic giả lập gieo/tưới/thu hoạch, sức chứa, hàng đợi sản xuất, lương, double XP, nhận nhiệm vụ/thành tựu lặp và tải hàng tàu lặp trong một state. |
| `check-alpine-environment.mjs` | Mặt bằng lưới, scatter, logic chọn/di chuyển ô, sông/cầu, thu hoạch và phép tính bốn camera. |
| `check-construction-history.mjs` | Undo/redo giả lập với tiền, ID, va chạm, xoay và lưu; không kiểm tra mọi loại công trình hay nhiều tab. |
| `check-decoration-04a.mjs` | Đường dẫn catalog, giá, footprint, xoay, normalize save và tách điểm du lịch của 13 loại thiên nhiên. |
| `check-graphics.mjs`, `check-day-night-10a.mjs` | Logic Auto FPS giả lập, preference, mốc ngày–đêm và save giả lập. |
| `check-living-world-08a.mjs`, `check-tier-06a.mjs` | Trạng thái chuyển động, khoảng cách, giới hạn preset, lịch tàu, ranh giới Tier và XP. |
| `check-tourism-phase09.mjs`, `check-utilities-11a.mjs` | Điểm tham khảo, diminishing returns, phân biệt hostel/model; điện/nước, giới hạn 4 giờ, checkpoint bố cục và save giả lập. |
| PostgreSQL 16 tạm, không mạng và không gắn volume hiện có | Migration riêng và schema tổng hợp chạy thành công với Auth giả lập; RLS chéo owner, quyền anon, admin event RPC, promo nhận lặp theo chuỗi và đồng thời được kiểm tra. Đã tái hiện owner sửa tiền và snapshot cũ ghi đè thưởng. Schema tổng hợp chạy lại giữ hai hàng mẫu. Image dùng volume ẩn danh của container `--rm`. |
| Vite preview local | HTTP HEAD `/`, `/admin.html`, `/models/pine.glb`, `/images/lauterbrunnen.jpg` trả 200. Không kiểm tra rewrite `/admin` trên Vercel. |
| Docker Compose | `docker compose config -q` thành công sau khi đổi bind hai cổng sang localhost; không khởi động lại stack đang có. |
| `benchmark-save-size.mjs` | Đo JSON giả lập 100–5.000 vật thể; kết quả tại [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md), không phải benchmark scene. |

Các script test được chạy tuần tự; Three.js có cảnh báo CJS deprecation trong kiểm tra NPC. Một số lần chạy song song phát cảnh báo cổng WebSocket Vite, dù assertion được báo thành công.

## Chưa kiểm thử hoặc chưa hoàn chỉnh

- Chưa thực hiện end-to-end trong trình duyệt cho trồng/thu hoạch, thuê công nhân, kho, nâng cấp, cửa hàng, mua/bán, quy hoạch, scene 3D, giao thông, du lịch, thời tiết, camera và responsive/i18n. Các test trên chỉ xác minh phần logic nêu rõ.
- Chưa kiểm tra Google OAuth, link/switch tài khoản, Admin Panel, redeem qua SDK, sự kiện, save/restore hoặc xung đột tab với Supabase thực/staging. Fixture Auth SQL không xác thực JWT và không đại diện đầy đủ cho Supabase.
- Chưa benchmark FPS/GPU, draw calls, triangles, memory leak, network hoặc thời gian tải. Chrome headless không phản hồi trong lần thử trước; không có ảnh chụp hay test từng nút/modal.
- Technology Tree/nghiên cứu chưa được triển khai; Phase 04B/04C, 06B/06C, 08B/08C, 10B/10C, 11B/11C và phần lớn Phase 09 vẫn chưa hoàn tất. Phase 05 và 07 còn các giới hạn được ghi trong `UPGRADE_PROGRESS.md`.
