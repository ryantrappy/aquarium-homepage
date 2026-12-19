# External Sharing & Built-in Authentication

This homepage supports sharing outside your home network without external auth providers (no OAuth, Authelia, or Authentik required).

## Option 1: Single container with long-lived sign-in (Recommended)

Set `REEF_ADMIN_PASSWORD` in your `.env` (or container environment):

```env
REEF_PUBLIC_ORIGIN=https://aquarium.example.com
REEF_ADMIN_PASSWORD=replace-with-a-strong-passphrase
REEF_AUTH_TTL_DAYS=365
```

Start with Docker Compose:

```bash
docker compose --env-file .env -f deploy/compose.yaml up -d --build
```

How it works:
- **Public visitors (signed out)**: Can watch the aquarium, pause/resume motion, open **Services** for public fish, and adjust browser-local preferences (thermometer placement, labels, FPS counter). All configuration write requests (`PUT`/`POST /api/config`) return `401 Unauthorized`.
- **Private fish (`requiresAuth`)**: In Settings, check **Only show when signed in (hide URL from visitors)** on any fish/service. Unauthenticated `GET /api/config` responses filter those entries out on the server so private URLs and names never leave the server (and are excluded from the ETag hash).
- **Signing in once**: Open Settings, enter your password, and click **Sign in**. The server issues a stateless HMAC-SHA256 `HttpOnly` cookie valid for `REEF_AUTH_TTL_DAYS` (default `365` days, with `Secure` enabled automatically on HTTPS / `REEF_PUBLIC_ORIGIN=https://...`). Sessions survive container restarts. Changing `REEF_ADMIN_PASSWORD` invalidates existing cookies unless you set a separate `REEF_AUTH_SECRET`.

## Option 2: Strictly read-only public container

If you want your external reverse proxy or tunnel to never accept sign-ins or writes at all, add `deploy/compose.public.yaml`:

```bash
docker compose --env-file .env -f deploy/compose.yaml -f deploy/compose.public.yaml up -d --build
```

- `reef-control` stays on your LAN/local port (`REEF_HOST_PORT`, default `3004`).
- `reef-public` mounts `reef-config.json` read-only (`:ro`), sets `REEF_READ_ONLY=true`, disables sign-in and all write endpoints (`403 Forbidden`), and always strips fish marked **Only show when signed in**.
- Point your public reverse proxy (e.g., Caddy) or tunnel (e.g., Cloudflare Tunnel) to `127.0.0.1:3005`.

## Local development

When neither `REEF_ADMIN_PASSWORD` nor `REEF_READ_ONLY` is set, the app behaves exactly as before: no sign-in prompt and open editing on your local network.
