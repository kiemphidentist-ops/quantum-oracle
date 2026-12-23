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

## Giá từng giây, hồ sơ khối lượng, cách thoát lệnh, bản tin sáng

- Giá trên bảng Long/Short cập nhật từng giây qua luồng WebSocket công khai của Binance (`!miniTicker` theo từng mã): Spot qua `wss://data-stream.binance.vision`, Futures qua `wss://fstream.binance.com/market/stream`. Chỉ đăng ký các dòng đang hiện trên màn hình, danh sách theo dõi, mã có cảnh báo giá và mã đang mở (tối đa 300 Spot, 200 Futures); ẩn app thì ngắt kết nối. Trạng thái (trong vùng vào, chờ giá, đã chạm cắt lỗ) và tiên đoán 24h đổi theo giá; điểm và kế hoạch chỉ tính lại khi nến 4H đóng (có đếm ngược). Báo khi giá mã đang theo dõi vừa vào vùng vào. Tắt được trong Cài đặt.
- Hồ sơ khối lượng 20 ngày (120 nến 4H, 40 mức giá): POC, vùng giá trị 70%, vùng giao dịch dày và mỏng. Vẽ ở cạnh phải biểu đồ, nhận xét trong chi tiết (có vùng dày đỡ phía sau điểm vào, chắn trước chốt lời 1 hay không). Hai đặc trưng mới vào mô hình xác suất thắng; bảng điểm cho biết chúng có giúp ích sau phí không.
- Bảng điểm so sánh 5 cách thoát lệnh trên cùng các lệnh (thoát hết ở chốt lời 1, chốt một nửa rồi chốt lời 2, chốt một nửa rồi cắt lỗ trượt 2 hoặc 3 ATR, chỉ cắt lỗ trượt) và 3 khoảng cắt lỗ (0,6, 0,8, 1,25 lần). Một cách chỉ được gọi là tốt hơn khi hơn ít nhất 0,05R mỗi lệnh và tốt hơn ở cả hai nửa giai đoạn. Kèm MAE/MFE (lệnh thắng đi ngược bao xa, lệnh thua từng có lãi bao nhiêu). Giao dịch thử có tùy chọn cắt lỗ trượt theo ATR; nhật ký gợi ý dời cắt lỗ cho lệnh thật đang lãi.
- Bản tin sáng: tóm tắt thị trường, 3 lệnh đáng chú ý nhất mỗi phía, mở khóa token 3 ngày tới, lệnh của người dùng, kết quả bảng điểm. Hiện trong app lần mở đầu mỗi ngày; gửi Telegram một lần mỗi ngày sau giờ đã chọn (mặc định 7 giờ), chỉ khi app đang mở và dùng giá thật.

## Cảnh báo từ Binance, tin vĩ mô, thanh lý, học máy

- Cảnh báo từ Binance: nhãn "Monitoring" (Binance đang theo dõi, có thể hủy niêm yết) và "Seed" lấy từ danh sách sản phẩm công khai của binance.com; lịch hủy niêm yết Spot đọc từ tiêu đề thông báo trong mục Delisting; hợp đồng Futures sắp ngừng nhận ra qua ngày giao (deliveryDate) trong exchangeInfo. Lưu trên máy 6 giờ. Mã sắp hủy niêm yết luôn đèn đỏ, có nhãn ⛔ trên bảng, hộp cảnh báo trong chi tiết và cảnh báo khi giao dịch thử hoặc tính khối lượng; mã bị theo dõi không bao giờ đèn xanh. Báo một lần (thông báo và Telegram) nếu người dùng đang theo dõi hoặc có lệnh với mã đó; bản tin sáng bỏ các mã này khỏi danh sách đáng chú ý.
- Lịch tin vĩ mô Mỹ (FOMC, CPI, NFP) từ 07/2026 tới 12/2027, theo giờ chính thức của federalreserve.gov và bls.gov đổi sang UTC (có tính giờ mùa hè), hiển thị theo giờ máy người dùng; lịch FOMC 2027 là dự kiến. Dòng nhắc trên bảng 48 giờ trước tin; cảnh báo trong chi tiết, khi giao dịch thử và khi tính khối lượng trong 24 giờ trước tin; mục lịch 3 ngày trong bản tin sáng. Bảng điểm tách lệnh mở trong 24 giờ trước tin (hoặc 4 giờ sau) với ngày thường; chỉ khi lệnh sát giờ tin kém hơn rõ (từ 30 lệnh, kém hơn 0,05R) đèn mới không bật xanh trước tin.
- Thanh lý: luồng `!forceOrder@arr` của Binance Futures qua cùng kết nối `/market`, ghi theo ô 5 phút, giữ 24 giờ trên máy (toàn sàn, từng mã, lệnh từ 100.000 $). Dòng giá từng giây hiện tổng thanh lý 1 giờ; chi tiết mỗi coin hiện thanh lý 1 giờ và 24 giờ kèm phần thời gian app đã ghi. Vùng thanh lý ước tính từ hợp đồng mở 4 giờ (`openInterestHist`, 30 ngày) và nến 4H: phần hợp đồng mở tăng thêm chia cho phía Long theo tỷ lệ mua chủ động, rải theo đòn bẩy 10/25/50/100 lần, bỏ các mức giá đã chạm; vẽ thành cột màu cam ở mép trái biểu đồ. Tắt được trong Cài đặt.
- Học máy: 60 cây quyết định sâu 2 tầng (gradient boosting, hàm mất mát logistic) trên cùng 15 đặc trưng, kiểm tra walk-forward cùng 3 đợt với hồi quy logistic. Chỉ dùng cho xác suất thắng khi tốt hơn tỷ lệ chung, tốt hơn hồi quy logistic ít nhất 0,5% sai số Brier, tốt hơn ở cả hai nửa giai đoạn kiểm tra và nhóm xác suất cao thực sự thắng nhiều hơn. Bảng điểm hiện so sánh ba cách tính.

