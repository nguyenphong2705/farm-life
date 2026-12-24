export type Language = 'vi' | 'en';
const KEY = 'sunnybrook-language';
export const language: Language = localStorage.getItem(KEY) === 'en' ? 'en' : 'vi';

// Vietnamese is the source language; translation never changes player data.
const translations: Record<string, string> = {
  'Vòi phun nước': 'Sprinkler', 'Thời tiết': 'Weather', 'Giếng nước': 'Water well', 'Kho hàng': 'Storage', 'CÔNG TRÌNH': 'BUILDING', 'Dung tích +5': 'Capacity +5', 'Sức chứa +15': 'Capacity +15', 'Thời gian chu kỳ giảm 15% mỗi cấp': 'Cycle time reduced by 15% per level', 'Đã đạt cấp tối đa': 'Maximum level reached', 'Nâng cấp': 'Upgrade', 'Không đủ tiền hoặc nguyên liệu.': 'Not enough money or materials.', 'Hàng chờ đã đầy.': 'Queue is full.', 'Hàng chờ': 'Queue', 'Thêm vào hàng chờ': 'Add to queue', 'Tưới & Gieo': 'Water & plant', 'Thu hoạch': 'Harvest', 'Quản lý xưởng & Chuồng thú': 'Manage workshops & animals', 'ĐÃ THUÊ': 'HIRED', 'Tốc độ': 'Speed', 'Thuyền VIP': 'VIP boat', 'Giao thuyền VIP': 'Deliver VIP boat', 'Thuyền đã rời bến.': 'The boat has departed.', 'Đã giao đơn thuyền VIP!': 'VIP order delivered!', 'phút': 'minutes', 'Đã bật hiệu ứng thời tiết.': 'Weather effects enabled.', 'Đã tắt hiệu ứng thời tiết.': 'Weather effects disabled.', 'Sự kiện': 'Events', 'Nhân đôi XP': 'Double XP', 'Giảm 25% giá nâng cấp': '25% upgrade discount', 'Lưu sự kiện': 'Save events', 'Đã cập nhật sự kiện.': 'Events updated.', 'Không thể cập nhật sự kiện.': 'Could not update events.', 'Không thể tải sự kiện. Hãy cài migration sự kiện.': 'Could not load events. Apply the events migration.',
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
