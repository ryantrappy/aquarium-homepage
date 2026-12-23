# AQ-159 Visual Verification — Mobile Landscape Rotation & Scaling

Live production Chrome WebGPU (`?reefQuality=max`, 2× DPR, 22 inhabitants, `0` console errors/warnings) captures verifying rotated mobile portrait (`402×874`), unrotated physical mobile landscape (`874×402`), top-layer rotated `<dialog>` modals, and unchanged desktop (`1440×900`).

| View | Capture | Notes |
| --- | --- | --- |
| Desktop laptop `1440×900` (non-mobile) | [webgpu-max-desktop-1440x900.jpg](webgpu-max-desktop-1440x900.jpg) | Unrotated (`--aquarium-stage-rotated: 0`), `7.8 m` enclosure half-width, full desktop chrome & labels unchanged. |
| Mobile portrait `402×874` (raw rotated `+90deg`) | [webgpu-max-mobile-402x874-rotated.jpg](webgpu-max-mobile-402x874-rotated.jpg) | Rendered rotated `+90deg` clockwise into an `874×402` logical landscape stage (`--aquarium-stage-rotated: 1`) with full wide reef and seamless `10.75 m` enclosure bounds. |
| Mobile portrait `402×874` (viewed upright `-90deg`) | [webgpu-max-mobile-402x874-upright.jpg](webgpu-max-mobile-402x874-upright.jpg) | Same capture rotated upright as held on a phone: full wide dual-island reef + central arch, scaled controls, zoom bar, thermometer, and horizontal fish labels. |
| Mobile portrait `402×874` Services modal (viewed upright) | [webgpu-max-mobile-402x874-services-upright.jpg](webgpu-max-mobile-402x874-services-upright.jpg) | Top-layer `<dialog>` rotated `+90deg` centered (`640×382` logical), zero clipping or overflow. |
| Mobile physical landscape `874×402` (unrotated `0deg`) | [webgpu-max-mobile-landscape-874x402.jpg](webgpu-max-mobile-landscape-874x402.jpg) | Physical landscape stays at `0deg` (`--aquarium-stage-rotated: 0`) with identical container-query compact scaling. |