## Bảng hỏi 5 câu trước khi vào lệnh, funding và hợp đồng mở trong bảng điểm

- Bảng hỏi 5 câu hiện trong Máy tính khối lượng, hộp Giao dịch thử, chi tiết mã (gập sẵn) và hộp ghi nhật ký. App tự chấm: (1) thuận xu hướng không (chế độ khung 4 giờ của coin và xu hướng BTC khung ngày), (2) 24 giờ tới có tin vĩ mô Mỹ, đợt mở khóa lớn, nhãn theo dõi hay lịch hủy niêm yết không, (3) cắt lỗ có hợp lý (không quá 15%, không gần hơn nửa ATR 4 giờ) và lãi gấp từ 1.5 lần lỗ không, (4) rủi ro mỗi lệnh có từ 1% trở xuống, đòn bẩy có an toàn, có trùng chiều lệnh đang mở không, (5) hôm nay còn trong giới hạn lỗ không. ✓ đạt, ⚠ cần lưu ý, ✗ không đạt. Kết quả lưu cùng lệnh thử và lệnh nhật ký (mã 5 ký tự) để so lệnh đạt cả 5 câu với lệnh còn lại.
- Bảng điểm chấm 3 câu làm được trên quá khứ (xu hướng, tin vĩ mô, cắt lỗ theo kế hoạch của app) cho mọi lệnh từ 07/2026 và so kết quả sau phí.
- Funding và hợp đồng mở: khi chấm điểm với giá thật, app tải 1000 kỳ funding gần nhất (`/fapi/v1/fundingRate`, quy về mức 8 giờ) và hợp đồng mở 4 giờ 30 ngày (`/futures/data/openInterestHist`) của từng coin có hợp đồng Futures, rồi chia lệnh theo funding lúc vào lệnh (quá cao cho phe mình, bình thường, phe mình được nhận) và theo thay đổi hợp đồng mở 24 giờ (tăng hoặc giảm từ 10%). Funding hiện tại của mọi hợp đồng lấy 1 lần từ `/fapi/v1/premiumIndex` và `/fapi/v1/fundingInfo`; đèn chỉ chuyển vàng vì funding khi bảng điểm cho thấy lệnh vào lúc funding quá cao kém hơn (mỗi nhóm từ 30 lệnh, kém hơn từ 0,05R).

## Nút 🩺 Chẩn đoán khả năng thắng

