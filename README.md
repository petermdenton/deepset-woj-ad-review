# deepset LinkedIn short-cut ads: review

Private review site for four LinkedIn short-cut ads: Manufacturing v3, Publishing v2, Pharma v2, and Energy v2. A reviewer opens one secret link, watches each cut, reads the on-video card copy and the LinkedIn post copy, leaves notes, and signs off.

This is not an official deepset website.

## Run locally

```bash
npm ci
cp .env.example .env.local
# Set REVIEW_TOKEN, ADMIN_PASSWORD, and SESSION_SECRET in .env.local
npm run build
npm start
```

The server listens on `0.0.0.0:$PORT` (`PORT` defaults to 3000).

- Review link: `/r/<REVIEW_TOKEN>`
- Admin export: `/admin`
- Health check: `/api/health`

SQLite is stored at `DATA_DIR/review.db`. When `DATA_DIR` is unset, the app uses `/data` if that directory is writable, and `./data` otherwise. Notes survive a redeploy only when `DATA_DIR` is a persistent disk.

If `REVIEW_TOKEN` contains characters that cannot sit in one URL path segment, the link uses a stable base64url SHA-256 of the value.

## Deploy

`render.yaml` describes a Docker web service with a 5 GB disk named `review-data` mounted at `/data`, health check `/api/health`, and one instance. The region is Frankfurt. Region cannot be changed after the service is created.

Set `ADMIN_PASSWORD` in the dashboard when prompted. `REVIEW_TOKEN` and `SESSION_SECRET` are generated. `COOKIE_SECURE` is `1`.

## Checks

```bash
npm test
npm run build
npm run smoke
```
