# PR #99 — Standard-Tier Compact Procedural Coral LOD (WebGPU, Rebased on #96)

## Summary
Rebased cleanly onto current `main` (`c2a2152`, including `#96`) while preserving **100% of `#96`'s `quality: reefQuality` plumbing, `STRAND_SHOULDER` individual tentacle motion, staggered two-row zoanthid lashes, seam joins, and baked crown `exposure`**, and extending `compact = options.quality === 'standard'` to `inflateAcan` (`acan-tissue.ts`), `hammerTissue` (`hammer-coral.ts`), `oralDisc` (`reef-tentacles.ts`), and slightly tighter Standard subdivision in `zoanthid-crowns.ts` & `reef-tentacles.ts`.

WebGPU Max (`compact = false`) remains **bit-for-bit identical** (`0.00 / 255` MAD, `∞ dB` PSNR across all coral crowns).

## Isolated Standard-Tier Triangle Savings (`main @ c2a2152` incl. `#96` → Rebased PR #99)

| Procedural Coral Colony | WebGPU Max (`100%`) | Current `main @ c2a2152` Standard (`#96`) | Rebased PR #99 Standard | Remaining Delta vs `main` |
| --- | ---: | ---: | ---: | ---: |
| `coral_05_hammer_lps_leftfront` | `118,627` | `118,627` (`0.0%`) | `60,843` (`-48.7%`) | **`-57,784` (`-48.7%`)** |
| `coral_06_acanthastrea_cluster` | `90,300` | `90,300` (`0.0%`) | `36,516` (`-59.6%`) | **`-53,784` (`-59.6%`)** |
| `coral_04_torch_euphyllia_left` | `213,280` | `146,816` (`-31.2%`) | `98,208` (`-54.0%`) | **`-48,608` (`-33.1%`)** |
| `coral_14_anemone_goniopora_rightfront` (Rose BTA) | `221,000` | `157,274` (`-28.8%`) | `114,738` (`-48.1%`) | **`-42,536` (`-27.0%`)** |
| Zoanthids (`5` colonies + `6` wall patches) | `705,602` | `522,165` (`-26.0%`) | `388,362` (`-45.0%`) | **`-133,803` (`-25.6%`)** |
| **All Procedural Corals Total** | **`1,348,809`** | **`1,035,182` (`-23.3%`)** | **`698,667` (`-48.2%`)** | **`-336,515` (`-32.5%`)** |

## Head-to-Head Warmed Live-Motion Standard WebGPU Benchmark (`1440×900` @ 2×, `prefers-reduced-motion: no-preference`)

| Metric | Current `main @ c2a2152` Standard (`#96`) | Rebased PR #99 Standard (`#96 + PR #99`) |
| --- | --- | --- |
| Canvas resolution (`ready → warmup 5s → after 90f / 180f`) | `1440×900 → 2160×1350 → dropped back to 1440×900` | **Locked at `2160×1350` (`1.5×` DPR) from `ready` through all 180 frames** |
| Window 1 (90 frames): `mean` / `p50` / `p95` / `fps` | `17.59 ms` / `16.7 ms` / `33.3 ms` / `56.8 fps` | **`16.85 ms` / `16.7 ms` / `18.0 ms` / `59.3 fps`** |
| Window 2 (next 90 frames): `mean` / `p50` / `p95` / `max` / `fps` | — | **`16.67 ms` / `16.7 ms` / `18.0 ms` / `18.5 ms` / `60.0 fps`** |

## Native WebGPU Comparisons & Crown Close-Ups (`main @ c2a2152` vs Rebased PR #99)

### WebGPU Max (`?reefQuality=max`, `2880×1800` — Bit-for-Bit Identical, `0.00 / 255` MAD)
![WebGPU Max comparison](./comparison-max.png)

### WebGPU Standard (`/`, `2160×1350` — Crown Close-Ups: Zoanthids | Hammer & Acan | Rose BTA)
![WebGPU Standard comparison](./comparison-standard.png)

- **Hammer & Acan close-up**: `5.72 / 255` MAD (`25.59 dB` PSNR) — visually indistinguishable curved hammer tips and pleated Acan heads.
- **Rose BTA close-up**: `1.85 / 255` MAD (`33.37 dB` PSNR) — visually identical tentacle crowns.
- **Zoanthid close-up**: `8.80 / 255` MAD (`21.83 dB` PSNR) — slightly sparser lashes (`25 → 17`) while preserving staggered two-row `#96` lash profiles and baked `exposure`.

## Verification
- `npm run typecheck` — passed
- `npm test` — all 113 test files passed (including `webgpu-standard-coral-lod.test.ts`, `reef-fresh.test.ts`, `zoanthids.test.ts`, `hammer-coral.test.ts`)
- `npm run build` — passed
- Native WebGPU (`data-renderer="webgpu"`) visually inspected and live-benchmarked on both Max and Standard with zero console errors.