- Nút nằm ở đầu chi tiết mỗi mã (kèm sẵn % của Long và Short), cạnh ô lọc mã và trong thẻ Đỉnh · Đáy. Hộp chẩn đoán cho cả Long và Short: khả năng thắng (giá chạm chốt lời 1 trước cắt lỗ, trong khoảng 5 ngày sau khi khớp), mức cần đạt để hòa vốn sau phí Binance, kết luận (có lợi thế, sát hòa vốn, bất lợi theo kỳ vọng ±0,05R), lãi/lỗ trung bình mỗi lệnh theo vốn và % rủi ro trong Cài đặt, và tối đa 3 lý do làm tăng, 3 lý do làm giảm. Khi có phía có lợi thế, hộp hiện bảng hỏi 5 câu và nút sang Giao dịch thử, Máy tính khối lượng.
- Phía đang có tín hiệu LONG/SHORT dùng đúng con số "Tỷ lệ thắng ~N%" của bảng Tín hiệu. Phía còn lại và lúc chưa có tín hiệu dùng mô hình chẩn đoán: bảng điểm lưu thêm đặc trưng của các lệnh "vào ngẫu nhiên" (mỗi 8 giờ chọn ngẫu nhiên Long hoặc Short, cùng cách vào và thoát), nên có cả lệnh thuận tín hiệu, ngược tín hiệu và lúc chưa có tín hiệu; hồi quy logistic 16 đặc trưng, kiểm tra walk-forward. Mô hình chưa tốt hơn tỷ lệ chung thì hộp dùng tỷ lệ chung của từng phía và ghi rõ.
- Xác suất của cả mô hình tín hiệu, học máy và mô hình chẩn đoán được hiệu chỉnh (Platt) trên các dự đoán của giai đoạn mới mà mô hình chưa thấy, để con số khớp với tỷ lệ thật. Lý do: so xác suất hiện tại với khi riêng điều đó ở mức trung bình của dữ liệu học (từ 1,5 điểm % trở lên). Bảng điểm chấm trước bản 17 chưa có mô hình chẩn đoán: app tự chấm lại sau khi quét xong, hoặc bấm "Chấm điểm ngay" trong hộp.

## Tỷ lệ thắng ghi rõ trên bảng, thẻ điện thoại không còn chữ đè nhau

- Dưới Trạng thái, mỗi tín hiệu LONG/SHORT ghi "Tỷ lệ thắng ~N% (cần trên M% mới có lãi)": % thắng nếu vào lệnh theo đúng hướng tín hiệu (giá chạm chốt lời 1 trước khi chạm cắt lỗ), cạnh tỷ lệ thắng tối thiểu để có lãi sau phí với R:R của lệnh. Chi tiết mỗi mã và hộp chẩn đoán dùng cùng cách nói "cần trên M% mới có lãi" thay cho "hòa vốn". Số cạnh nhãn LONG/SHORT ghi "67 điểm": độ mạnh tín hiệu từ 0 đến 100, không phải %. Phần cách đọc bảng nói rõ từng con số % trên thẻ là gì.
- Điện thoại và màn vừa: dòng đầu của thẻ (tên, giá, nhãn LONG/SHORT, vốn hóa) là một lưới riêng nên các dòng dưới không chiếm chỗ của nó; giá và nhãn không bao giờ bị bóp nhỏ hơn chữ của chúng, % 24 giờ nằm dưới giá, tên mã và các nhãn Futures, Thanh khoản thấp, hủy niêm yết tự xuống dòng khi chật. Kiểm tra tự động từ 320 đến 1440px: không ô nào đè lên ô khác.
- Máy tính: cột Cắt lỗ rộng hơn cho giá rất nhỏ (SHIB, PEPE, BONK) và giá quá dài tự xuống dòng; bảng ngang dùng từ 1280px (hẹp hơn thì hiện dạng thẻ hai cột) để cột cuối không tràn.

## Giá coin rất nhỏ không còn bị bẻ đôi trên máy tính

- Bảng Tín hiệu trên máy tính: mỗi con số giá luôn nằm trọn trên một dòng. Dòng của coin giá rất nhỏ (SHIB, PEPE, BONK…) thu mọi con số nhỏ lại như nhau cho vừa cột, nên giá cắt lỗ không còn bị bẻ thành hai dòng hay đè sang cột Chốt lời.
- Giá dưới 0.000001 viết đủ số 0 giống Binance (ví dụ 0.0000004521) thay vì kiểu 4.521e-7.
- Kiểm tra tự động với giá có 11 đến 14 ký tự ở 13 độ rộng màn hình từ 320 đến 1920px: không số nào bị bẻ đôi, không ô nào đè lên ô khác.

## Chỉ gắn tín hiệu khi cùng xu hướng 4 giờ

