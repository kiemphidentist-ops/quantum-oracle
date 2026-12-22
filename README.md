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

## Tiên đoán giá đã được chấm điểm, xác suất thắng và độ nhạy theo BTC

- Vùng giá 24 giờ, 7 ngày và 30 ngày dùng mô hình biến động GARCH(1,1) (biến động vừa tăng mạnh thì vùng rộng ra, rồi dần trở về mức dài hạn) và phân phối Student-t (đuôi dày), thay cho độ lệch chuẩn cố định của 120 nến.
- Mỗi ngày, bảng điểm chạy lại công thức trên nến 4H khoảng 5 tháng và nến ngày gần 3 năm của 30 coin lớn, đếm xem vùng 50/80/95% thật sự chứa giá bao nhiêu lần, rồi hiệu chỉnh độ rộng (học trên 60% thời gian đầu, kiểm tra trên 40% sau). Độ nghiêng theo phổ xác suất bị tắt ở tầm nào mà nó không đoán hướng tốt hơn tung đồng xu.
- Xác suất chạm chốt lời 1 trước cắt lỗ cho từng tín hiệu: hồi quy logistic trên các lệnh đã chạy lại (điểm, mức, phía, R:R, khoảng cắt lỗ, nến xác nhận, vị trí so với vùng vào, xu hướng BTC, biến động hiện tại). Chỉ dùng khi kiểm tra walk-forward cho thấy nó dự đoán tốt hơn tỷ lệ chung; nếu không, app hiện tỷ lệ chung theo LONG/SHORT. Kèm mức hòa vốn và kỳ vọng theo R sau phí.
- Độ nhạy theo BTC (beta, tương quan) từ nến 4H khoảng 30 ngày, và bảng kịch bản 7 ngày khi BTC giảm mạnh, theo dự kiến hoặc tăng mạnh.

## Chế độ thị trường, dòng tiền chủ động, lệnh đang mở chạy cùng nhau

- Chế độ thị trường của từng coin trên khung 4H: xu hướng tăng, xu hướng giảm, đi ngang, nén chặt, biến động mạnh (từ hiệu suất xu hướng Kaufman 30 nến, độ dốc EMA50 theo ATR, độ rộng Bollinger so với 120 nến và biến động GARCH). Biểu tượng cạnh tên mã, cảnh báo khi tín hiệu đi ngược xu hướng của chính coin, bảng điểm chia kết quả LONG/SHORT theo từng chế độ.
- Dòng tiền mua/bán chủ động từ cột taker buy của nến Binance: % mua chủ động 20 nến, đường CVD dưới biểu đồ, phân kỳ CVD ở đỉnh/đáy mới. Ba đặc trưng mới (cùng chiều xu hướng của coin, dòng tiền ủng hộ lệnh, phân kỳ CVD) được đưa vào mô hình xác suất thắng; bảng điểm cho biết chúng có giúp ích sau phí hay không.
- Các lệnh đang mở (giao dịch thử và nhật ký): tương quan lợi suất 4H khoảng 30 ngày theo hướng lệnh, nhóm lệnh chạy cùng nhau, cặp triệt tiêu nhau, số lệnh độc lập tương đương; cảnh báo ngay trong hộp Giao dịch thử và máy tính khối lượng.
- Nhật ký có ô chốt lời; lệnh đang mở hiện vị trí giá giữa cắt lỗ và chốt lời, app báo khi giá còn dưới 25% quãng đường tới cắt lỗ hoặc chốt lời và khi đã chạm.
- Telegram: nút “Tự tìm chat id” (đọc getUpdates của bot sau khi người dùng bấm Start), hướng dẫn từng bước trong thẻ Cảnh báo, lỗi được giải thích rõ (token sai, chưa bấm Start).

## Nguồn dữ liệu

- Giá, nến, funding, OI: API công khai của Binance (Spot `data-api.binance.vision`, Futures `fapi.binance.com`). Chỉ lấy cặp USDT đang giao dịch; bỏ đồng ổn định, cổ phiếu token hóa (bStocks), hợp đồng cổ phiếu, hàng hóa, ngoại hối và mã đã ngừng giao dịch.
- Vốn hóa, tổng cung, lượng lưu hành: API công khai không cần khóa của CoinGecko (`/coins/markets`, 6 trang × 250 coin, lưu 12 giờ trên máy).
- Lịch mở khóa token: `data/unlocks.js`, trích từ trang công khai defillama.com/unlocks. Tác vụ hằng ngày làm mới file này; coin không có trong file được ghi là chưa có dữ liệu.

Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.
