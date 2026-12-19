# Cloudflare Worker Giám Sát — Lưu Xá Phanxicô

Worker `luu-xa-health-monitor` chạy miễn phí trên Cloudflare Workers (gói Free: 100.000 lượt gọi/ngày, tối đa 5 Cron Trigger).

## Chức năng
- **Tự động mỗi 15 phút (Cron `*/15 * * * *`)**:
  - Kiểm tra `https://domus-francis-production.vercel.app/api/health` (DB & ứng dụng).
  - Kiểm tra `https://domus-francis-production.vercel.app/api/health?deep=1` (cron sáng/tối & sao lưu còn chạy đúng hạn).
  - Kiểm tra tham khảo `staging` (không làm hỏng trạng thái chung của production).
- **Cảnh báo khi có sự cố production**: gửi tin nhắn qua **Zalo Bot** và/hoặc **Webhook** (Discord/Slack/Telegram…) nếu đã cấu hình secret.
- **Kiểm tra trực tiếp qua HTTP `GET /`**: trả JSON kết quả kiểm tra ngay lập tức (`200` nếu ổn, `503` nếu lỗi), không lộ bí mật.

## Gắn thông báo cảnh báo (tùy chọn)
Trong **Cloudflare Dashboard → Workers & Pages → `luu-xa-health-monitor` → Settings → Variables and Secrets**, thêm các **Secret** sau:

| Tên Secret | Mục đích |
|---|---|
| `ZALO_BOT_TOKEN` | Bot Token tạo ở https://bot.zaloplatforms.com (có thể dùng chung token của ứng dụng). |
| `ZALO_CHAT_ID` | Mã nhóm Zalo (hoặc chat cá nhân Admin) nhận cảnh báo. |
| `ALERT_WEBHOOK_URL` | URL webhook tùy chọn (Discord/Slack/n8n…) nhận POST JSON `{ text, content, ok, checkedAt, results }`. |

## Biến cấu hình (đã đặt sẵn)
- `HEALTH_URL`: `https://domus-francis-production.vercel.app/api/health`
- `DEEP_HEALTH_URL`: `https://domus-francis-production.vercel.app/api/health?deep=1`
- `STAGING_HEALTH_URL`: `https://domus-francis.vercel.app/api/health`