- Đo trên 60 coin Binance (tháng 3 đến tháng 12/2026): tín hiệu đi ngược xu hướng 4 giờ của coin thua sau phí ở cả hai nửa giai đoạn, nên từ bản 20 app chỉ gắn Nghiêng, LONG, SHORT khi Long gặp xu hướng tăng (giá và EMA50 cùng trên EMA200 khung 4 giờ) hoặc Short gặp xu hướng giảm (cùng dưới).
- Tín hiệu ngược hoặc chưa rõ xu hướng hiện CHỜ kèm dòng nhỏ “Long ngược xu hướng” hay “Short chưa rõ xu hướng”; chạm vào để xem lý do. Đèn xanh chỉ bật khi tỷ lệ thắng của bảng cao hơn mức cần để có lãi.
- Bảng điểm tự chấm lại theo luật mới và có dòng “Đã chặn” để theo dõi các tín hiệu bị chặn trên dữ liệu mới. Hướng dẫn giải thích “Trong vùng vào” chỉ nghĩa là giá chưa chạy xa khỏi kế hoạch, không phải lệnh báo vào ngay.
- Các cách khác đã đo nhưng không cải thiện lãi lỗ sau phí nên không thêm: chờ nến 15 phút hoặc 1 giờ xác nhận, lọc theo BTC, mua bán chủ động, funding, chốt lời 1–2%.

## Tỷ lệ thắng tính tại giá vào thật, chỉ cộng phần lợi thế chắc chắn

- "Thắng" nghĩa là giá chạm chốt lời 1 trước cắt lỗ nếu giữ lệnh tới khi chạm một trong hai mức (bảng điểm theo dõi tối đa 30 ngày). Bản 20 chỉ theo dõi 5 ngày rồi tính lệnh chưa chạm mức nào là thua.
- Tỷ lệ thắng và mức “cần trên M% mới có lãi” tính tại giá vào dự kiến: giá hiện tại khi đang trong vùng vào, mép gần của vùng khi chờ giá. R:R ghi trên kế hoạch tính từ giữa vùng vào nên thường cao hơn R:R khi vào lệnh thật; hộp chi tiết và nút 🩺 ghi cả hai.
- Khi mô hình chi tiết chưa dự đoán tốt hơn trên dữ liệu mới, tỷ lệ thắng của từng mã = 1/(1 + R:R tại giá vào) cộng phần lợi thế chắc chắn của các lệnh có tín hiệu cùng hướng (mức thấp của khoảng tin cậy 95%, lấy số thấp hơn giữa toàn bộ lệnh và 60 ngày gần nhất). Chưa đủ 60 lệnh mỗi hướng thì bảng ghi “Tỷ lệ chung ~N% (chưa tính riêng mã này)”, không tô màu, không bật đèn xanh. Đèn xanh vẫn cần R:R của kế hoạch từ 1,5 như trước.
- Đo trên 60 coin Binance (lệnh 21/8–22/11/2026, kiểm tra từ 11/10): cách tính theo R:R giữa vùng vào và lợi thế trung bình bật 18 đèn xanh (tổng −11,3R), cách này 2 (−2,0R), bản 20 có 8 (−1,7R). Không cách nào giúp chọn lệnh tốt hơn trong giai đoạn đó. Khi thị trường đổi chiều, số thận trọng vẫn có thể cao hơn thực tế (LONG thực tế 35%, app tính 46%); bảng điểm có mục “Tỷ lệ thắng theo R:R” để theo dõi điều này.
- Bản 21.1 (22/12/2026): bài kiểm tra trên giai đoạn mới của hồi quy logistic, học máy và mô hình chẩn đoán bỏ các lệnh vào trong 30 ngày ngay trước mỗi mốc, vì cần tới 30 ngày mới biết kết quả của chúng. Bản 21 lúc đầu không bỏ, nên mô hình logistic qua kiểm tra nhờ thấy trước một phần kết quả (giá thật 22/12: kỹ năng +0,10, bỏ 30 ngày thì −0,12) và bảng Tín hiệu hiện SHORT 66–87%, LONG tới 61% trong khoảng 15 phút. Bảng điểm chưa chấm theo cách mới thì app không dùng mô hình chi tiết và tự chấm lại.
- Bản 21.2 (23/12/2026): nút 🩺 Chẩn đoán dùng cùng cách tính thận trọng với bảng Tín hiệu. Phía đang có tín hiệu LONG/SHORT vẫn hiện đúng con số của bảng; phía còn lại (và lúc chưa có tín hiệu) lấy R:R tại giá vào dự kiến rồi chỉ cộng phần lợi thế chắc chắn của các lệnh vào ngẫu nhiên cùng hướng (mức thấp của khoảng tin cậy 95%, lấy số thấp hơn giữa toàn bộ lệnh và 60 ngày gần nhất); chưa đủ 60 lệnh mỗi hướng hoặc cách này kém tỷ lệ chung trên giai đoạn mới thì ghi “tỷ lệ chung”. Nút không dùng mô hình chẩn đoán (hồi quy logistic) nữa: khi kiểm tra trên giá thật ngày 22/12, mô hình đó báo lệnh Long khoảng 41% trong khi thực tế khoảng 26%. Chủ app duyệt thay đổi này ngày 23/12/2026.
- Bản 21.3 (23/12/2026, rà soát hằng ngày cho người mới): giải thích ngay tại chỗ các chữ chuyên môn (RSI, ATR, năng lượng, độ rộng Bollinger, funding, hợp đồng mở, tỷ lệ Long/Short, các trạng thái Yên tĩnh / Đang chồng chập / Đã sụp đổ); các % xác suất ghi rõ “khả năng” để không nhầm với % giá tăng giảm; lịch mở khóa token cập nhật sáng 23/12 (367 token). Không đổi công thức.
- Bản 21.4 (23/12/2026): tín hiệu Short khi giá đã thấp hơn đường EMA20 khung 4 giờ từ 3 lần ATR trở lên (tính cả nến 4 giờ đang chạy) hiện CHỜ kèm dòng “Short khi giá đã rơi xa”; hộp 🩺 và đèn nêu cùng lý do. Kiểm thử ngày 23/12 trên 513 coin Binance (chạy lại bảng từng giờ 20/8–16/12, chốt lời 1,5%, cắt lỗ 4%, phí 0,10%): nhóm này 914 lệnh, thắng 61,6%, lỗ trung bình 0,70% mỗi lệnh sau phí, kém hơn các lệnh Short còn lại ở cả 4 giai đoạn và 2 nửa danh sách coin. Bảng điểm đã lưu tự chấm lại theo bộ lọc mới.

