# Báo cáo hiệu năng – Phase 12

Ngày kiểm tra: 29/12/2026. Đây là kết quả cục bộ, không phải benchmark production.

## Build và tài nguyên

- `npm run build` thành công trên Node v26.13.0; tổng thời gian lệnh đo một lần là 4,06 giây, trong đó Vite báo 1,17 giây. Đây không phải thời gian tải trang.
- Bundle lớn nhất `three-core`: 752,99 kB sau minify, 189,65 kB gzip. Vite cảnh báo chunk trên 500 kB. Các chunk chính khác: vendor 463,41 kB, Supabase 218,68 kB, main 250,61 kB, Three addons 68,07 kB; kích thước thay đổi theo build.
- Có 50 GLB, tổng 24.951.344 byte (~23,8 MiB). Lớn nhất: pine 2.221.932 byte, tractor 1.959.224 byte, house-large 1.937.948 byte, waterfall 1.780.736 byte và house-small 1.528.692 byte. Không đo được số byte tải thực tế mỗi phiên; không giả định tất cả file đều được tải ngay.
- `check-assets.mjs` kiểm tra 47 đường dẫn asset dạng literal, header/JSON chunk và tài nguyên nhúng của 50 GLB. `check-decoration-04a.mjs` kiểm tra các đường dẫn file trong catalog. Các đường dẫn động ngoài phạm vi đó chưa được xác minh toàn diện.

## Save giả lập theo số vật thể

Lệnh `node scripts/benchmark-save-size.mjs` tạo GameState giả lập, đo trung bình 100 lần JSON stringify/parse trong Node trên Intel Core Ultra 7 155H, 22 logical cores khả dụng, RAM 31,4 GiB. Số liệu là một lượt đo, không dùng dữ liệu người chơi.

| Vật thể giả lập | JSON byte | Stringify trung bình (ms) | Parse trung bình (ms) |
| ---: | ---: | ---: | ---: |
| 100 | 8.048 | 0,046 | 0,118 |
| 500 | 31.615 | 0,169 | 0,393 |
| 1.000 | 61.065 | 0,259 | 0,595 |
| 3.000 | 182.865 | 0,821 | 2,060 |
| 5.000 | 304.666 | 1,223 | 3,141 |

Fixture chỉ nhân `modelDecorations`; không dựng scene, kiểm tra va chạm, tải GLB hay gửi mạng. Vì vậy đây không phải FPS, CPU/GPU hay khả năng chơi ở 5.000 vật thể. Save thực tế có thể lớn hơn đáng kể do plot, workshop, order và dữ liệu khác.

## Điểm cần tối ưu và chưa đo

- `renderer.draw` vẫn tạo khóa bằng `JSON.stringify` trên nhiều danh sách tối đa mỗi 100 ms; `useFarmSync.changed()` ghi localStorage đồng bộ và tạo cờ dirty cho mỗi thay đổi. Cloud save debounce 1,8 giây, nhưng tần suất request thực tế chưa đo. Không thay đổi chiến lược lưu khi chưa có kiểm thử mất dữ liệu và xung đột tab.
- Có instancing cho rừng, vật thể thị trấn, đường ray và NPC; một số vật thể GLB vẫn được clone riêng. Auto Graphics đã có ngưỡng FPS, nhưng chưa có chứng cứ đạt mục tiêu 30/60 FPS.
- **Chưa đo** FPS, CPU/GPU runtime, draw calls, triangles, GPU/JS memory, memory leak, request mạng, thời gian tải ban đầu hay số lần đồng bộ trong trình duyệt. Chưa benchmark scene với 100/500/1.000/3.000/5.000 vật thể. Chrome headless ở môi trường này không phản hồi lệnh debug trong lần thử trước.
- Để benchmark tiếp: dùng bản sao save/fixture, cùng viewport và preset trên từng thiết bị; thu thập `renderer.info`, Performance/Memory và Network, đo sau warm-up, đổi chế độ và mở/đóng scene nhiều lần. Không đưa fixture vào tài khoản production.
