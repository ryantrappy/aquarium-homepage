# External Sharing & Authelia Authentication

<!-- AGENT_DOC_METADATA
Category: Runbook
Status: Active
Authority: Operational
Backlog: AQ-158, AQ-166, AQ-187
Owner: @root
Updated: 2026-12-26
Upstream: docs/requirements.md, docs/deployment.md
Downstream: src/server/auth.ts, src/lib/useAuth.ts, src/routes/index.tsx, src/routes/api/telemetry
-->

> [!NOTE]
> **Agent Context & Authority**
> This guide covers the public demo, private equipment and session expiry under AQ-158, AQ-166 and AQ-187.

This homepage supports sharing outside your home network using **Authelia** forward authentication through your reverse proxy (e.g. Caddy), with no built-in password file or login page to maintain in the app.

## Option 1: Single container with Authelia `forward_auth` (Recommended)

Set these variables in `.env` (or your container environment):

```env
REEF_PUBLIC_ORIGIN=https://aquarium.example.com
REEF_AUTH_MODE=proxy
REEF_AUTH_USER_HEADER=Remote-User
# Optional: restrict editing/private fish to specific Authelia user(s)
REEF_AUTH_ALLOWED_USERS=ryan
# Optional: link shown in Settings (defaults to /login)
REEF_AUTH_LOGIN_URL=/login
# Optional: Sign out link shown when authenticated
# REEF_AUTH_LOGOUT_URL=https://auth.example.com/logout
```

Start with Docker Compose:

```bash
docker compose --env-file .env -f deploy/compose.yaml up -d --build
```

### How it works

- **Public visitors (signed out — Demo Mode)**: Watch a public demo aquarium whose fish link to popular websites (GitHub, Google, YouTube, Wikipedia, Internet Archive, Reddit, etc.) instead of anything from your saved `reef-config.json`. Visitors can choose how many fish to stock (picked in order of the most common reef species) or check **Max fish** to add all reef fish and invertebrates, pause/resume or feed fish, and adjust browser-local display preferences (labels, predation, FPS counter).
- **Hidden internal links**: Unauthenticated `GET /api/config` responses never read or expose your saved `reef-config.json` entries — internal URLs and service names are returned only to authenticated users. All configuration write requests (`PUT`/`POST /api/config`) return `401 Unauthorized`.
- **Private equipment** stays hidden in the demo, including Settings. The browser waits for private access before polling the thermometer, disk reservoir or circulation pump. The `cpu-temperature`, `disk-capacity` and `network-traffic` endpoints under `/api/telemetry/` return `401` for signed-out proxy requests and `403` in read-only mode.
- **Session expiry** returns the page to the demo when a configuration or equipment request receives `401` or `403`. Returning to a private tab also rechecks the session. Private service links, unsaved edits and equipment readings disappear together. The page keeps local display preferences. Sign in again or reload after restoring access to load saved services.
- **Temporary outages** can leave an authorized user’s equipment reading stale or unavailable. On first load the browser waits for a verified session before requesting saved services or private readings.
- **Signed-in users** can see saved services, view configured equipment and edit shortcuts when the reverse proxy forwards their verified identity and the configured access rules allow it.
- **Long-lived sessions**: Configure `expiration` / `remember_me_duration` in your Authelia `configuration.yml` (for example `remember_me_duration: 1y`).

### Example Caddy + Authelia snippet

> **Security requirement**: Keep the app container bound to `127.0.0.1:3004` (never expose port `3000` publicly), and **strip incoming `Remote-User` / `Remote-Groups` headers** from clients before invoking Authelia so nobody can spoof them.

```caddyfile
@aquarium host aquarium.example.com
handle @aquarium {
    # Always strip client-supplied identity headers first.
    request_header -Remote-User
    request_header -Remote-Groups
    request_header -Remote-Email
    request_header -Remote-Name

    # Clicking "Sign in" in Settings visits /login, which forces Authelia auth and redirects back.
    handle /login {
        forward_auth authelia:9091 {
            uri /api/authz/forward-auth
            copy_headers Remote-User Remote-Groups
        }
        redir / 302
    }

    # For all other requests:
    # Option A: Let Caddy enforce Authelia on /api/config writes (GET / and GET /api/config stay public).
    @writes method PUT POST PATCH DELETE
    handle @writes {
        forward_auth authelia:9091 {
            uri /api/authz/forward-auth
            copy_headers Remote-User Remote-Groups
        }
        reverse_proxy 127.0.0.1:3004
    }

    # Note: To pass Remote-User on GET /api/auth/session, GET /api/config, and GET /api/telemetry/*
    # when a user already has an Authelia cookie (so internal links, CPU temp, and the circulation
    # pump show up for signed-in users while anonymous visitors see the public demo), use Authelia's
    # non-redirecting authz check OR protect a dedicated path/subdomain with Authelia while keeping
    # the public hostname on deploy/compose.public.yaml (Option 2).
    reverse_proxy 127.0.0.1:3004
}
```

## Option 2: Separate strictly read-only public container

If you want your external hostname to never accept writes or expose private fish at all, add `deploy/compose.public.yaml`:

```bash
docker compose --env-file .env -f deploy/compose.yaml -f deploy/compose.public.yaml up -d --build
```

- `reef-control` stays on your LAN/local port (`REEF_HOST_PORT`, default `3004`) — protect this route with full Authelia `forward_auth` or LAN-only IP rules.
- `reef-public` runs with `REEF_READ_ONLY=true`, disables all write endpoints (`403 Forbidden`), hides CPU, disk and network telemetry (`403 Forbidden`), never exposes saved internal links from `reef-config.json`, and serves the interactive public demo aquarium (popular sites + fish count & Max fish controls).
- Point your public reverse proxy or tunnel to `127.0.0.1:3005`.

## Local development

When `REEF_AUTH_MODE` is unset/`none` and `REEF_READ_ONLY` is `false`, the app behaves exactly as before: no sign-in prompt and open editing on your local network.
