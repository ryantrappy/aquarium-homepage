# External Sharing & Authelia Authentication

<!-- AGENT_DOC_METADATA
Category: Runbook
Status: Active
Authority: Operational
Backlog: AQ-158, AQ-166, AQ-187, AQ-212
Owner: @root
Updated: 2026-12-28
Upstream: docs/requirements.md, docs/deployment.md
Downstream: deploy/Caddyfile.aquarium, src/server/auth.ts, src/lib/useAuth.ts, src/routes/index.tsx, src/routes/api/telemetry
-->

> [!NOTE]
> **Agent Context & Authority**
> This guide covers the public demo, private equipment and session expiry under AQ-158, AQ-166, AQ-187 and AQ-212.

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

### Caddy and Authelia

Keep the aquarium bound to loopback and set `REEF_AUTH_MODE=proxy` before opening the public route. Copy [the aquarium fragment](../deploy/Caddyfile.aquarium) beside the Caddyfile. [Import it](https://caddyserver.com/docs/caddyfile/directives/import) inside the aquarium site with the Authelia upstream first and the app upstream second. Replace the example addresses with the addresses reachable from Caddy.

```caddyfile
aquarium.example.com {
    import Caddyfile.aquarium 127.0.0.1:9091 127.0.0.1:3004
}
```

The fragment strips incoming identity headers before any proxy request. It follows the [Authelia Caddy integration](https://www.authelia.com/integration/proxies/caddy/) and uses [Caddy response handlers](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#intercepting-responses) to distinguish two cases.

- `/login`, `/login/reef`, and `/login/rio-negro` send guests to the identity portal. Only a successful verification redirects back to `/`, `/reef`, or `/rio-negro` respectively.
- The API checks the same session without redirecting a background request to an HTML login page. Only a verified response supplies `Remote-User` and `Remote-Groups`. When verification reports no access, the app receives no identity and handles the public demo, private polls and writes itself. The original HTTP method and body reach the app.

Use matching header names in the app and proxy. If you customize them, strip those names from client requests too. Keep the Authelia policy consistent across the login and API paths.

### Sign in returns to the demo

Check the browser’s network panel after signing in. If `/api/auth/session` reports `authenticated` and `canEdit` but a subsequent equipment poll returns `401` or `403`, the aquarium clears the private view. For a proxy that already checks session and configuration, include the entire [telemetry path prefix](https://caddyserver.com/docs/caddyfile/matchers#path) in that same handler.

```caddyfile
@aquarium_auth_api path /api/config /api/auth/session /api/telemetry/*
```

Back up the active file. Validate the edited configuration in the running Caddy environment before reloading. Verify these cases with separate browser sessions.

| Check | Signed out | Authorized |
| --- | --- | --- |
| Sign in | Opens the identity portal | Returns to the private aquarium |
| Session and configuration | Demo links only | Saved links remain visible after polling |
| CPU, disk and network requests | Each returns `401` if requested | No `401` or `403`, even when a sensor has no reading |
| Configuration writes | Refused | Allowed with a valid origin and revision |

If the matcher already covers the paths, check the identity provider’s decision for each path and the app’s user and group allowlists. A genuine access denial must still end the private session.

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
