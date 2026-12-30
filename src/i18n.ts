export type Language = 'vi' | 'en';
const KEY = 'sunnybrook-language';
export const language: Language = localStorage.getItem(KEY) === 'en' ? 'en' : 'vi';

export const cinematicLabels = {
  vi: {
    graphicsPreset: 'Chất lượng đồ họa', presetUltra: 'Điện ảnh (Ultra)', presetHigh: 'Cao (High)', presetPerformance: 'Mượt (Performance)',
    moodLabel: 'Ánh sáng phim', moodDawn: 'Sương sớm bình minh', moodGoldenHour: 'Nắng chiều Golden Hour', moodSunset: 'Hoàng hôn rực lửa', moodMoonlight: 'Đêm trăng thung lũng',
    cameraMode: 'Góc máy', camCinematic: 'Điện ảnh', camTopDown: 'Xây dựng (Trên cao)', camFollow: 'Theo sát', camPhoto: 'Chụp ảnh (DoF)',
  },
  en: {
    graphicsPreset: 'Graphics Quality', presetUltra: 'Cinema Ultra', presetHigh: 'High', presetPerformance: 'Performance',
    moodLabel: 'Cinematic Mood', moodDawn: 'Alpine Dawn Mist', moodGoldenHour: 'Golden Hour', moodSunset: 'Alpenglow Sunset', moodMoonlight: 'Moonlit Valley',
    cameraMode: 'Camera Lens', camCinematic: 'Cinematic', camTopDown: 'Build (Top-Down)', camFollow: 'Follow', camPhoto: 'Photo Mode (DoF)',
  },
} as const;

export function cinematicText(key: keyof typeof cinematicLabels.vi): string {
  return cinematicLabels[language][key];
}

