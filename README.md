# Quantum Oracle

Web app (PWA) theo dõi tín hiệu Long/Short cho các cặp USDT trên Binance (Spot và Futures). HTML, CSS và JavaScript thuần, không cần build.

- Netlify tự đưa bản mới lên mỗi khi nhánh `main` có commit mới (cấu hình trong `netlify.toml`).
- Dữ liệu lấy từ API công khai của Binance. App không cần và không lưu mật khẩu, mã 2FA hay API key.
- Mỗi bản phát hành đổi tên bộ nhớ đệm trong `sw.js` để điện thoại nhận bản mới.

## Giao dịch thử và bảng điểm

- Giao dịch thử bằng tiền ảo theo giá thật: lưu trên máy (localStorage). Lệnh tự khớp theo nến 1 giờ đã đóng và giá hiện tại, chạm chốt lời 1 thì chốt một nửa và dời cắt lỗ về giá vào, tính phí Binance (Spot 0,1%, Futures 0,05% mỗi chiều). Nếu một nến chạm cả cắt lỗ và chốt lời, tính cắt lỗ trước.
- Bảng điểm tín hiệu: tải khoảng 1000 nến 4H và 3200 nến 1H của 30 coin vốn hóa lớn nhất, chạy lại công thức tín hiệu ở mỗi mốc chỉ với dữ liệu có tới lúc đó, so với vào lệnh ngẫu nhiên cùng cách quản lý lệnh. Tự chấm lại mỗi ngày.
- Sổ tín hiệu thật: app tự ghi mỗi tín hiệu LONG/SHORT mới khi đang mở và chấm khi có kết quả (localStorage `qo.sig.v1`).

## Nguồn dữ liệu

- Giá, nến, funding, OI: API công khai của Binance (Spot `data-api.binance.vision`, Futures `fapi.binance.com`). Chỉ lấy cặp USDT đang giao dịch; bỏ đồng ổn định, cổ phiếu token hóa (bStocks), hợp đồng cổ phiếu, hàng hóa, ngoại hối và mã đã ngừng giao dịch.
- Vốn hóa, tổng cung, lượng lưu hành: API công khai không cần khóa của CoinGecko (`/coins/markets`, 6 trang × 250 coin, lưu 12 giờ trên máy).
- Lịch mở khóa token: `data/unlocks.js`, trích từ trang công khai defillama.com/unlocks. Tác vụ hằng ngày làm mới file này; coin không có trong file được ghi là chưa có dữ liệu.

Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.