## Bảng Cao nhất/Thấp nhất từ 1 giờ đến 6 tháng, giao diện gọn cho điện thoại

- Bản 21.5 (23/12/2026): bảng “Giá cao nhất và thấp nhất dự kiến” trong chi tiết mỗi mã có thêm 1 giờ tới, 4 giờ tới và Hôm nay (24 giờ tới) cùng 1–6 tháng. Mỗi mức là giá có khoảng 5 trên 10 khả năng chạm trong khung đó.
- Khung 1 giờ, 4 giờ, 24 giờ: biến động trộn từ 24 nến 1 giờ gần nhất (Parkinson, dùng cả giá cao và thấp) và khoảng 6 tuần nến 4 giờ (trọng số 0,8 cho 1 giờ và 4 giờ, 0,5 cho 24 giờ), nhân hệ số riêng cho phía tăng và phía giảm (phía giảm hay bị chạm sâu hơn). Hệ số học trên 910.890 mốc giờ của 165 coin, học nửa này kiểm tra nửa kia.
- Khung tháng (30 ngày một tháng): coi giá đi ngẫu nhiên, không cộng xu hướng tăng; biến động lấy từ 180 nến ngày (thiếu thì từ nến 4 giờ nhân 1,1); coin biến động trên 5,4%/ngày được kéo về một phần vì biến động cao thường giảm dần. So 5 cách tính trên 802.272 mốc nến ngày của 530 coin (bỏ ra từng nửa năm để kiểm tra).
- Kiểm chứng trên nến Binance thật: mức 1 giờ và 4 giờ được chạm 44–53% số lần, 24 giờ 42–57% tùy giai đoạn (trung bình 49–52%, 45–55%), 1–6 tháng trung bình 45–65% (từng nửa năm 29–87% vì cả thị trường cùng tăng hoặc cùng giảm). Công thức trước bản 21.5 chỉ chạm 31–40% ở mức Cao nhất và 53–74% ở mức Thấp nhất. Chạy lại chính mã của app trên dữ liệu thật cho cùng kết quả (1 giờ 50,0/51,6%, 4 giờ 48,7/49,6%, 24 giờ 45,2/54,8%).
- Ô “Cao/thấp nhất trong” có thêm 1 giờ, 4 giờ, 24 giờ (hôm nay).
- Giao diện gọn cho điện thoại: một dòng tóm tắt (BTC, số LONG, SHORT, số mã trong vùng vào); nút 📖 Bản tin & Hướng dẫn chứa xu hướng BTC, giá từng giây, tin vĩ mô, bản tin, hướng dẫn và bảng điểm; nút lọc 🟢 Đèn xanh, 🟡 Đèn vàng, 🔴 Đèn đỏ có số mã, dùng chung với LONG/SHORT/Trong vùng vào; nút ⚙️ Bộ lọc (chế độ người mới, vốn hóa lên đầu, thẻ gọn, sắp xếp, cao/thấp nhất trong) và 🔄 quét lại.
- Thẻ coin gọn: nhãn lớn ▲ Tín hiệu LONG, ▼ Tín hiệu SHORT hoặc ⚪ CHỜ, chưa nên vào ngay dưới tên coin; mặt trước chỉ có giá, vùng vào, chốt lời, cắt lỗ, tỷ lệ thắng và biên độ 1 giờ, 4 giờ, 24 giờ; mã đèn đỏ có một dòng lý do. Bấm vào thẻ để xem điểm số, lãi/lỗ, vốn hóa, 24h tới và bảng 1 giờ đến 6 tháng. Thẻ CHỜ trên màn hình 390 px cao khoảng 140 px, bản 21.4 khoảng 196–259 px. Tắt thẻ gọn trong ⚙️ nếu muốn xem đủ ô.
- Nút ? cạnh chữ chuyên môn (đèn, biên độ, lãi/lỗ, chế độ người mới, thẻ gọn). Dòng Lưu ý thu thành một dòng mảnh, bấm ✕ để gọn thành nút ℹ️ Lưu ý. Đổi tên: 🩺 Chẩn đoán thành 🔍 Kiểm tra mã, R:R thành Lãi/Lỗ (ví dụ 0.8x), thẻ Đỉnh · Đáy thành Vùng Đỉnh/Đáy. Không đổi công thức tín hiệu.

