# Tridacna Clam Calcareous Scutes & Veined Mantle Interior (`webgpu-clam.ts`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ddd1a9c`) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Changes

- **Calcified Cream-Ivory Scalloped Shell Scutes** (`webgpu-clam.ts`): Lifted `Mat_Tridacna_Shell_glTF` out of dark charcoal-brown into sculpted calcified cream-ivory outer flutes (`vec3(0.96, 0.90, 0.76)`) over recessed taupe limestone grooves (`vec3(0.42, 0.37, 0.30)`) with warm sand-bounce ridge fill matching `docs/more-realistic-reef-guide.png`.
- **Veined Inner Mantle Throat**: Retained the crisp authored iridescent blue spotted front mantle lip while adding subtle sinuous turquoise mantle veining and delicate siphon-lip depth inside the recessed throat (`uv(1).x < 0.34`).

## Comparison Captures

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800`)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350`)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/webgpu-clam.test.ts` — 2/2 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): 0 console errors/warnings on Max and Standard
