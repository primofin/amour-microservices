# notification-service

Sends email over SMTP (`nodemailer`). Dev: Mailpit (UI on :8025). Prod: any SMTP relay, e.g. SendGrid's, by env config only.

- `POST /internal/email` `{ to, subject, html, text? }`, requires header `x-internal-api-key`. Not routed by Traefik.
- `SmsChannel` is an interface with a logging stub; no provider yet.
- `GET /healthz`, `GET /readyz` (SMTP `verify()`).

See `.env.example`.
