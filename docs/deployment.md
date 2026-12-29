# Deployment on trappserv.er

<!-- AGENT_DOC_METADATA
Category: Operations / Runbook
Status: Canonical / Active
Authority: Operational Runbook
Backlog: AQ-10, AQ-9, AQ-68, AQ-215
Owner: @root
Updated: 2026-12-29
Upstream: AGENTS.md, AGENT_TASKS.md
Downstream: Docker Compose configuration, Nitro build output (.output/)
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Operations & Deployment Runbook
> - **Status**: Canonical / Active
> - **Authority**: Operational Runbook
> - **Backlog Reference**: `AQ-10`
> - **Summary**: Production deployment specification for `trappserv.er`, Docker Node 24 runtime, LAN Caddy access controls, and atomic config persistence at `/api/config`. Note: User performs deployments after reviewed Git push.

## Live deployment

The app is available at [https://aquarium.ryantr.app](https://aquarium.ryantr.app). It runs in the Node 24 Docker image built from reviewed commit `6e5c30a`; the host's Node 18 installation is unchanged.

- Source: `/home/trappserver/apps/aquarium-homepage` (a source archive; there is no `.git` directory).
- Compose project: `aquarium-homepage`, service `reef-control`.
- Shared config file: host `/home/trappserver/.local/share/reef-control/reef-config.json`, mounted in the container at `/var/lib/reef-control/reef-config.json`.
- Published port: `127.0.0.1:3004` on the host to port `3000` in the container. Do not expose the app port directly.
- Origin guard: `REEF_PUBLIC_ORIGIN=https://aquarium.ryantr.app`.
- Public DNS: the existing proxied Cloudflare CNAME `aquarium.ryantr.app` to `ryantr.app` (TTL Auto) is unchanged; the apex is managed by Cloudflare DDNS. On the LAN, UniFi has a CNAME override from `aquarium.ryantr.app` to `trappserv.er` (TTL 300). The LAN resolver returns `192.168.1.236` for the target and no public AAAA for the aquarium hostname.
- Access control: the aquarium Caddy route allows peers in `192.168.1.0/24` and returns 403 to all other peers. This route does not import Authelia; the Authelia configuration and all other routes remain unchanged.

The root verified a fresh unauthenticated LAN browser load of `/` and same-origin `/api/config`; both returned HTTP 200. Forced public IPv4 requests through both Cloudflare addresses returned 403 for `/` and `/api/config`, with no JSON body. Direct public IPv6 HTTP requests could not be tested from this Mac because it has no working IPv6 connection. The LAN resolver now returns no public AAAA for this hostname.

An API save using the configured HTTPS `Origin` succeeded against the loopback service and persisted across a Compose restart. Before the LAN-only route was applied, an authenticated Settings edit was saved and verified after reload; the original three-example configuration was immediately restored, including its example flags. No service URLs or fish selections were changed. The current LAN API response matches baseline revision `0778042fed0e2065e9657b7209832a6b4820e7b4610b1e0e95d5dcd3e0e382b3`. Example service URLs remain examples until mappings are reviewed.

## Service configuration

The app reads and writes the versioned reef envelope through `/api/config`. Saves and the explicit **Restore examples** action use a revision check; a stale client receives `409 Conflict`. Cross-origin writes are rejected. In production, a mutating request must include a matching Origin or Sec-Fetch-Site: same-origin; headerless CLI writes receive 403. Unsupported methods receive 405 with Allow: GET, HEAD, PUT, POST. Writes use a temporary file and atomic rename. The data directory is separate from the application source, so code updates and rollbacks must preserve it.

Older browser-local service lists are imported explicitly: export the old list as JSON and choose **Import list** in the app. Imports accept the old service array and the current versioned envelope. App exports download the current shared list as JSON.

## Update from a reviewed source archive

Create an archive locally from the exact reviewed commit. `git archive` excludes uncommitted files, local `.data`, and `.env` files:

```sh
REVIEWED_SHA=<reviewed-commit>
git archive --format=tar.gz --output="/tmp/aquarium-homepage-${REVIEWED_SHA}.tar.gz" "$REVIEWED_SHA"
scp "/tmp/aquarium-homepage-${REVIEWED_SHA}.tar.gz" \
  "trappserv.er:/tmp/aquarium-homepage-${REVIEWED_SHA}.tar.gz"
```

On `trappserv.er`, keep the current source tree as the rollback copy, unpack the new archive into the application path, then build and start it. Use the current deployed SHA in the backup directory name; the initial deployed SHA is `6e5c30a`.

```sh
cd /home/trappserver/apps
CURRENT_SHA=6e5c30a
REVIEWED_SHA=<reviewed-commit>
mv aquarium-homepage "aquarium-homepage.previous-${CURRENT_SHA}"
mkdir -m 0755 aquarium-homepage
tar -xzf "/tmp/aquarium-homepage-${REVIEWED_SHA}.tar.gz" -C aquarium-homepage
rm "/tmp/aquarium-homepage-${REVIEWED_SHA}.tar.gz"
cd /home/trappserver/apps/aquarium-homepage
REEF_DATA_DIR=/home/trappserver/.local/share/reef-control \
  docker compose --project-name aquarium-homepage -f deploy/compose.yaml build
REEF_DATA_DIR=/home/trappserver/.local/share/reef-control \
  docker compose --project-name aquarium-homepage -f deploy/compose.yaml up -d
curl -fsS -o /dev/null -w 'config API: %{http_code}\n' \
  http://127.0.0.1:3004/api/config
```

The build runs in Node 24 inside Docker. Do not run `git pull` in the server source directory; it has no Git metadata. Keep the previous source directory until the update has been reviewed. Keep `/home/trappserver/.local/share/reef-control` in place for all application updates.

## Rollback

If the update fails, rebuild and restart from the preserved source directory. The configuration directory remains mounted and must not be deleted during an application rollback.

```sh
cd /home/trappserver/apps
FAILED_SHA=<failed-commit>
PREVIOUS_SHA=<sha-in-previous-directory-name>
mv aquarium-homepage "aquarium-homepage.failed-${FAILED_SHA}"
mv "aquarium-homepage.previous-${PREVIOUS_SHA}" aquarium-homepage
cd /home/trappserver/apps/aquarium-homepage
REEF_DATA_DIR=/home/trappserver/.local/share/reef-control \
  docker compose --project-name aquarium-homepage -f deploy/compose.yaml build
REEF_DATA_DIR=/home/trappserver/.local/share/reef-control \
  docker compose --project-name aquarium-homepage -f deploy/compose.yaml up -d
```

If shared configuration itself needs recovery, make a timestamped, mode-`0600` backup of `reef-config.json` before restoring a known good copy. Do not roll back or remove shared data as part of a code rollback.

## Caddy access configuration

The existing Caddyfile is `/home/trappserver/Documents/caddy_v2/Caddyfile`. The exact `aquarium.ryantr.app` handler inside the `*.ryantr.app` site block first matches `host aquarium.ryantr.app` plus `remote_ip 192.168.1.0/24` and proxies to `127.0.0.1:3004`; its host-only fallback returns 403. The aquarium handler does not import Authelia. Caddy's active container is `caddy-v2-caddy-1`; its config path is `/etc/caddy/Caddyfile` inside the container. The Authelia configuration and all other Caddy handlers/snippets were left unchanged.

Backups recorded during deployment and route updates:

- Initial Caddy setup: `/home/trappserver/Documents/caddy_v2/Caddyfile.pre-aquarium-20261103T134331Z`
- Authelia setup: `/home/trappserver/Documents/authelia/config/configuration.yml.pre-aquarium-20261103T134649Z`
- Caddy before applying the LAN-only route: `/home/trappserver/Documents/caddy_v2/Caddyfile.aquarium-20261103T195601Z.bak`

The LAN-only Caddy candidate passed validation before application. The live Caddyfile validated and the handler reloaded successfully; Caddy reported its existing formatting warning and the file was not reformatted. The earlier Authelia setup changed only the existing `two_factor` domain list by adding this hostname; default deny and other domains were preserved. The later LAN-only route update did not change Authelia.

To restore the Caddyfile captured immediately before the LAN-only route change, then validate and reload Caddy:

```sh
cp -p /home/trappserver/Documents/caddy_v2/Caddyfile.aquarium-20261103T195601Z.bak \
  /home/trappserver/Documents/caddy_v2/Caddyfile
docker exec caddy-v2-caddy-1 caddy validate --config /etc/caddy/Caddyfile
docker exec caddy-v2-caddy-1 caddy reload --config /etc/caddy/Caddyfile
```

This rollback restores the earlier Authelia-protected aquarium handler. Do not restore the Authelia configuration backup as part of this Caddy rollback; the LAN-only route update did not change Authelia. Do not replace the surrounding Caddy wildcard site, shared snippets, or other routes.

## Host inventory captured before deployment

Read-only inventory on 2026-11-03 found Ubuntu 24.04.5, Docker 27.3.1, Compose 2.29.7, and host Node 18.19.1. The app uses an isolated Node 24 image. Caddy and Authelia were already running. The host's `coretemp`, NVMe, and ACPI sensors, filesystem capacity, and network byte counters were readable without installing an exporter; later telemetry work must use explicit read-only mounts and show unavailable or stale data honestly. This inventory did not change the host.

## CPU temperature source and historical deployment checkpoint

At the historical reviewed live deployment checkpoint `6e5c30a`, the image did not include the CPU temperature API or host sensor mount. The source Compose file at that checkpoint prepared a narrow, read-only bind of `/sys/devices/platform/coretemp.0` to `/run/host-sensors/coretemp.0`, with `REEF_CPU_HWMON_ROOT=/run/host-sensors/coretemp.0`. The backend supports trusted `hwmon*` roots with chip names `coretemp`, `k10temp` or `zenpower`; the prepared default mount remains Intel-specific and has not been changed. AMD roots must be configured explicitly when the user deploys. It reads supported `temp*_label` / matching `temp*_input` pairs such as `Package id 0`/`Core N` for coretemp or `Tctl`/`Tdie` for AMD drivers, with chip-specific stable IDs; it exposes a stable `coretemp.0:package-id-0` default sensor ID. If the configured path, chip, label, or input is missing or unreadable, the reading is unavailable (or marked stale only when an earlier successful sample exists). It does not substitute a fabricated temperature. At that historical checkpoint, the scene heater indicator was not implemented and the prepared source had not been mounted or deployed on `trappserv.er`.

Current AQ-15 source includes the acrylic LCD thermometer, device-local Front glass / Side glass / Hidden placement, and a discovered CPU sensor selector. The client polls the read-only API every ten seconds; the reader checks supported hwmon roots and reports live, stale, or unavailable data without a simulated fallback. When `REEF_CPU_HWMON_ROOT` is unset or empty, the reader checks `/run/host-sensors/coretemp.0`, `/sys/devices/platform/coretemp.0`, and `/sys/class/hwmon`; a nonempty explicit root takes precedence. Current-source read-only execution inside the existing `trappserv.er` container discovered seven real coretemp sensors. A test-only local bridge also connects the current UI to that exact reader; it is verification infrastructure, not a shipped SSH integration. [AQ-15 evidence](asset-evidence/aq15/root-review-20261114/README.md) distinguishes these results from the already-running deployed API, which still returned unavailable during review. Root made no deployment or host/config changes. The user controls any deployment refresh.

## Docker build and configuration reference

The app is a TanStack Start/Nitro Node server. `npm run build` produces `.output/`, and `deploy/Dockerfile` builds it in a Node 24 Alpine stage and runs `node .output/server/index.mjs` as the unprivileged `node` user on port 3000. `deploy/compose.yaml` runs it read-only with all capabilities dropped, publishes `${REEF_BIND}:${REEF_HOST_PORT}` (default `127.0.0.1:3004`) for a reverse proxy, and bind-mounts the data directory and the CPU sensor directory.

```sh
cp .env.example .env        # edit values
docker compose --env-file .env -f deploy/compose.yaml up -d --build
curl -s http://127.0.0.1:3004/api/telemetry/cpu-temperature
```

The checked-in Compose defaults are for local review: the app binds to `127.0.0.1:3004`, and the config write-origin guard expects `http://localhost:3004`. If you change the host port or serve the app through a hostname or reverse proxy, set `REEF_PUBLIC_ORIGIN` in your private `.env` to the exact browser origin, including its scheme and any non-default port (for example, `https://aquarium.example.com`). Configuration writes from a different origin are rejected. The live deployment details above document the existing installation and are not changed by these reusable defaults.

See [.env.example](../.env.example) for every variable. Note that relative paths in `.env` (such as `REEF_DATA_DIR`) resolve from the directory of `deploy/compose.yaml`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `REEF_PUBLIC_ORIGIN` | Yes, when changing the local default host or port, or using a proxy | Exact origin browsers use. Config writes from other origins are rejected. |
| `REEF_DATA_DIR` | Recommended | Host directory persisting `reef-config.json`; must be writable by uid 1000. Defaults to `../data`. |
| `REEF_BIND`, `REEF_HOST_PORT` | No | Published address and port. Defaults `127.0.0.1` and `3004`. |
| `REEF_CPU_SENSOR_HOST_PATH` | No | Host `coretemp` directory mounted read-only. The container will not start if it does not exist (for example on AMD CPUs or VMs); remove the mount and `REEF_CPU_HWMON_ROOT` there, and the API reports `unavailable`. |
| `REEF_CONFIG_PATH`, `REEF_CPU_HWMON_ROOT` | No | Set by the image and Compose; override only outside Docker. |
| `REEF_DISK_SOURCES` | No | JSON array of trusted Linux disk sources with `id`, `label`, and absolute `directory`. Each directory must be on a selected ext or XFS filesystem and visible to the process. Use a narrow read-only directory bind for each disk when running in a container. |
| `REEF_NETWORK_SOURCE_ID`, `_LABEL`, `REEF_NETWORK_STATS_ROOT` | No | All three enable the network traffic API; also add a read-only mount of the interface statistics directory. Not wired in Compose yet. |
| `REEF_DEFAULT_QUALITY` | No | Default 3D graphics quality tier (`standard`, `medium` / `high`, or `max`) injected at SSR/runtime without rebuilding the image. Precedence: `?reefQuality=` query > per-device Settings → Graphics quality > `REEF_DEFAULT_QUALITY` > build-time `VITE_REEF_DEFAULT_QUALITY` > `standard`. |

Tell Compose about `HOST`/`PORT` only if you change the container port; the image defaults are `0.0.0.0:3000`.

Disk source example for an existing read-only mount inside the container:

```json
[{"id":"archive","label":"Archive disk","directory":"/run/reef-disks/archive"}]
```

Settings → Top-off reservoir selects a single disk, all configured disks, or Hidden. The read-only `/api/telemetry/disk-capacity` endpoint accepts a `scope` ID and reports exact byte totals as decimal strings. Aggregate capacity counts each supported filesystem once. An unreadable source marks a previous measurement stale or returns unavailable until a reading succeeds.
