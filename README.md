# Reef Control

Have you ever wanted a homepage that is quite difficult and impractical? Do you find clicking links to
be too easy? Well how about we make those links fish that swim around an aquarium! That is the idea behind this project, not super practical but fun if you are into that.


![](docs/example_video.gif)

## Run locally

```sh
npm install
npm run dev
```

The app saves settings through its same-origin API to `.data/reef-config.json` on the Node server. A browser that can reach the same app instance sees the shared list. A fresh install starts with five clearly labeled public examples: Google, Wikipedia, GitHub, YouTube, and Internet Archive. These links are examples and the app does not probe their health. Existing saved configuration stays in place; browser-local settings are not copied automatically, and a previously exported JSON list can be migrated with **Import list** in settings.

The persisted envelope is versioned and reef-only: `{ "version": 1, "mode": "reef", "services": [...] }`. The server validates every write, serializes writes, and checks revisions so one browser cannot silently overwrite another browser's newer settings. The JSON file is stored outside the public assets. For deployment, see the isolated Docker setup and LAN-only reverse proxy described in [docs/deployment.md](docs/deployment.md).

The add-service URL field starts with `https://` to make secure public URLs easy to enter. Replace the prefix with an HTTP or HTTPS address as needed. The launcher does not check service health.

## External sharing & authentication

To share the homepage outside your LAN using **Authelia** forward authentication (no built-in password page needed), see [docs/external-sharing.md](docs/external-sharing.md).

### Option 1: Single container with Authelia `forward_auth` (recommended)

Set these variables in `.env` (see [.env.example](.env.example)):

```env
REEF_PUBLIC_ORIGIN=https://aquarium.example.com
REEF_AUTH_MODE=proxy
REEF_AUTH_USER_HEADER=Remote-User
# Optional: restrict editing and private fish to specific user(s)
REEF_AUTH_ALLOWED_USERS=ryan
# Optional: Sign in / Sign out links shown in Settings
REEF_AUTH_LOGIN_URL=/login
# REEF_AUTH_LOGOUT_URL=https://auth.example.com/logout
```

Run with Docker Compose:

```sh
docker compose --env-file .env -f deploy/compose.yaml up -d --build
```