## Mức gần và mức xa trong bảng Cao nhất/Thấp nhất

- Bản 21.6 (23/12/2026): mỗi ô của bảng “Giá cao nhất và thấp nhất dự kiến” (trong chi tiết mỗi mã và ở tab Thị trường) có thêm một dòng nhỏ: **gần** là mức giá có khoảng 8 trên 10 khả năng được chạm trong khung đó, **xa** là mức chỉ có khoảng 2 trên 10. Số lớn vẫn là mức 5 trên 10 như bản 21.5. Trên máy tính, rê chuột vào dòng nhỏ để thấy giá của hai mức. Thẻ coin trên bảng giữ nguyên.
- Cùng công thức với bản 21.5, không thêm tham số: khung giờ dùng hệ số riêng của từng mức đã học sẵn, khung tháng dùng công thức chạm biên của giá đi ngẫu nhiên với khả năng 0,8 và 0,2.
- Kiểm chứng ngày 23/12 bằng chính hàm của app trên nến Binance thật (54.185 mốc giờ của 165 coin; nến ngày của 530 coin, 2024–2026): mức gần được chạm 73–84% số lần ở 1 giờ, 4 giờ, 24 giờ theo từng nửa thời gian (gộp lại 76–83%), mức xa 15–27% (gộp lại 17–24%). Khung 1–6 tháng: trung bình 77–91% và 18–31%; từng nửa năm 67–97% và 11–56% vì cả thị trường cùng tăng hoặc cùng giảm. Phía giảm ở khung 4–6 tháng được chạm nhiều hơn vì altcoin giảm nhiều trong 2024–2026.
- Hơn nửa số lần (54–60%), giá cao nhất hoặc thấp nhất thực tế nằm giữa mức gần và mức xa.
- Coin chưa đủ 180 ngày nến ngày (và mã quét toàn sàn trên bảng) tính khung tháng từ nến 4 giờ. So trên cùng 163 coin, cùng thời điểm (6/10–23/11/2026, khi coin giảm trung vị 25% trong tháng sau đó), hai cách tính cho tỷ lệ chạm gần như nhau (mức Cao nhất 24% và 26%, mức Thấp nhất 87% và 88%): lệch xa 5/10 là do thị trường sập, không phải do cách tính.

## Bảng Top 5 nến 4h tăng mạnh nhất

