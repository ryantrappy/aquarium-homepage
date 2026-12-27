# Photorealism performance and asset-delivery budgets (AQ-70.3)

<!-- AGENT_DOC_METADATA
Category: Specification / Budgets
Status: Active
Authority: Active Specification
Backlog: AQ-70.3, AQ-76, AQ-106, AQ-123, AQ-153, AQ-190
Owner: @Sol
Updated: 2026-12-27
Upstream: docs/requirements.md, docs/asset-contract.md, docs/rendering.md
Downstream: src/rendering/assets/budgets.ts, src/rendering/assets/budgets.test.ts
-->

> [!NOTE]
> **Agent Context & Authority** — Active budget policy. AQ-123 separates Max and Medium from the Standard scene allowance. The 2026-11-14 update corrects reachable quality recovery, while retaining every frame, asset and scene cap. AQ-106 adds one separate supplied-fish class with a hash-scoped PNG exception; historical totals below remain dated measurements, not current frame-performance certification.

Photorealism raises texture resolution, geometry density and shading cost.
These budgets exist so each photoreal task can prove it fits — before the
renderer and asset upgrades land, not after. The machine-readable form of
this document is `src/rendering/assets/budgets.ts`; the automated check is
`src/rendering/assets/budgets.test.ts`, which runs as part of `npm test`
and fails the suite when any live manifest asset exceeds its class budget
or a non-grandfathered asset lacks compressed texture delivery, except for the exact AQ-106 supplied hash.

**Historical measurement scope (2026-11-09).** The recorded totals cover the manifest
GLBs (6 Blender hero fish, 8 coral colonies, 2 rock islands, 13 splat-fish)
plus the two licensed proof-candidate fish that load at runtime. The sand
bed is procedural (AQ-73 aragonite bed, 512² pixel-gen cache) with no GLB
file, so it has a doc-only texture budget and no download budget. The
$0 asset budget (CC0 / CC-BY-4.0 / custom only) is unchanged and is not
restated here — see `docs/asset-contract.md`.

## 1. Per-asset-class budgets

| Class | Max file | Max tris | Max texture | Max maps | Max 1 texture | Max GPU / asset |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Hero fish (Blender, 6) | 2 MiB | 25,000 | 1024 px | 4 | 768 KiB | 16 MiB |
| Background fish (splat, 13) | 2.5 MiB | 25,000 | 1024 px | 4 | 2 MiB | 16 MiB |
| Supplied service fish (AQ-106, 1) | 2 MiB | 25,000 | 1024 px | 4 | 768 KiB | 16 MiB |
| Coral colony (8) | 2.5 MiB | 40,000 | 512 px | 8 | 512 KiB | 10 MiB |
| Rock island (2) | 2.5 MiB | 30,000 | 512 px | 4 | 768 KiB | 5 MiB |

| Class | Max total file | Max total tris | Max total GPU |
| --- | ---: | ---: | ---: |
| Hero fish | 12 MiB | 150,000 | 96 MiB |
| Background fish | 32.5 MiB | 325,000 | 208 MiB |
| Supplied service fish | 2 MiB | 25,000 | 16 MiB |
| Coral colony | 20 MiB | 320,000 | 80 MiB |
| Rock island | 5 MiB | 60,000 | 10 MiB |

**Rationale.** Caps sit ~15–40% above the largest asset already in the
class, so the current scene passes with headroom for the photoreal rebuilds
(AQ-70.9/70.10 hero fish, AQ-70.11 coral) while still catching regressions.
The blue-tang splat-fish is the background-fish outlier on every axis
(2.36 MB file, 19,406 tris, 1.70 MB of textures at 1024 px while its
siblings are 512 px); the caps admit it, they do not bless it — a rebuild
should bring it in line with its siblings. Texture dimension is the
binding GPU constraint: a 1024 px RGBA8 map with mipmaps costs ~5.6 MiB,
so the 16 MiB per-fish GPU cap is exactly three 1024 px maps.