- Keep the container bound to `127.0.0.1:3004` behind your reverse proxy, and **strip client-supplied `Remote-User` / `Remote-Groups` headers** before running Authelia `forward_auth`.
- Signed-out visitors (no trusted `Remote-User` header) see a public **demo aquarium** linking to popular websites (GitHub, Google, YouTube, Wikipedia, Internet Archive, etc.) with controls to choose the number of fish (ordered from most common reef species) or check **Max fish** to add all fish and invertebrates. Saved internal links from `reef-config.json` are never returned to unauthenticated callers, and `PUT`/`POST /api/config` return `401 Unauthorized`.
- Route `/api/auth/session`, `/api/config` and `/api/telemetry/*` through the same identity check. A denied CPU, disk or network poll clears the private session. See the [Caddy example and troubleshooting steps](docs/external-sharing.md#caddy-and-authelia).
- Configure long-lived sessions (`remember_me_duration` / `expiration`) in Authelia's `configuration.yml`.
- Auth status endpoint: `GET /api/auth/session`.

### Option 2: Separate strictly read-only public container

To keep editing strictly on your LAN (or behind full Authelia) while exposing a read-only mirror externally:

```sh
docker compose --env-file .env -f deploy/compose.yaml -f deploy/compose.public.yaml up -d --build
```

- `reef-control` runs on `127.0.0.1:${REEF_HOST_PORT:-3004}` (LAN/Authelia admin).
- `reef-public` runs on `${REEF_PUBLIC_BIND:-127.0.0.1}:${REEF_PUBLIC_HOST_PORT:-3005}` with `REEF_READ_ONLY=true`. All writes and CPU, disk and network telemetry endpoints return `403 Forbidden`, saved internal links are never exposed, and visitors interact with the public demo aquarium.
- Point your external reverse proxy or tunnel at `127.0.0.1:3005` (with `REEF_PUBLIC_ORIGIN` set to the public HTTPS URL).

### Environment variables summary

| Variable | Default | Purpose |
| --- | --- | --- |
| `REEF_AUTH_MODE` | `none` | Set to `proxy` (or `authelia`) to trust Authelia forward-auth headers. `none` = open LAN mode. |
| `REEF_AUTH_USER_HEADER` | `Remote-User` | Header containing the authenticated username from Authelia. |
| `REEF_AUTH_ALLOWED_USERS` | _(empty)_ | Optional comma-separated username allowlist (empty = any signed-in user). |
| `REEF_AUTH_GROUPS_HEADER` | `Remote-Groups` | Header containing authenticated groups from Authelia. |
| `REEF_AUTH_ALLOWED_GROUPS` | _(empty)_ | Optional comma-separated group allowlist. |
| `REEF_AUTH_LOGIN_URL` | `/login` | Link target for the **Sign in** button shown in Settings. |
| `REEF_AUTH_LOGOUT_URL` | _(empty)_ | Optional link target for the **Sign out** button shown when signed in. |
| `REEF_READ_ONLY` | `false` | When `true`, runs in public demo mode: disables config writes, hides internal links, and hides CPU temperature and circulation pump telemetry. |
| `REEF_PUBLIC_ORIGIN` | `http://localhost:3004` | Exact external origin for write CSRF checks. |
| `REEF_PUBLIC_BIND` | `127.0.0.1` | Host bind address for `deploy/compose.public.yaml`. |
| `REEF_PUBLIC_HOST_PORT` | `3005` | Host port for `deploy/compose.public.yaml`. |
| `REEF_DEFAULT_QUALITY` | `standard` | Default 3D graphics quality tier (`standard`, `medium` / `high`, or `max`) injected at SSR/runtime without rebuilding the container. Overridden by `?reefQuality=` or a device's Settings → Graphics quality choice; falls back to build-time `VITE_REEF_DEFAULT_QUALITY`, then `standard`. |

## Design

The current editable OpenPencil design is [design/reef-control-v2.fig](design/reef-control-v2.fig), with the [main aquarium preview](design/reef-control-v2-preview.png), the [On the reef modal preview](design/reef-control-v2-modal-preview.png), and the [reproducible builder script](design/build-openpencil.js). The original concept remains in [design/reef-control.fig](design/reef-control.fig) with its [preview](design/reef-control-preview.png).

The builder was verified with OpenPencil CLI `@open-pencil/cli` version `0.16.0`. From the repository root, rebuild the artboard and preview with:

```sh
npm exec --yes --package=@open-pencil/cli@0.16.0 -- openpencil eval design/reef-control-v2.fig --stdin --write < design/build-openpencil.js
npm exec --yes --package=@open-pencil/cli@0.16.0 -- openpencil export design/reef-control-v2.fig --page 'Main aquarium' --format png --output design/reef-control-v2-preview.png
npm exec --yes --package=@open-pencil/cli@0.16.0 -- openpencil export design/reef-control-v2.fig --page 'On the reef modal' --format png --output design/reef-control-v2-modal-preview.png
```

The builder reads its image assets from relative `public/` paths, so these commands work from a repository checkout.

![Reef Control desktop design preview](design/reef-control-preview.png)

## Project checks

```sh
npm run typecheck
npm test
npm run build
```

For a production Node build, `npm run build` uses the Nitro Vite plugin and `npm start` serves `.output/server/index.mjs`. See [deployment notes](docs/deployment.md) before exposing it on a network.

## Continuous integration

Every pull request (and every push to `gemini_control` or `main`) runs the same checks in GitHub Actions (`.github/workflows/ci.yml`): `npm ci`, `npm run typecheck`, `npm test`, and `npm run build`. To block merges when a check fails, a repository admin must require the workflow's **Tests, typecheck, and build** status check for `gemini_control` in Settings → Branches → branch protection rules. (AQ-90)

## Backlog

Project work is tracked in `backlog/` with the Backlog.md CLI. At the start of a work session, read all of [AGENTS.md](AGENTS.md), then [AGENT_TASKS.md](AGENT_TASKS.md) for the current checkpoint and task order. The active Backlog task is authoritative for its scope and acceptance criteria. Use `npm run backlog -- instructions overview`, `npm run backlog -- task list --plain`, `npm run backlog -- task view AQ-50 --plain`, and `npm run backlog -- task edit ...` to inspect or update work. Follow the dependency order in [AGENT_TASKS.md](AGENT_TASKS.md); mark tasks Done only after root review.

### Temporary Lead Handoff (`gemini_control` branch)

On the `gemini_control` branch, **Gemini Argon** acts as the short-term lead developer managing work while the Codex designated lead is out of tokens for a few days:

- **Task Status Policy**: Do not mark tasks as fully complete (`Done`). Instead, mark reviewed tasks as `gemini approved` and leave their status as `In Progress`.
- **Codex Return & Final Completion**: Only the Codex designated lead can move tasks to `Done` (completed). When the Codex lead returns and takes control back after Gemini Argon has worked for a while, it must check and review the `gemini approved` items first.
