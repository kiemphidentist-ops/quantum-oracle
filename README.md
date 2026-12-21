# Quantum Oracle

Web app (PWA) theo dõi tín hiệu Long/Short cho các cặp USDT trên Binance (Spot và Futures). HTML, CSS và JavaScript thuần, không cần build.

- Netlify tự đưa bản mới lên mỗi khi nhánh `main` có commit mới (cấu hình trong `netlify.toml`).
- Dữ liệu lấy từ API công khai của Binance. App không cần và không lưu mật khẩu, mã 2FA hay API key.
- Mỗi bản phát hành đổi tên bộ nhớ đệm trong `sw.js` để điện thoại nhận bản mới.

## Nguồn dữ liệu

- Giá, nến, funding, OI: API công khai của Binance (Spot `data-api.binance.vision`, Futures `fapi.binance.com`). Chỉ lấy cặp USDT đang giao dịch; bỏ đồng ổn định, cổ phiếu token hóa (bStocks), hợp đồng cổ phiếu, hàng hóa, ngoại hối và mã đã ngừng giao dịch.
- Vốn hóa, tổng cung, lượng lưu hành: API công khai không cần khóa của CoinGecko (`/coins/markets`, 6 trang × 250 coin, lưu 12 giờ trên máy).
- Lịch mở khóa token: `data/unlocks.js`, trích từ trang công khai defillama.com/unlocks. Tác vụ hằng ngày làm mới file này; coin không có trong file được ghi là chưa có dữ liệu.

Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.