**AQ-106 supplied-fish class.** This does not enlarge or alter the six
contract-validated hero candidates. The existing snowflake-moray partial
GLB is 1,294,560 B / 6,712 triangles; its largest PNG map is 745,807 B,
and the three maps estimate to 7,340,031 B (~7.0 MiB) GPU memory. It fits
the separate one-asset class. The file's SHA-256 is
`810e641d69159d4b97db42cc48e7392e1861381777984721368ed5d18a450d5d`.

## 2. Download budgets

### Reef-fresh presets, December 12

Max is the full-quality authoring and showcase target for a 24 GB M3 MacBook Air. Review the uncompressed mesh and PNG masters there first. Build the lighter derivatives from that approved art. Visitors opt into Max with `?reefQuality=max` or Medium with `?reefQuality=medium` (alias `high`). Standard remains the adaptive default.

| Preset | Scene GLBs | All fish within scene | First paint, up to three fish | Decoded model textures | Measured GLBs | Estimated textures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Max | 1,024 MiB | 256 MiB | 32 MiB | 3,072 MiB | 341.29 MiB | 698.67 MiB |
| Medium | 96 MiB | 24 MiB | 3.5 MiB | 1,024 MiB | 57.05 MiB | 405.33 MiB |
| Standard | 40 MiB | 24 MiB | 3.5 MiB | 512 MiB | 39.66 MiB | 225.33 MiB |