- Bản 21.7 (23/12/2026): trên thẻ Tín hiệu, ngay dưới nút 📖 Bản tin & Hướng dẫn và trên bộ lọc của bảng tín hiệu, có bảng “📈 Top 5 nến 4h tăng mạnh nhất”: 5 hợp đồng Futures USDT vĩnh cửu của Binance có giá hiện tại cao nhất so với giá mở của nến 4 giờ đang chạy. Mỗi dòng có mã, % tăng từ đầu nến, giá hiện tại và giá mở nến. Phía trên ghi giờ mở và giờ đóng của nến (theo giờ trên máy), số hợp đồng được xếp và giờ cập nhật.
- Nến 4 giờ của Binance mở lúc 3, 7, 11, 15, 19 và 23 giờ (giờ Việt Nam). Bảng tự làm mới 5 phút một lần khi app đang mở, và ngay khi quay lại app. Giá mở của mọi hợp đồng chỉ tải một lần cho mỗi nến (`fapi/v1/klines`, khung 4h, 1 nến, 6 lượt song song); giá hiện tại của mọi hợp đồng lấy trong một lượt gọi (`fapi/v1/ticker/price`). Nếu Binance báo giới hạn (HTTP 418 hoặc 429), app dừng ngay, giữ bảng cũ, ghi lý do và thử lại sau 5 phút.
- Chỉ xếp hợp đồng vĩnh cửu đang giao dịch có tài sản cơ sở là coin: bỏ chỉ số (như BTCDOM), cổ phiếu, hàng hóa, đồng ổn định, hợp đồng có hạn và mã đang ngừng giao dịch.
- Bảng cũ hơn 11 phút có dòng “⚠ Dữ liệu cũ”; khi nến 4 giờ mới đã mở mà chưa làm mới xong, bảng ghi rõ vẫn là của nến trước. Khi dùng giá giả lập, bảng tắt và ghi lý do, không hiện số giả.
- Trên máy tính, bảng mở sẵn; trên điện thoại, bảng thu gọn thành một dòng có đủ 5 mã và %, bấm để mở. App nhớ lựa chọn mở hay thu gọn.
- Đây là số liệu thị trường, không phải gợi ý vào lệnh. Không đổi công thức tín hiệu.
- Bản 21.8 (23/12/2026): ngay dưới bảng có dòng ghi chú kết quả kiểm thử trên dữ liệu 20/8–21/12/2026 (514 hợp đồng, chốt lời 1,5%, cắt lỗ 4%, giữ tối đa 48 giờ): Short các mã trong bảng thắng 72,8%, thấp hơn Short mã ngẫu nhiên cùng giờ (73,2%) và dưới mức cần để hòa vốn (74,5%); lỗ ròng trung bình 0,10% mỗi lệnh sau phí. Đặt Limit cao hơn giá hay trên đỉnh nến 4h còn kém hơn, nên không dùng bảng này làm tín hiệu Short riêng. Khi dùng giá giả lập, dòng này không hiện.

## Nguồn dữ liệu

- Giá, nến, funding, OI: API công khai của Binance (Spot `data-api.binance.vision`, Futures `fapi.binance.com`); giá từng giây qua WebSocket công khai (`data-stream.binance.vision`, `fstream.binance.com/market`). Chỉ lấy cặp USDT đang giao dịch; bỏ đồng ổn định, cổ phiếu token hóa (bStocks), hợp đồng cổ phiếu, hàng hóa, ngoại hối và mã đã ngừng giao dịch.
- Vốn hóa, tổng cung, lượng lưu hành: API công khai không cần khóa của CoinGecko (`/coins/markets`, 6 trang × 250 coin, lưu 12 giờ trên máy).
- Nhãn theo dõi, dự án mới và lịch hủy niêm yết: trang công khai của binance.com (`/bapi/asset/v2/public/asset-service/product/get-products`, mục thông báo Delisting), lưu 6 giờ trên máy. Lịch tin vĩ mô: federalreserve.gov và bls.gov, nhúng sẵn trong app.
- Lịch mở khóa token: `data/unlocks.js`, trích từ trang công khai defillama.com/unlocks. Tác vụ hằng ngày làm mới file này; coin không có trong file được ghi là chưa có dữ liệu.

Đây là xác suất kỹ thuật, không phải lời tiên tri chắc chắn hay lời khuyên đầu tư. Người dùng tự chịu rủi ro.
