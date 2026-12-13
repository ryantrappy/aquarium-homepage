# Watchman goby eye reflection

The yellow watchman goby's author-painted pupil was hard to see under the tank lighting. The material now attenuates and broadens the base specular lobe over the mapped eye and keeps a smaller clearcoat glint. The scope is limited to the existing named goby material with its atlas loaded. The fish uses its existing GLB.

![Matched goby macro crops with original on the left and revised eye on the right](comparison.jpg)

The comparison uses the native 1440×900 browser scene with seed 2026. Rows show the fish-macro view at 1.25 and 3.00 seconds. Each frame changed 23 pixels by more than one RGB level, all inside `[784, 433, 790, 438)` in screen coordinates. The mean luma in the seven-by-five-pixel eye sample fell from 137.7 to 129.4 and from 138.2 to 130.3 respectively. The tank overview had nine changes above that threshold, all in a four-by-three-pixel region over the goby eye. The browser reported no asset failures or shader errors.

This review covers the eye reflection. Fin contours and the remaining roster material criteria are open.