These are engineering allowances for each complete scene. The fish loaded before first paint count toward the fish total and all fish count toward the scene. The Max allowance reserves approximately 8 GiB in a planning scenario with two copies of up to 1 GiB of encoded assets and two copies of up to 3 GiB of model textures. The rest accommodates geometry, render targets, process overhead, OS and other applications. Actual lifetimes and copies depend on the browser. [MDN's WebGL memory guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#budget_vram_conservatively) explains why a portable GPU memory ceiling cannot be queried. This planning allowance still needs native M3 Air validation at higher loads. Avoid adding bytes solely to fill the allowance.

**First paint (AQ-190, December 27).** Vite measures the GLBs in `scene/fish-models.ts` for each renderer at build time. The aquarium loads up to three distinct species in service order. When the next model would exceed the selected limit, that species and the rest of the queue keep their clickable previews until the 3D models arrive. No extra requests are needed to measure them.

The public demo starts with the clownfish, yellow tang and blue tang. Together they cost 2,045,800 bytes on WebGPU and 3,849,956 on WebGL. On Standard and Medium WebGL only the first two block the scene, for 2,216,540 bytes under the 3,670,016-byte cap. Max fits all three on both renderers.

The automated check in `budgets.test.ts` resolves the current URLs for the 23 colonies, rock and rubble, then measures both the public demo and the five example services in their own order. It reads the embedded image dimensions and estimates RGBA8 plus mipmaps. This excludes procedural textures, multisample buffers and other render targets. Run `REPORT_REEF_BUDGETS=1 npx vitest run src/rendering/assets/budgets.test.ts --reporter=verbose` to print bytes. The original manifest asset limits and Standard regression fixture below remain in force. The 16.7 ms target also remains in force. See [preset measurements](asset-evidence/aq123/README.md) for the frame-time gap.

### Earlier manifest fixture

| Budget | Cap | Measured at `c38674f` |
| --- | ---: | ---: |
| Phase 0 blocking fish bytes (first paint) | 3.5 MiB | 2,786,052 B |
| Total runtime fish GLBs (15-species c38674f baseline) | 24 MiB | 19,210,848 B |
| Total scene GLBs (fish + reef, c38674f baseline) | 40 MiB | 35,287,324 B |
| Runtime GPU texture memory (c38674f baseline) | 512 MiB | 205,520,866 B (196.0 MiB) |

**Rationale.** Phase 0 is the AQ-76 lazy-load contract: only the first 3
configured species block first paint (yellow-tang, banggai-cardinalfish,
royal-gramma in service order). The 24 MiB fish and 40 MiB scene caps were
sized against the 15-species c38674f baseline; the standard roster has since
grown to 16, and AQ-106 adds one separate supplied resident. The November
supplied-moray fixture below fits those caps;
arbitrary custom service ordering can change phase-0 bytes. The 512 MiB GPU
cap still has substantial headroom over the 196.0 MiB baseline measurement.

**AQ-106 configured-moray scenario (2026-11-15).** Including the supplied
GLB conservatively in the current scene yields 20,505,408 B total fish
GLBs, 36,581,884 B total scene GLBs, 212,860,897 B (~203.0 MiB) estimated
GPU texture memory, and 367,791 static scene triangles. These remain under
the existing 24 MiB / 40 MiB / 512 MiB caps. Phase 0 still depends on the
first three configured service species; its combined byte total was not
re-measured for arbitrary custom service order. This calculation includes
one moray only; the schema rejects assigning it to multiple services.

**Resolved 2026-11-14 — GPU cap raised 256 → 512 MiB (Ryan's decision).**
Promoting the 16 standard species to hero fish at the current 1024 px ×
3-map texture sizes would cost ~256 MiB of GPU texture memory for fish
alone; adding ~7 MiB for the supplied moray and ~63 MiB for the reef gives
~326 MiB, over the old 256 MiB cap. The
tension above offered three options; the third was "raise this cap with a
measured justification," and this is it: Ryan views the page on newer
MacBooks, iPhone 18 Pro, and an RTX 3080 PC (10 GB VRAM), all far above
the old cap. 512 MiB is 2× the old cap, fits that standard-plus-moray
scenario with ~186 MiB headroom, and still catches runaway texture growth.
KTX2 delivery is required for new or rebuilt assets except the exact
hash-scoped AQ-106 asset; 512 px maps remain an available lever.

**Addendum 2026-11-09 — Desjardins' sailfin tang (Ryan's sailfin decision).**
The standard roster grew from 15 to 16 species. The sailfin is a visual-only
display fish: it is **not** a configured service species, so it loads
lazily in the background and Phase 0 is unchanged at 2,786,052 B. Its GLB
(`download_testing_copies/zebrasoma_desjardinii-copy.glb`, 1,488,244 B,
4,760 tris, three 768×768 PNG maps = 9,437,184 B GPU) moves the true
runtime totals to: total fish GLBs **20,699,092 B** (cap 24 MiB, ~18%
headroom), total scene GLBs **36,775,568 B** (cap 40 MiB), GPU texture
memory **214,958,050 B (~205.0 MiB)** (cap 256 MiB), scene triangles
365,839. All caps still hold. Note: `budgets.test.ts`'s "loaded scene"
test counts only the splat fish and the two proof files, so it does **not**
count the sailfin — the automated test stays green while the true totals
grow as recorded here. Any future test that recomputes the totals from the
live manifest must include the display fish.

**Update 2026-11-09 (same day) — sailfin removed from the default scene.**
Ryan had the sailfin taken out of the tank: a hero fish with no link reads
as a missing link. The sailfin stays a roster species and an optional add
for a new service, but it no longer loads by default — so the true runtime
totals return to the PR #30 baseline: total fish GLBs **19,210,848 B**,
total scene GLBs **35,287,324 B**, GPU texture memory **205,520,866 B
(~196.0 MiB)**, scene triangles **361,079**. All caps still hold. If a
service is ever mapped to the sailfin, the totals become the addendum
figures above (20,699,092 B fish GLBs, 214,958,050 B GPU).

## 3. Frame-time budgets (both viewports)

| Metric | Budget | Mechanism |
| --- | ---: | --- |
| Frame-time target (p50) | ≤ 16.7 ms (60 fps) | Target, not a tripwire |
| Sustained p95 | ≤ 22 ms | Above this, the quality tier steps down |
| Sustained EMA policy | >19ms steps down; <17.5ms with p95 ≤22ms probes recovery | `AdaptiveQualityController`; recovery is not a frame-budget pass |
| Viewports | 1440×900 and 402×874, scale 1 | No broader device matrix |

The runtime quality-tier mechanism (AQ-70.3 AC #3) already exists and is
wired in: `AdaptiveQualityController` (`src/rendering/scene/runtime-quality.ts`)
records every frame interval in `aquarium.ts` `tick()`, evaluates ~2 s
windows, steps down High → Balanced → Low after 2 consecutive slow windows
(EMA > 19 ms or p95 > 22 ms), steps back up after 3 fast windows
(EMA <17.5ms and p95 ≤22ms), with a5s cooldown. The former13ms recovery condition was unreachable on a healthy60Hz vsynced browser (~16.67ms intervals). Recovery now admits that observation while retaining a1.5ms hysteresis gap below the19ms slow EMA. A vsync-capped interval cannot establish spare GPU capacity; this is a bounded probe and the unchanged overload rules may lower quality again. Neither the16.7ms target nor the22ms p95limit is relaxed. Tiers lower cost automatically:
Standard caps pixel ratio at 1.5 on High and 1.0 on Balanced and Low.
Low tightens the LOD depth bands by 15%. On WebGPU, Low halves the
normal shadow refresh rate from once every three rendered frames to
once every six, keeping the last map visible between updates (AQ-153).
The WebGL fallback still disables key-light shadows on Low.
Hidden, paused and prefers-reduced-motion frames never
count as load. The controller's thresholds are asserted against
`FRAME_TIME_BUDGET` in `budgets.test.ts`, so the doc and the code cannot
drift apart silently. The original mechanism was delivered by PR #22 (AQ-76); the2026-11-14 recovery-policy correction is tracked under AQ-76. [Recovery evidence](asset-evidence/aq76/recovery-20261114/README.md) separates helper correctness from native runtime-budget acceptance.

Surface-driven lighting (AQ-96 / AQ-98, 2026-11-11) adds no asset bytes
and no GPU texture memory — the wave field, surface shader, shaft plane,
and raymarched shafts are all procedural — and its frame cost is governed
by the tier mechanism above: the raymarched shaft pass runs on High only,
the upgraded shaft plane on Balanced, and a half-alpha plane on Low. No
cap in this document changes for that work.

## 4. Texture delivery: compressed textures required for new assets

**Rule.** Every new or rebuilt photoreal asset must ship its textures as
KTX2 / Basis Universal (`image/ktx2` in the GLB),
loaded via three.js `KTX2Loader`. Geometry compression (meshopt or Draco,
e.g. via glTF-Transform) is recommended for the same rebuilds but is not
yet a enforced requirement — no such tooling exists in the repo today, and
inventing a requirement nobody can run would make the check dishonest.
LODs follow the AQ-76 mechanism, which is animation-rate only: there is no
distance sprite swap (the LOD2 thumbnail-sprite tier was removed 2026-11-09
at Ryan's direction — fish keep their full GLB at every depth); no decimated
`*_lod1.glb` assets are generated.

**Grandfathering.** All 29 manifest assets predate this budget and ship
PNG textures — 0 of 29 use KTX2, 19,378,852 B of embedded PNG in total.
They are grandfathered by id in `GRANDFATHERED_UNCOMPRESSED_ASSET_IDS`
(`src/rendering/assets/budgets.ts`); that list is frozen at commit
`c38674f` and never grows. The automated check fails any asset id that is
not in that set unless its textures are all KTX2. That is the enforcement:
a new asset either ships compressed textures or the suite goes red.

**Hash-scoped AQ-106 exception (not grandfathering).** The supplied moray
is a separate `runtimeSuppliedAssets` entry, not one of those 29 assets or
the six hero candidates. Its existing three PNG maps remain byte-for-byte
unchanged. `SUPPLIED_UNCOMPRESSED_ASSET_EXCEPTIONS` permits PNG only when
the species ID, exact GLB SHA-256 above, and all-PNG texture inventory
match; changed or unrelated assets still require KTX2. The manifest also
records that author and external-source/license evidence were not provided
in AQ-106, so this exception is not a license or Root asset approval.

**Why KTX2 pays.** The same 1024 px map costs ~5.6 MiB of GPU memory as
RGBA8 and ~1.4 MiB as BC7. The whole current scene's textures are
~196 MiB of GPU memory as PNG/JPEG; as KTX2 they would be ~50 MiB. That
headroom is what makes the hero-fish promotion (above) fit.

## 5. Baseline measurements at `c38674f` (AQ-70.3 AC #4)

Measured from the checked-in files at commit `c38674f` (PR #29 merged),
not from a browser session. Triangle counts come from the GLB index
accessors; texture dimensions from the PNG IHDR / JPEG SOF headers inside
each GLB; GPU memory is decoded RGBA8 + mipmaps (×1.33), BC7 where KTX2.
File bytes are the on-disk GLB sizes, which the manifest checker already
verifies against the manifest hashes.

| Asset class | Assets | File bytes | Triangles | Texture bytes | GPU memory |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hero fish (Blender, not yet loaded) | 6 | 8,058,860 | 96,896 | 4,814,822 | 96.00 MiB |
| Background fish (splat) | 13 | 11,920,700 | 139,942 | 7,229,346 | 64.00 MiB |
| Coral colony | 8 | 11,846,320 | 161,672 | 4,621,107 | 54.67 MiB |
| Rock island | 2 | 4,230,156 | 49,144 | 2,713,577 | 8.00 MiB |
| Proof fish (not in a manifest) | 2 | 7,290,148 | 10,321 | 6,910,236 | 69.33 MiB |
| **Scene totals at c38674f (loaded; hero fish excluded)** | **25** | **35,287,324** | **361,079** | **21,474,266** | **196.0 MiB** |

Per-asset maxima: hero fish 1,432,684 B / 17,226 tris; background fish
2,360,008 B / 19,406 tris (blue-tang, the outlier); coral 2,236,728 B /
34,176 tris (acropora-table); rock 2,125,240 B / 24,572 tris. Thumbnail
sprites (`public/fish/*.webp`, 15 files) add 630,998 B of download.
Total embedded texture bytes across all manifest GLBs: 19,378,852 B, all
PNG — KTX2 count is 0.

**Outlier to fix, not to budget around.** The proof-candidate clownfish
(`src/rendering/proof/candidate-real-clown.glb`, 5,973,300 B) carries
three 2048 px maps — 67,108,863 B (~64 MiB) of GPU texture memory for one
fish, a third of the whole scene's texture memory. It is not in any
manifest, so the automated check does not cover it; it is recorded here
so starter-fish replacements in AQ-70.9 can be judged against it. The proof tang
(1,316,848 B, 1× 1024 px map, 5.33 MiB GPU) is already inside the
hero-fish caps.

### Full-scene look-dev measurements

The December 11 baseline uses the current five example services on the reef-fresh layout, renderer revision `6b10677`, and the existing clownfish thumbnail as the browser icon. Use a fresh Chrome session on Apple M4 at DPR 1 and `/?lookdev=1&seed=2026&time=1.25&preset=full-scene&labels=off`. Wait for bridge readiness and 130 animation frames, then read the rolling 120-frame summary. Each run resolved five inhabitants without browser errors or missing assets.

| CSS viewport and raw data | rAF p50 / p95 | Draw calls | Submitted triangles | GLB bytes |
| --- | ---: | ---: | ---: | ---: |
| [1440×900](asset-evidence/aq70-3/reef-fresh-1440-20261211.json) | 50.0 / 83.3 ms | 122 | 4,373,269 | 38,961,336 |
| [402×874](asset-evidence/aq70-3/reef-fresh-402-20261211.json) | 33.3 / 50.0 ms | 124 | 4,373,293 | 38,961,336 |

Each viewport loaded 26 GLBs totaling 37.16 MiB, under the 40 MiB scene limit for this configuration. Both median intervals exceed the 16.7 ms target. See the [adaptive homepage samples](asset-evidence/aq70-13/reference-20261211/README.md#native-homepage-modes) for ordinary playback. The following historical measurements use different populations and reef assets. They cannot establish a performance improvement or certify a full roster.

The December 3 laptop run used a fresh Chrome profile on Apple M4, DPR 1, the default 29 inhabitants, seed 2026 and scene time 1.25 s. The bridge reported all assets ready. The table shows presentation intervals and aggregate draw work across rendering passes. Look-dev fixes quality at High and freezes the pose. Normal adaptive performance requires its own measurement.

| Source revision | CSS viewport | rAF samples | rAF p50 / p95 | Draw calls | Triangles drawn | Encoded asset bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `fc2d42f` | 1440×900 | 103 | 33.4 / 50.0 ms | 656 | 11,044,916 | 55,044,583 |
| `0e958a0` (historical) | 1440×900 | 45 | 51.2 / 100.1 ms | 237 | 4,276,410 | 23,501,388 |
| `0e958a0` (historical) | 402×874 | 43 | 64.7 / 84.7 ms | 177 | 2,495,850 | 23,501,388 |

The December laptop load requested 34 GLBs totaling 53,660,028 encoded bytes (51.17 MiB), **11.17 MiB over the 40 MiB scene GLB budget**. The remaining encoded bytes came from other assets. Median CPU render-call time was 3.0 ms. The 33.4 ms median presentation interval exceeded the 16.7 ms target in this fixed-quality run. The phone figures describe the earlier scene. [December laptop statistics and GLB requests](asset-evidence/aq70-3/laptop-20261203.json) · [Earlier laptop capture](asset-evidence/aq70-2/baseline-before/laptop-full-scene-run1.json) · [Earlier phone capture](asset-evidence/aq70-2/baseline-before/phone-full-scene-run1.json)

## 6. How the automated check works

`src/rendering/assets/budgets.test.ts` runs inside `npm test` and:

1. **Unit-tests the policy** (`evaluateAssetBudget`, `evaluateSceneBudgets`):
   over-budget files, triangles, texture dimensions, map counts, single
   texture bytes and GPU memory all fail; uncompressed textures fail for
   non-grandfathered assets and pass for grandfathered ones; KTX2 assets
   pass; invalid measurements fail closed.
2. **Enforces the live manifests**: it reads the three strict contract manifests and the separately recorded AQ-106 runtime-supplied asset,
   counts indexed and non-indexed triangle lists, strips and fans. It reads embedded image dimensions and checks that KTX2 images have a Basis texture reference and a supported ETC1S or UASTC descriptor. The suite fails when
   any asset or any class total exceeds its budget, or when a
   non-grandfathered asset lacks KTX2 delivery outside the exact hash-scoped
   exception. It also fails on stale
   grandfather entries, so the frozen list cannot silently rot.
3. **Enforces the historical scene fixture totals**: Phase 0 fish bytes, total fish GLB
   bytes, total scene GLB bytes and runtime GPU texture memory (including
   the two unmanifested proof fish) against §2. The fixture omits assets now requested by the default scene. The December laptop measurement above tracks the resulting coverage gap.
4. **Guards the frame-time mechanism**: it asserts the adaptive-quality
   controller's step-down/step-up thresholds equal `FRAME_TIME_BUDGET`
   (§3), so a threshold change in either place fails the suite.

Deliberate non-change: the hash checker
(`scripts/check-reef-asset-manifests.mjs`, exercised by
`manifest-checker.test.ts`) was **not** extended. It is a pure integrity
checker — file presence, byte sizes, SHA-256, inspection identity — and
budget evaluation needs GLB parsing (triangles, texture dimensions) that
does not belong in it. The budget check lives beside it in the same
`npm test` run, which is what AC #2 requires ("an automated check, part
of npm test"), without duplicating enforcement in two places that could
drift apart.

**When budgets change.** A budget change is a deliberate decision, not a
test fix: update the caps in `budgets.ts`, the tables in this document,
and the rationale for the change in the same PR. If a new asset cannot
fit a cap, the PR either shrinks the asset or raises the cap with a
measured justification — it must not silently edit the test to pass.


## AQ-103 static surface radiance allocation (2026-11-14)

The surface adds one 128×128×6 RGBA8 cube with a full mip chain: 524,280 color bytes (about 512 KiB), plus implementation-dependent depth/renderbuffer storage and driver overhead. It captures six faces at initialization or an enclosure-layout revision, with no per-frame recapture; existing shadows are frozen and reused during capture. The water itself remains a single surface draw. This scoped allocation calculation is not a measurement of total GPU memory or a full-scene frame-budget pass. Failure retains the analytic fallback and releases any allocated target. Source: `src/rendering/scene/water-radiance-probe.ts`; lifecycle and failure coverage: its adjacent tests plus `aquarium-lifecycle.test.ts`.