// Vietnamese is the source language; translation never changes player data.
const translations: Record<string, string> = {
  'Năng lượng và thủy lợi':'Energy and water', 'Năng lượng':'Energy', 'Điện dự trữ':'Stored energy', 'Sản xuất điện':'Energy production', 'Nước hồ chứa':'Stored water', 'Trạm bơm':'Pump station', 'Chuyển nước vào bình tưới':'Transfer water to watering can', 'Vòi phun hiện có vẫn tự tưới như trước và không cần điện.':'Existing sprinklers keep watering as before without electricity.', 'Xây tiện ích':'Build utilities', 'Tuabin gió':'Wind turbine', 'Pin năng lượng mặt trời':'Solar panels', 'Nhà máy thủy điện':'Hydropower plant', 'Trạm lưu trữ năng lượng':'Energy storage', 'Hồ chứa nước':'Water reservoir', 'Đã xây tiện ích.':'Utility built.', 'Không có nước để chuyển.':'No water available to transfer.', 'Mỗi phút: gió +3, mặt trời +2, thủy điện +5 điện; mỗi bơm dùng 1 điện tạo 2 nước nếu còn chỗ.':'Per minute: wind +3, solar +2, hydro +5 energy; each pump uses 1 energy for 2 water when space is available.', 'Trạm lưu trữ thêm 80 điện; hồ chứa thêm 40 nước. Tính ngoại tuyến tối đa 4 giờ.':'Storage adds 80 energy; reservoirs add 40 water. Offline production is capped at 4 hours.',
  'Chu kỳ ngày đêm tự động':'Automatic day and night cycle',
  'Điểm tham khảo, chưa dùng để tính doanh thu.':'Reference score; not used to calculate revenue.', 'Điểm hấp dẫn tham khảo':'Reference appeal score', 'Điểm hiện tại của trò chơi':'Current game score', 'Khách mô phỏng':'Simulated tourists', 'Lượt đã ghi nhận':'Recorded visits', 'Thành phần điểm tham khảo':'Reference score breakdown', 'Thiên nhiên':'Nature', 'Ẩm thực':'Dining', 'Lưu trú':'Lodging', 'Phát triển':'Development', 'Công trình đang hoạt động':'Operating buildings', 'Nhà hàng và quầy ăn':'Restaurants and food stalls', 'Mô hình trang trí không được tính là khách sạn chức năng.':'Decorative models are not counted as operating hotels.', 'Doanh thu lượt khách đã ghi nhận':'Recorded visitor revenue', 'Không bao gồm thu nhập công trình và các nguồn khác.':'Excludes building income and other sources.', 'Thông tin chưa có':'Not yet available', 'Công suất, sự hài lòng, giá vé và chi phí vận hành chưa được áp dụng.':'Capacity, satisfaction, ticket prices and operating costs are not yet applied.',
  'Tiến trình XP':'XP progress', 'Điểm cảnh quan':'Scenery score', 'Tìm vật thể':'Search decorations', 'Danh mục':'Category', 'Tất cả danh mục':'All categories', 'Chỉ hiện vật thể đủ cấp':'Show eligible items only', 'Chọn vật thể để xem trước trên bản đồ trước khi mua.':'Choose an item to preview it on the map before buying.', 'Cảnh quan tham khảo':'Scenery rating (reference)', 'Không tìm thấy vật thể.':'No decorations found.', 'Bảng điều khiển':'Dashboard', 'Cài đặt đồ họa':'Graphics settings', 'Giao thông':'Traffic', 'Du lịch':'Tourism', 'Nhiệm vụ':'Quests', 'Chưa tải được trạng thái sự kiện.':'Event status has not been loaded.',
  'Nông trại sơ khai':'Early Farm', 'Làng nông nghiệp':'Farming Village', 'Làng thung lũng':'Valley Village', 'Thị trấn phát triển':'Growing Town', 'Trung tâm kinh tế':'Economic Center', 'Thành phố du lịch':'Tourism City', 'Thành phố Alpine':'Alpine City', 'Thành phố công nghệ':'Technology City', 'Siêu đô thị thung lũng':'Valley Metropolis', 'God Valley huyền thoại':'Legendary God Valley', 'Tiến trình thung lũng':'Valley progression', 'Tiếp theo':'Next', 'Đã đạt Tier cao nhất':'Maximum tier reached', 'Đủ cấp':'Level reached', 'Chưa đủ cấp':'Level not reached', 'Công trình và khu đất vẫn cần được mua hoặc mở riêng.':'Buildings and land must still be purchased or unlocked separately.', 'Ô đất ban đầu':'Starting plots',
  'Cây anh đào':'Cherry tree', 'Cây phong đỏ':'Red maple', 'Cây liễu':'Willow tree', 'Cây táo cảnh':'Decorative apple tree', 'Cây cổ thụ':'Ancient tree', 'Cây thông tuyết':'Snowy pine', 'Khóm hoa tulip':'Tulip bed', 'Khóm hoa lavender':'Lavender bed', 'Bụi hoa hồng':'Rose bush', 'Bụi cây xanh':'Green shrub', 'Thảm hoa dại':'Wildflower bed', 'Đá cảnh':'Garden rock', 'Hồ cá cảnh':'Decorative fish pond',
  'Tự động': 'Auto', 'Hiệu năng': 'Performance', 'Trung bình': 'Medium', 'Cao': 'High', 'Đang sử dụng': 'Currently using',
  'Đơn Làng':'Village orders', 'Tàu Hỏa':'Train', 'Cảng Thuyền Buồm':'Sailing port', 'Chuỗi Combo':'Combo streak', 'Rương thưởng':'Reward chests', 'Nhận rương':'Claim chest', 'Đơn nông sản':'Produce order', 'Hủy đơn':'Cancel order', 'Đơn mới sau':'Next order in', 'Tàu đang ở ga':'Train at station', 'Tàu đang trên đường':'Train on the way', 'Toa hàng':'Cargo carriage', 'Đã chất hàng':'Loaded', 'Chất hàng':'Load cargo', 'Chưa có thuyền tại cảng.':'No ship is docked.', 'Kho đã đầy hoặc chưa có rương.':'Storage is full or no chest is ready.', 'Không đủ hàng, kho đầy hoặc tàu chưa ở ga.':'Not enough goods, storage is full, or the train is away.',
  'Nhiệm vụ hôm nay':'Daily quests', 'Thành tựu':'Achievements', 'Hoạt động thôn làng':'Village activities', 'Làm mới mỗi ngày theo UTC.':'Resets daily at midnight UTC.',
  'Thu hoạch nông sản':'Harvest crops', 'Thu thành phẩm':'Collect products', 'Hoàn thành đơn hàng':'Complete orders', 'Bán hàng tại chợ':'Sell at the market', 'Kiếm tiền từ bán hàng':'Earn from sales',
  'Doanh thu':'Revenue', 'Chuyến tàu xuất khẩu':'Export train trips', 'Diện tích canh tác':'Farm plots', 'Công trình đã xây':'Buildings constructed', 'Hạng Đồng':'Bronze', 'Hạng Bạc':'Silver', 'Hạng Vàng':'Gold', 'Nhận thưởng':'Claim reward',
  'Hàng đợi sản xuất':'Production queue', 'Mở thêm ô':'Unlock another slot', 'Công thức':'Recipes', 'Tăng tốc':'Speed up', 'Nâng cấp công trình':'Upgrade building',
  'Không đủ nguyên liệu hoặc hàng chờ đã đầy.':'Not enough ingredients or the queue is full.', 'Sản phẩm chưa xong hoặc kho đã đầy.':'The product is not ready or storage is full.', 'Đã thu hoạch thành phẩm.':'Product collected.', 'Kho đã đầy.':'Storage is full.',
  'Nông trại':'Farm', 'Mở rộng kho (+100 sức chứa)':'Expand storage (+100 capacity)', 'Vật phẩm trong kho':'Stored items', 'Số lượng':'Quantity', 'Bán nhanh':'Quick sell',
  'Sạp Bán Lẻ':'Retail stall', 'Đăng bán':'List for sale', 'Nhận doanh thu':'Collect revenue', 'Không thể đăng bán.':'Unable to list the item.', 'Khách chưa mua hàng.':'The customer has not bought it yet.', 'Sẵn sàng':'Ready',
  'Khách đã mua hàng; nhận doanh thu tại chợ.':'A customer bought your item; collect the proceeds at the market.',
  'Hãy thu hoạch hàng đợi trước khi tháo xưởng.':'Collect the production queue before removing the workshop.',
  'Ô trống':'Empty slot',
  'Lợi nhuận':'Profit',
  'Bày bán nông sản tại chợ':'List produce at the market',
  'Nhà máy, lò rèn, nhà hàng và chợ có thể sử dụng sau khi đặt.':'Factories, forges, restaurants, and markets can be used after placement.',
  'Sữa đóng hộp':'Milk carton', 'Bánh nướng':'Baked goods', 'Nước ép dâu':'Strawberry juice', 'Nước ép dưa hấu':'Watermelon juice', 'Món ăn nhà hàng':'Restaurant meal', 'Suất ăn nhanh':'Fast-food meal', 'Bộ công cụ':'Tool kit', 'Đinh sắt':'Iron nails', 'Ván gia cố':'Reinforced planks',
  'Đã hết nước.': 'Out of water.',
  '↑↓←→ Xoay góc nhìn · Kéo chuột phải hoặc giữ Space + kéo': '↑↓←→ Rotate view · Right-drag or hold Space and drag',
  'CÀI ĐẶT': 'SETTINGS', 'Hiệu ứng thời tiết': 'Weather effects', 'Sương mù xa': 'Distant fog', 'Chỉ làm mờ nhẹ cảnh vật rất xa.': 'Adds a light haze only to distant scenery.', 'Đang bật': 'On', 'Đang tắt': 'Off',
  'Chất lượng đồ họa': 'Graphics Quality',
  'Điện ảnh (Ultra)': 'Cinema Ultra',
  'Cao (High)': 'High',
  'Mượt (Performance)': 'Performance',
  'Ánh sáng phim': 'Cinematic Mood',
  'Sương sớm bình minh': 'Alpine Dawn Mist',
  'Nắng chiều Golden Hour': 'Golden Hour',
  'Hoàng hôn rực lửa': 'Alpenglow Sunset',
  'Đêm trăng thung lũng': 'Moonlit Valley',
  'Góc máy': 'Camera Lens',
  'Xây dựng (Trên cao)': 'Build (Top-Down)',
  'Chụp ảnh (DoF)': 'Photo Mode (DoF)',
  'Chế độ máy ảnh': 'Camera mode', 'Điện ảnh': 'Cinematic', 'Xây dựng (nhìn từ trên)': 'Build (top down)', 'Theo sát': 'Follow', 'Chế độ chụp ảnh': 'Photo mode', 'Thoát chế độ chụp ảnh': 'Exit photo mode',
  'TỰ ĐỘNG HÓA · LV. 5': 'AUTOMATION · LV. 5', 'Thuê nhân công': 'Hire workers', 'Phí $50/người/ngày (24 giờ thực), trả trước và tự gia hạn. Khi không đủ tiền, nhân công sẽ dừng làm việc. Tự động ngoại tuyến tối đa 24 giờ; sau đó nhân công dừng khi hết hạn đã trả.': '$50 per worker per real 24-hour day, paid in advance and renewed automatically. Workers stop when funds run out. Offline work is limited to 24 hours; afterward workers stop when their paid term expires.', 'Đạt cấp 5 để mở tính năng tự động.': 'Reach level 5 to unlock automation.', 'Nông dân trồng trọt': 'Crop farmer', 'Gieo hạt, lấy nước, tưới và thu hoạch': 'Plants, refills water, waters and harvests', 'Công nhân chăn nuôi': 'Livestock worker', 'Chăm sóc chuồng gà, bò, cừu · thêm sản phẩm': 'Tends chickens, cows and sheep · extra products', 'Công nhân lò bánh mì': 'Bakery worker', 'Tự xếp hàng chờ bánh mì': 'Automatically queues bakery production', 'Công nhân xưởng sữa': 'Dairy worker', 'Tự xếp hàng chờ phô mai': 'Automatically queues cheese production', 'Đã trả đến:': 'Paid until:', 'Ngừng thuê': 'Dismiss', 'Thuê · $50/ngày': 'Hire · $50/day', 'Cần $50 để thuê nhân công.': 'Hiring a worker costs $50.',
  'Vòi phun nước': 'Sprinkler', 'Thời tiết': 'Weather', 'Giếng nước': 'Water well', 'Kho hàng': 'Storage', 'CÔNG TRÌNH': 'BUILDING', 'Dung tích +5': 'Capacity +5', 'Sức chứa +15': 'Capacity +15', 'Thời gian chu kỳ giảm 15% mỗi cấp': 'Cycle time reduced by 15% per level', 'Đã đạt cấp tối đa': 'Maximum level reached', 'Nâng cấp': 'Upgrade', 'Không đủ tiền hoặc nguyên liệu.': 'Not enough money or materials.', 'Hàng chờ đã đầy.': 'Queue is full.', 'Hàng chờ': 'Queue', 'Thêm vào hàng chờ': 'Add to queue', 'Tưới & Gieo': 'Water & plant', 'Thu hoạch': 'Harvest', 'Quản lý xưởng & Chuồng thú': 'Manage workshops & animals', 'ĐÃ THUÊ': 'HIRED', 'Tốc độ': 'Speed', 'Thuyền VIP': 'VIP boat', 'Giao thuyền VIP': 'Deliver VIP boat', 'Thuyền đã rời bến.': 'The boat has departed.', 'Đã giao đơn thuyền VIP!': 'VIP order delivered!', 'phút': 'minutes', 'Đã bật hiệu ứng thời tiết.': 'Weather effects enabled.', 'Đã tắt hiệu ứng thời tiết.': 'Weather effects disabled.', 'Sự kiện': 'Events', 'Nhân đôi XP': 'Double XP', 'Giảm 25% giá nâng cấp': '25% upgrade discount', 'Lưu sự kiện': 'Save events', 'Đã cập nhật sự kiện.': 'Events updated.', 'Không thể cập nhật sự kiện.': 'Could not update events.', 'Không thể tải sự kiện. Hãy cài migration sự kiện.': 'Could not load events. Apply the events migration.',
  '↑↓←→ Xoay góc nhìn · Giữ Space + kéo chuột': '↑↓←→ Rotate view · Hold Space and drag', 'Phóng to': 'Zoom in', 'Thu nhỏ': 'Zoom out', 'Đặt lại góc nhìn': 'Reset view', 'Bản đồ nông trại': 'Farm map',
  'Nhấn R để xoay, kéo hoặc nhấn ô xanh để đặt.': 'Press R to rotate, drag or click a green cell to place.', 'Chọn hoặc kéo vật thể, đường, hàng rào; nhấn R để xoay.': 'Select or drag objects, paths and fences; press R to rotate.',
  'Thác nước': 'Waterfall', 'Thung lũng núi': 'Mountain valley',
  'Trang trí': 'Decorations', 'Xe nông nghiệp': 'Farm vehicles', 'Máy cày': 'Tractor', 'Đường và hàng rào': 'Paths and fences',
  'Đã xoay hướng hàng rào.': 'Fence direction rotated.', 'Đường thẳng': 'Straight path', 'Đã xoay hướng đường.': 'Path direction rotated.',
  'Bộ sưu tập mô hình': 'Model collection', 'Bản trang trí. Công trình hoạt động, hạt giống và nhân công có ở mục riêng.': 'Decorative models. Functional buildings, seeds and workers are available in their own sections.', 'Nhà & công trình': 'Buildings', 'Vật nuôi & nhân vật': 'Animals & characters', 'Cây trồng & cây cối': 'Crops & trees', 'Nông sản & thực phẩm': 'Produce & food', 'Cầu, bến & cảnh quan': 'Bridges, docks & scenery', 'MÔ HÌNH TRANG TRÍ': 'DECORATIVE MODEL', 'Mô hình trang trí, không tạo tài nguyên hoặc thu nhập.': 'A decorative model; it does not produce resources or income.', 'Chọn ô trống để đặt mô hình trang trí.': 'Choose an empty cell for the decorative model.', 'Đã đặt mô hình trang trí.': 'Decorative model placed.', 'Khách sạn Hostel': 'Hostel', 'Nhà phố': 'Town house', 'Chợ nông sản': 'Farm market', 'Nhà nông trại': 'Farmhouse', 'Nhà máy chế biến': 'Processing factory', 'Chuồng trại': 'Stable', 'Chuồng mở': 'Open barn', 'Nhà kho': 'Barn', 'Bồn chứa nước': 'Water tank', 'Bò mẫu 2': 'Cow variant', 'Cây thông': 'Pine', 'Cây cà rốt': 'Carrot plant', 'Cây bắp': 'Corn plant', 'Cây hướng dương': 'Sunflower plant', 'Cây dâu minh họa': 'Strawberry plant model', 'Cây dưa minh họa': 'Watermelon plant model', 'Trái dâu tây': 'Strawberry fruit', 'Trái dưa hấu': 'Watermelon fruit', 'Bánh ngọt': 'Cake', 'Hộp sữa': 'Milk carton', 'Bàn đồ ăn': 'Food table', 'Thuyền buồm': 'Sailboat', 'Dãy núi': 'Mountains',
  'Quầy đồ ăn nhanh': 'Fast-food stand', 'Bán đồ ăn nhanh': 'Sells fast food',
  'Nhà ở': 'Houses', 'NHÀ Ở': 'HOUSES', 'Nhà lớn': 'Large house', 'Nhà nhỏ': 'Small house', 'Nhà gỗ': 'Wooden cabin', 'Nhà trang trí cho thung lũng.': 'Decorative houses for the valley.', 'Chọn ô trống để xây nhà.': 'Choose an empty cell to build a house.', 'Đã xây nhà thành công.': 'House built successfully.',
  'Bến thuyền': 'Boat dock',
  'Công trình nước': 'Water facilities', 'Giếng nước nhỏ': 'Small water well', 'Bồn chứa nước lớn': 'Large water tank', 'dung tích': 'capacity', 'Chọn ô trống để đặt công trình nước.': 'Choose an empty cell for the water facility.', 'Đã xây công trình nước.': 'Water facility built.', 'Đã lấy đầy nước.': 'Water refilled.',
  'Xây cầu qua sông': 'Build river bridges', 'Chọn một vị trí trên sông giữa hai bờ đã mở.': 'Choose a river crossing between two unlocked banks.', 'Cầu gỗ': 'Wooden bridge', 'Cầu đường lớn': 'Wide road bridge', 'Chọn vị trí trên sông để xây cầu.': 'Choose a river crossing for the bridge.', 'Chọn ô xanh trên sông để xây cầu.': 'Choose a green cell on the river to build a bridge.', 'Cần mở khóa cả hai bờ sông.': 'Unlock both riverbanks first.', 'Không thể xây cầu tại vị trí này.': 'A bridge cannot be built here.', 'Đã xây cầu thành công.': 'Bridge built successfully.',
  'Đồng Cỏ Phía Tây': 'West Meadow', 'Đồi Du Lịch Phía Đông': 'East Tourism Hills', 'Thảo Nguyên Phía Nam': 'South Meadow', 'Cao Nguyên Phía Bắc': 'North Highlands', 'Nhà hàng': 'Restaurant', 'Đón khách du lịch': 'Welcome tourists', 'Phục vụ du khách': 'Serve visitors', 'thu': 'earn', 'Chọn ô trống để xây công trình.': 'Choose an empty cell to build.', 'Thu nhập tăng và thời gian phục vụ giảm mỗi cấp': 'Income increases and service time decreases each level',
  'Khu Trung Tâm': 'Central Farm', 'Bờ Tây Qua Sông': 'West Riverbank', 'Vườn Đồi Phía Bắc': 'North Orchard', 'Bến Sông Giao Thương': 'South Trading Dock',
  'Phân khu': 'Zones', 'Ô ruộng & Trang trí': 'Plots & Decorations', 'Mua ô ruộng': 'Buy farm plot', 'Gạch lát đường': 'Paving', 'Hàng rào gỗ': 'Wooden fence', 'Gỗ': 'Wood', 'Đá': 'Stone', 'Xoay': 'Rotate',
  'Chưa đủ cấp để mở khu này.': 'Your level is too low to unlock this zone.', 'Chưa đủ tiền để mở khu này.': 'Not enough money to unlock this zone.', 'Chưa đủ tiền.': 'Not enough money.', 'Chọn ô trống để đặt.': 'Choose an empty cell to place it.', 'Đã đặt thành công.': 'Placed successfully.', 'Cần $20 để khai hoang.': 'Clearing costs $20.', 'Dọn chướng ngại vật với giá $20?': 'Clear this obstacle for $20?', 'Nhận 2 Gỗ và 15 XP': 'Received 2 wood and 15 XP', 'Nhận 2 Đá và 15 XP': 'Received 2 stone and 15 XP', 'Mở': 'Unlock', 'với giá': 'for',
  'Sắp xếp nông trại': 'Arrange your farm', 'Sắp xếp': 'Arrange', 'Đóng sắp xếp': 'Close layout mode', 'Trống · đặt được': 'Free · available', 'Chưa mở khóa': 'Locked', 'Đã chiếm · không đặt được': 'Occupied · unavailable', 'Kéo đến ô xanh rồi thả, hoặc nhấn ô xanh để đặt.': 'Drag to a green cell and release, or click a green cell.', 'Giữ và kéo chuồng, công trình hoặc ô ruộng đã mở đến ô xanh.': 'Drag an unlocked building or plot to a green cell.', 'Ô này không thể đặt vật thể.': 'Cannot place an object here.', 'Đã di chuyển thành công.': 'Moved successfully.',
  'Thung lũng': 'Valley of', 'THUNG LŨNG LAUTERBRUNNEN': 'LAUTERBRUNNEN VALLEY', 'GOD VALLEY · THUNG LŨNG LAUTERBRUNEN': 'GOD VALLEY · LAUTERBRUNEN VALLEY',
  'TIỀN MẶT': 'CASH', 'CẤP ĐỘ': 'LEVEL', 'KHO HÀNG': 'STORAGE',
  'Chào mừng, nông dân!': 'Welcome, farmer!',
  'Nhấn vào giếng nước rồi nhấn vào ô đất để trồng trọt.': 'Choose seeds, plant a plot, then use the well to water your crops.',
  'Cửa hàng hạt giống': 'Seed shop', 'Cửa hàng': 'Shop', 'Xây dựng': 'Build', 'Đơn hàng': 'Orders',
  'Thuê nông dân': 'Hire farmer', 'Toàn cảnh': 'Overview',
  'THỊ TRẤN LAUTERBRUNNEN': 'LAUTERBRUNNEN MARKET', 'XƯỞNG & CÔNG TRÌNH': 'WORKSHOPS & BUILDINGS',
  'Phát triển trang trại': 'Grow your farm', 'HỘI ĐỒNG THƯƠNG NHÂN': 'MERCHANT COUNCIL',
  'Đơn hàng hôm nay': "Today's orders", 'Mẹo: Tưới nước giúp cây lớn nhanh gấp đôi.': 'Tip: Watering makes crops grow twice as fast.',
  'Cà rốt': 'Carrot', 'Ngô vàng': 'Corn', 'Hướng dương': 'Sunflower', 'Dưa hấu': 'Watermelon', 'Dâu tây': 'Strawberry',
  'Chuồng gà': 'Chicken coop', 'Chuồng bò': 'Cow barn', 'Chuồng cừu': 'Sheep pen', 'Lò bánh mì': 'Bakery', 'Xưởng sữa': 'Dairy', 'Sạp nông sản': 'Farm stand',
  'Bữa sáng đồng quê': 'Country breakfast', 'Giỏ rau hội chợ': 'Market basket', 'Tiệc dâu mùa hè': 'Summer strawberry party', 'Bếp trưởng gọi món': "Chef's order",
  'MỞ RỘNG': 'EXPAND', 'KHU MỚI': 'NEW AREA', 'CHĂN NUÔI': 'LIVESTOCK', 'CHỢ': 'MARKET', 'THU HOẠCH': 'HARVEST',
  'ĐÃ MỞ': 'UNLOCKED', 'Bệ mở rộng': 'Expansions', 'Tự động bán nông sản': 'Automatically sells produce', 'Trứng': 'Egg', 'Sữa': 'Milk', 'Len': 'Wool', 'Bánh': 'Cake', 'Phô mai': 'Cheese', 'Tạo': 'Produces', 'mỗi': 'every', 'bán': 'sell', 'Cấp': 'Level', 'Giao hàng': 'Deliver',
  'Chưa đủ tiền để xây công trình này.': 'Not enough money to build this.', 'đã sẵn sàng!': 'is ready!',
  'Bệ này cần thêm vốn đầu tư.': 'You need more money to unlock this area.', 'Khu đất mới đã được mở khóa!': 'A new area has been unlocked!',
  'Kho chưa đủ nông sản cho đơn này.': 'Not enough items in storage for this order.', 'Đơn hàng hoàn thành!': 'Order completed!',
  'Đã lấy đầy nước — chọn một ô cây để tưới.': 'Water is full — choose a crop to water.',
  'Thu hoạch thành công!': 'Harvest complete!', 'Không đủ tiền mua hạt giống.': 'Not enough money to buy seeds.', 'Đã gieo': 'Planted',
  'Tưới nước — cây lớn nhanh gấp đôi!': 'Watered — crops grow twice as fast!', 'Cây đang lớn, hãy tưới nước để tăng tốc.': 'Your crop is growing. Water it to speed it up.',
  'Dùng kéo chuột để xem toàn cảnh.': 'Drag to explore the farm.', 'Nông dân đang làm việc hết mình!': 'Your farmer is already working!',
  'Thuê nông dân cần $480.': 'Hiring a farmer costs $480.', 'Nông dân AI đã gia nhập đội!': 'A farmer has joined your team!',
  'Đăng nhập Google': 'Sign in with Google', 'Xem tài khoản đã đăng nhập': 'View signed-in account', 'Tài khoản của bạn': 'Your account',
  'Kết nối nông trại': 'Connect your farm', 'Nông trại của bạn đã được kết nối với tài khoản này.': 'Your farm is connected to this account.',
  'Lưu tiến trình và trở lại nông trại trên thiết bị khác.': 'Save your progress and return to your farm on another device.',
  'Đã đăng nhập': 'Signed in', 'Nông dân Sunnybrook': 'Sunnybrook farmer', 'Nông dân': 'Farmer', 'Sao chép': 'Copy', 'Đã sao chép': 'Copied', 'Chọn ID để sao chép': 'Select ID to copy',
  'Mã khuyến mãi': 'Promo codes', 'Nhập mã của bạn': 'Enter your code', 'Nhận quà': 'Redeem',
  'Liên kết với Google': 'Link Google account', 'Giữ nông trại khách hiện tại': 'Keep your current guest farm',
  'Đăng nhập tài khoản đã có': 'Sign in to an existing account', 'Mở nông trại đã liên kết với Google': 'Open a farm already linked to Google',
  'Hoàn tất': 'Done', 'Quản trị nông trại': 'Farm administration', 'Quản trị': 'Admin', 'Đóng': 'Close',
  'Đang đồng bộ nông trại…': 'Syncing farm…', 'Không thể đồng bộ nông trại. Hãy kiểm tra kết nối và thử lại.': 'Unable to sync your farm. Check your connection and try again.',
  'Nhận thành công': 'Successfully received', 'Không thể nhận quà.': 'Unable to redeem the code.',
  'Chưa xác định được kết quả. Hãy tải lại trang khi có mạng để đồng bộ trước khi tiếp tục.': 'The result is unknown. Reload once connected to sync before continuing.',
  'Cần cấu hình Supabase Cloud để đăng nhập Google.': 'Configure Supabase Cloud to sign in with Google.', 'Không thể đăng nhập Google. Vui lòng thử lại.': 'Google sign-in failed. Please try again.',
  'Không thể mở quản trị.': 'Unable to open administration.', 'Không thể khôi phục phiên đăng nhập. Dữ liệu trên máy vẫn được giữ.': 'Unable to restore your session. Local data has been kept.',
  'Không thể khôi phục phiên cũ. Dữ liệu trên máy vẫn được giữ lại.': 'Unable to restore the previous session. Local data has been kept.',
  'Không thể đồng bộ nông trại trước khi chuyển tài khoản.': 'Unable to sync your farm before switching accounts.',
  'Mã không hợp lệ hoặc đã hết hạn': 'The code is invalid or has expired', 'Mã đã hết lượt sử dụng': 'This code has no uses left', 'Bạn đã sử dụng mã này': 'You have already redeemed this code', 'Nông trại chưa được đồng bộ': 'Your farm has not been synced', 'Vui lòng đăng nhập': 'Please sign in',
  'Đang kiểm tra quyền truy cập…': 'Checking access…', 'Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại trang.': 'Unable to check your session. Please reload.',
  'Không kiểm tra được quyền quản trị. Hãy cài migration Supabase và thử lại.': 'Unable to check admin access. Apply the Supabase migration and retry.',
  'Đăng nhập bằng email của tài khoản quản trị.': 'Sign in with your administrator email.', 'Mật khẩu': 'Password', 'Đăng nhập quản trị': 'Admin sign in',
  'Đăng nhập bằng email và mật khẩu đã tạo trong Supabase Authentication.': 'Sign in with the email and password created in Supabase Authentication.',
  'Tài khoản đã đăng nhập nhưng chưa được cấp quyền quản trị. Hãy cấp quyền trong Supabase hoặc đăng nhập tài khoản khác.': 'This account is signed in but has not been granted admin access. Grant access in Supabase or sign in to another account.',
  'Email hoặc mật khẩu không đúng. Tài khoản cần được tạo trong Supabase Authentication.': 'Incorrect email or password. The account must exist in Supabase Authentication.',
  'Email chưa được xác nhận trong Supabase Authentication.': 'The email is not confirmed in Supabase Authentication.',
  'Đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.': 'Too many attempts. Please wait and try again.',
  'Không thể đăng nhập. Kiểm tra kết nối và cấu hình Supabase, rồi thử lại.': 'Unable to sign in. Check your connection and Supabase configuration, then try again.',
  'Không kiểm tra được quyền quản trị. Hãy kiểm tra migration, kết nối và cấu hình Supabase trên Vercel.': 'Unable to check admin access. Check the migration, connection, and Vercel Supabase configuration.',
  'Không thể đăng nhập. Hãy kiểm tra tài khoản và mật khẩu.': 'Sign-in failed. Check your email and password.',
  'Quản lý mã khuyến mãi và xem thông tin người chơi.': 'Manage promo codes and view player information.', 'Người chơi': 'Players', 'Đang tải…': 'Loading…',
  'Không thể tải danh sách người chơi.': 'Unable to load players.', 'Không thể tải mã khuyến mãi.': 'Unable to load promo codes.',
  'Tên': 'Name', 'Tiền thưởng': 'Reward', 'Số lượt': 'Usage limit', 'Tạo mã': 'Create code', 'Đã dùng': 'Used', 'Trạng thái': 'Status',
  'Không tạo được mã. Kiểm tra mã trùng hoặc dữ liệu nhập.': 'Unable to create code. Check for duplicates or invalid values.',
  'Đã tạo mã khuyến mãi.': 'Promo code created.', 'Đang bật · Tắt': 'Enabled · Disable', 'Đã tắt · Bật': 'Disabled · Enable', 'Không thể cập nhật mã.': 'Unable to update code.',
  'Tiền': 'Money', 'Mã': 'Code',
  'Chưa cấu hình Supabase cho trang quản trị.': 'Supabase is not configured for the admin page.', 'Đang mở trang quản trị…': 'Opening administration…',
  'Không thể mở trang quản trị. Vui lòng tải lại trang.': 'Unable to open administration. Please reload.', 'Quay về nông trại': 'Back to the farm',
};
Object.assign(translations, {
  'Điều khiển': 'Controls',
  'Mở rộng hướng dẫn': 'Expand guide',
  'Thu gọn hướng dẫn': 'Collapse guide',
  'Tắt âm thanh': 'Mute sound',
  'Bật âm thanh': 'Enable sound',
  'Giao thông xe cộ': 'Vehicle traffic', 'Khách du lịch đang tham quan': 'Tourists visiting', 'Doanh thu du lịch': 'Tourism revenue',
  'Chỉ ẩn hoặc hiện xe; du khách và doanh thu vẫn hoạt động.': 'Only vehicle visibility changes; tourists and revenue remain active.',
  'Ánh sáng': 'Lighting',
  'Nắng trong Alps': 'Clear Alpine day',
  'Bình minh': 'Dawn',
  'Giờ vàng': 'Golden hour',
  'Hoàng hôn': 'Sunset',
  'Đêm trăng': 'Moonlight',
  'QUY HOẠCH THUNG LŨNG': 'VALLEY TOWN PLAN', 'Quy hoạch': 'Town plan', 'lô': 'lots', 'phút': 'min',
  'Mở khóa nhanh các lô đủ điều kiện': 'Unlock eligible lots', 'Đi tới': 'Go to',
  'Sẵn sàng mở khóa': 'Ready to unlock', 'Không có lô phù hợp để mở.': 'No lots can be unlocked.',
  'Đã mở lô quy hoạch.': 'Town lot unlocked.', 'Lô đã mở.': 'Lot already unlocked.',
  'Chưa đủ cấp.': 'Level too low.', 'Không đủ chỗ trống cho công trình.': 'Not enough clear space for the buildings.',
  'Làng Chalet Ven Sông': 'Riverside Chalet Village', 'Phố Thương Mại & Ẩm Thực': 'Commerce and Dining',
  'Khu Trang Trại & Chăn Nuôi': 'Farms and Livestock', 'Khu Nhà Máy & Chế Biến': 'Industry and Processing', 'Khu Nghỉ Dưỡng Alps': 'Alpine Resort',
  'Chalet ven sông': 'Riverside chalet', 'Phố thương mại': 'Commerce district', 'Trang trại I': 'Farm I', 'Trang trại II': 'Farm II', 'Trang trại III': 'Farm III',
  'Chế biến': 'Processing', 'Nghỉ dưỡng': 'Resort',
  'Phố cổ phía Nam': 'South Old Town', 'Chợ đêm phía Nam': 'South Night Market', 'Quảng trường ẩm thực': 'Food Square',
  'Công nghiệp phía Nam': 'South Industry', 'Resort bờ suối': 'Creekside Resort', 'Biệt thự phía Nam': 'South Villas',
  'Mở khóa': 'Unlock', 'Đã mở': 'Unlocked', 'công trình?': 'buildings?',
  'Tự động sắp xếp gọn đẹp': 'Arrange buildings automatically', 'Hoàn tác sắp xếp': 'Undo arrangement',
  'Sắp xếp tự động': 'Arrange automatically', 'Không có công trình phù hợp để sắp xếp.': 'No buildings can be arranged.',
  'Bố cục đã thay đổi, hãy thử lại.': 'The layout changed. Please try again.', 'Đã sắp xếp công trình.': 'Buildings arranged.',
  'Không thể hoàn tác vì vị trí hoặc công trình đã thay đổi.': 'Cannot undo because a building or its previous location has changed.',
  'Vòng quay': 'Ferris wheel', 'Vòng ngựa gỗ': 'Carousel', 'Đài phun nước': 'Fountain', 'Tượng': 'Statue', 'Đèn đường': 'Street lamp', 'Nhà kính': 'Greenhouse',
});
const entries = Object.entries(translations).sort((a, b) => b[0].length - a[0].length);
export function tr(text: string): string {
  if (language === 'vi') return text;
  let value = text;
  for (const [vi, en] of entries) value = value.split(vi).join(en);
  return value;
}

