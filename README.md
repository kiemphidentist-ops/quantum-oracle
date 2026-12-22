# Quantum Oracle

Web app (PWA) theo dõi tín hiệu Long/Short cho các cặp USDT trên Binance (Spot và Futures). HTML, CSS và JavaScript thuần, không cần build.

- Netlify tự đưa bản mới lên mỗi khi nhánh `main` có commit mới (cấu hình trong `netlify.toml`).
- Dữ liệu lấy từ API công khai của Binance. App không cần và không lưu mật khẩu, mã 2FA hay API key.
- Mỗi bản phát hành đổi tên bộ nhớ đệm trong `sw.js` để điện thoại nhận bản mới.

## Giao dịch thử và bảng điểm

- Giao dịch thử bằng tiền ảo theo giá thật: lưu trên máy (localStorage). Lệnh tự khớp theo nến 1 giờ đã đóng và giá hiện tại, chạm chốt lời 1 thì chốt một nửa và dời cắt lỗ về giá vào, tính phí Binance (Spot 0,1%, Futures 0,05% mỗi chiều). Nếu một nến chạm cả cắt lỗ và chốt lời, tính cắt lỗ trước.
- Bảng điểm tín hiệu: tải khoảng 1000 nến 4H và 3200 nến 1H của 30 coin vốn hóa lớn nhất, chạy lại công thức tín hiệu ở mỗi mốc chỉ với dữ liệu có tới lúc đó, so với vào lệnh ngẫu nhiên cùng cách quản lý lệnh. Tự chấm lại mỗi ngày.
- Sổ tín hiệu thật: app tự ghi mỗi tín hiệu LONG/SHORT mới khi đang mở và chấm khi có kết quả (localStorage `qo.sig.v1`).

## Máy tính khối lượng và giới hạn lỗ mỗi ngày

- Khối lượng = số tiền chấp nhận mất ÷ (khoảng cách từ giá vào tới cắt lỗ + phí mua và bán), nên nếu chạm cắt lỗ thì lỗ cả phí đúng bằng % rủi ro đã chọn. Giao dịch thử dùng cùng cách tính.
- Bảng đòn bẩy 1x đến 50x: ký quỹ cần và giá thanh lý ước tính cho chế độ Isolated theo công thức của Binance (ký quỹ duy trì lấy thận trọng: BTC, ETH 0,5%; coin khác 1%). Gợi ý mức thấp nhất mà giá thanh lý cách giá vào ít nhất 2 lần khoảng cắt lỗ và ký quỹ không quá nửa vốn.
- Giới hạn lỗ mỗi ngày (mặc định 3% vốn đầu ngày hoặc 3 lệnh thua liên tiếp, tính theo giờ trên máy): chạm giới hạn thì khóa lệnh thử mới tới hết ngày; lệnh thật tính theo nhật ký (R × % rủi ro mỗi lệnh) và chỉ nhắc.

## Nguồn dữ liệu

- Giá, nến, funding, OI: API công khai của Binance (Spot `data-api.binance.vision`, Futures `fapi.binance.com`). Chỉ lấy cặp USDT đang giao dịch; bỏ đồng ổn định, cổ phiếu token hóa (bStocks), hợp đồng cổ phiếu, hàng hóa, ngoại hối và mã đã ngừng giao dịch.
- Vốn hóa, tổng cung, lượng lưu hành: API công khai không cần khóa của CoinGecko (`/coins/markets`, 6 trang × 250 coin, lưu 12 giờ trên máy).
- Lịch mở khóa token: `data/unlocks.js`, trích từ trang công khai defillama.com/unlocks. Tác vụ hằng ngày làm mới file này; coin không có trong file được ghi là chưa có dữ liệu.

Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.
