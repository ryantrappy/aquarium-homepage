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

To share the homepage outside your LAN without external auth providers, see [docs/external-sharing.md](docs/external-sharing.md).

### Option 1: Single container with long-lived sign-in (recommended)

Set these variables in `.env` (see [.env.example](.env.example)):

```env
REEF_PUBLIC_ORIGIN=https://aquarium.example.com
REEF_ADMIN_PASSWORD=replace-with-a-strong-passphrase
# Optional: defaults to 365 days
REEF_AUTH_TTL_DAYS=365
# Recommended for public exposure: separate HMAC secret so session cookies
# reveal nothing about the password (defaults to deriving from REEF_ADMIN_PASSWORD)
# REEF_AUTH_SECRET=
```

Run with Docker Compose:

```sh
docker compose --env-file .env -f deploy/compose.yaml up -d --build
```

- Signed-out visitors can view the aquarium, pause/resume motion, and see public fish only. `PUT`/`POST /api/config` return `401 Unauthorized`.
- Fish checked **Only show when signed in (hide URL from visitors)** (`requiresAuth: true`) are stripped server-side from unauthenticated `GET /api/config` responses (and excluded from the ETag hash) so private URLs and names are never exposed over the network.
- Signing in once via Settings (`POST /api/auth/login`) sets a stateless HMAC-SHA256 `HttpOnly` cookie (`reef_session`, `SameSite=Lax`, `Secure` on HTTPS / `REEF_PUBLIC_ORIGIN=https://...`) valid for `REEF_AUTH_TTL_DAYS` (default `365`). Sessions survive container restarts; changing `REEF_ADMIN_PASSWORD` invalidates them unless `REEF_AUTH_SECRET` is set. Failed sign-ins are throttled per client address (5 failures in 15 minutes locks that address out for 15 minutes).
- Auth status and logout endpoints: `GET /api/auth/session`, `POST /api/auth/logout`.

### Option 2: Separate strictly read-only public container

To keep editing strictly on your LAN while exposing a read-only mirror externally:

```sh
docker compose --env-file .env -f deploy/compose.yaml -f deploy/compose.public.yaml up -d --build
```

- `reef-control` runs on `127.0.0.1:${REEF_HOST_PORT:-3004}` (LAN/admin).
- `reef-public` runs on `${REEF_PUBLIC_BIND:-127.0.0.1}:${REEF_PUBLIC_HOST_PORT:-3005}` with `REEF_READ_ONLY=true` and `reef-config.json` mounted read-only (`:ro`). All writes and logins return `403 Forbidden`, and `requiresAuth: true` fish are always hidden.
- Point your external reverse proxy or tunnel at `127.0.0.1:3005` (with `REEF_PUBLIC_ORIGIN` set to the public HTTPS URL).

### Environment variables summary

| Variable | Default | Purpose |
| --- | --- | --- |
| `REEF_ADMIN_PASSWORD` | _(empty)_ | Enables built-in sign-in and protects settings/private fish. Empty = open LAN mode. |
| `REEF_AUTH_SECRET` | _(derived from password)_ | Stable HMAC secret for `reef_session` cookies. Recommended for public exposure: without it, a captured cookie allows offline password guessing; rotating it revokes all sessions. |
| `REEF_AUTH_TTL_DAYS` | `365` | Sign-in cookie lifetime in days. |
| `REEF_READ_ONLY` | `false` | When `true`, disables login and all config writes and hides private fish. |
| `REEF_PUBLIC_ORIGIN` | `http://localhost:3004` | Exact external origin for write CSRF checks and `Secure` cookie detection. |
| `REEF_PUBLIC_BIND` | `127.0.0.1` | Host bind address for `deploy/compose.public.yaml`. |
| `REEF_PUBLIC_HOST_PORT` | `3005` | Host port for `deploy/compose.public.yaml`. |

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