function translateNode(root: Node) {
  if (language !== 'en') return;
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script,style,code,.accountName,.accountEmail,.authButton.signedIn,tbody td:not(:has(button))')) return;
      const translated = tr(node.nodeValue || '');
      if (translated !== node.nodeValue) node.nodeValue = translated;
    } else if (node instanceof Element) {
      for (const name of ['placeholder', 'aria-label', 'title']) {
        const value = node.getAttribute(name);
        if (value) { const translated = tr(value); if (translated !== value) node.setAttribute(name, translated); }
      }
      node.childNodes.forEach(visit);
    }
  };
  visit(root);
}

export function startTranslations() {
  document.documentElement.lang = language;
  if (language !== 'en') return;
  translateNode(document.body);
  new MutationObserver(records => records.forEach(record => {
    if (record.type === 'characterData') translateNode(record.target);
    record.addedNodes.forEach(translateNode);
    if (record.type === 'attributes') translateNode(record.target);
  })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
}

export function createLanguageSwitcher(): HTMLSelectElement {
  const select = document.createElement('select');
  select.className = 'languageSwitcher';
  select.setAttribute('aria-label', language === 'vi' ? 'Ngôn ngữ' : 'Language');
  select.innerHTML = '<option value="vi">🇻🇳 Tiếng Việt</option><option value="en">🇬🇧 English</option>';
  select.value = language;
  select.addEventListener('change', () => { localStorage.setItem(KEY, select.value); window.location.reload(); });
  return select;
}
