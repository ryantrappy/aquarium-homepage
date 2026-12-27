# Photoreal reef-tank reference set (AQ-70.1)

<!-- AGENT_DOC_METADATA
Category: Research
Status: Active
Authority: Informational
Backlog: AQ-70.1
Owner: @gemini
Updated: 2026-11-29
Upstream: docs/requirements.md, backlog/tasks/aq-70.1 - Research-a-photoreal-reef-tank-reference-set-and-define-a-measurable-realism-rubric.md
Downstream: docs/photorealism-rubric.md, docs/baked-lighting-spike.md
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Research / Reference Set
> - **Status**: Active
> - **Authority**: Informational
> - **Backlog Reference**: `AQ-70.1`
> - **Summary**: Catalogs the primary project goal visual (`docs/more-realistic-reef-guide.png`), 35 exact visual references (plus 11 gallery/resource links), and a verified per-item CC0 / CC BY 4.0 asset-source shortlist with explicit NC/ND/SA/paid rejections.

Reference photographs and source links for judging whether the rendered
aquarium reads as a real front-on home reef tank — not open ocean, not a
blurry backdrop — under typical 14,000–20,000 K LED fixtures with white +
royal-blue/actinic channels. This document mixes exact image file pages with
galleries, categories, credit pages, asset sources, and a model sample; the inventory below counts only references to a specific image or illustration.
The reference set is link-only. Bundling follows the
$0 rule (CC0 / CC BY 4.0 / custom only, see `docs/asset-contract.md`); a
reference marked CC BY-SA is for visual study under the project bundle rules.
The use notes in §7 identify features to compare. Use the image for
composition and a documented fixture specification for lighting calibration.

## 0. Project Goal Visual

![Project goal visual: reef composition, coral plan, Blender modeling, and Three.js implementation guide](more-realistic-reef-guide.png)

**[`docs/more-realistic-reef-guide.png`](more-realistic-reef-guide.png) is the primary goal visual for the project.** Every visual, layout, modeling, and rendering pass should aim toward the clarity, lighting, and reef composition shown in this guide:

- **Layout & Composition**: Three-part aquascape silhouette — **Left Peak** (Height + Focus) → **Center Arch** (Depth + Flow) → **Right Island** (Balance) over a sunlit, caustic-lit sand bed.
- **Coral Plan (Examples)**: *Acropora* (SPS, Branching), *Montipora* (SPS, Plate), *Euphyllia* (LPS, Hammer/Torch), *Acanthastrea* (LPS, Acan), *Zoanthids* (Soft, Colonial), *Ricordea* (Soft, Mushroom), *Goniopora* (LPS, Flowering), and *Tridacna* (Clam, Focal).
- **Modeling Guidance (Blender)**:
  - Start with realistic live rock (scanned asset or sculpted, porous, irregular shapes).
  - Build a small library of coral modules (branching, plate, encrusting, polyp) and instance them.
  - Use vertex displacement + normal maps for coral texture and polyp detail.
  - Keep assets modular (rocks, coral clumps, sand) so you can rearrange and iterate.
- **3JS / Web Implementation Tips**:
  - *Water & lighting*: caustics, volumetric light rays, subtle surface ripples (e.g., water material + caustic texture).
  - *Fish animation*: glTF models with skeletal animation; use fish-like motion and random swimming behavior (seek/avoid).
  - *Performance*: use LODs, instancing, compressed textures (KTX2), and limit high-poly corals to focal areas.
  - *Realism extras*: floating particles, micro-bubbles, subtle coral polyp motion (shader-driven), and glass reflections.

## 1. How to use this set

- Judge a capture side by side with the closest reference, not from memory.
  The rubric (`docs/photorealism-rubric.md`) turns the observations below
  into pass/fail criteria and numbers; run
  `node scripts/measure-capture-histograms.mjs <capture.png>` for the
  measurable half.
- Two references were measured with the script on 2026-11-09 to calibrate
  the rubric's numeric targets (see the rubric §2): the Berlin reef tank
  (ref 18) and the clownfish photograph (ref 1). The remaining references
  are listed for visual comparison; running the script over them is the
  follow-up that fills in per-element target ranges.
- When a reference is a gallery or category page, pick one file from it,
  record that file's exact URL and license in the task or review where you
  rely on it, and do not cite the gallery as if it were the image.
- The inventory contains 46 numbered entries, including 35 exact visual
  references and 11 discovery or technical resources. The primary project
  visual in §0 is additional. Exact references include 33 Commons files,
  one manufacturer glass image and one identified fixture image on a manual
  cover. The remaining numbered entries are galleries, categories, species,
  credit, asset-source, license or model pages.

## 2. Fish — the 16-species roster

The roster grew from 15 to 16 species on 2026-11-09 (Desjardins' sailfin tang added to the roster — auto-spawned as a visual-only display fish until Ryan had it removed the same day; retained as an optional add for a new service). Reference 39 shows the sailfin directly; under `AQ-168`, both `ocellaris-clownfish` (refs 1–4) and `desjardins-sailfin-tang` (ref 39) moved to `$0` original 11-bone 2-primitive translucent-pectoral Blender WebGPU models with zero `download_testing_copies/` references on WebGPU. [Roster species records](reef-fish-roster.md).

| # | Subject | URL | License | What it demonstrates |
|---|---|---|---|---|
| 1 | Ocellaris clownfish in magnificent sea anemone, Great Barrier Reef | https://commons.wikimedia.org/wiki/File:Common_clownfish.jpg | Public domain (Jan Derk, 2002) | Clownfish + host anemone: orange/white pattern edges, wet specular on skin, tentacle fringe the fish nestles in; also the anemone reference for AQ-82. Measured 2026-11-09: luminance mean 0.55, saturation mean 0.41, 21% of pixels > 0.6 saturation — a saturated *subject* inside a moderate frame. |
| 2 | Ocellaris clownfish guarding its host anemone | https://commons.wikimedia.org/wiki/File:Amphiprion_ocellaris_(Clown_anemonefish)_Nemo.jpg | CC BY-SA 3.0 (Nick Hobgood) — reference only, not bundlable | Clownfish posture at the anemone, fin shape, countershading (dark back, pale belly). |
| 3 | Ocellaris clownfish, Papua New Guinea | https://commons.wikimedia.org/wiki/File:Amphiprion_ocellaris_(Clown_anemonefish)_by_Nick_Hobgood.jpg | CC BY-SA 3.0 (Nick Hobgood) — reference only | Same subject, different light: how the orange reads under natural reef light vs actinic-heavy tank light. |
| 4 | Ocellaris clownfish and magnificent sea anemone, 2025 | https://commons.wikimedia.org/wiki/File:Amphiprion_ocellaris_and_Radianthus_magnifica.jpg | CC BY-SA 2.5 Canada (The Cosmonaut, 2025) | Large close-up of the clownfish and the tentacle fringe around its head. |
| 5 | Regal blue tang, aquarium | https://commons.wikimedia.org/wiki/File:Regal_Tang-_hyper_active_(15821623394).jpg | CC BY 2.0 (shankar s., 2015) | Blue tang body shape: flat disc, pointed snout, royal-blue field with the black "palette" band and yellow tail; note the band's soft edge, not a hard vector outline. |
| 6 | Regal blue tang | https://commons.wikimedia.org/wiki/File:Paletten-Doktorfisch_(Paracanthurus_hepatus).jpg | CC BY-SA 3.0 (Olbertz, 2007) — reference only | Same species, side-on: scale micro-detail, dorsal/anal fin ray structure, eye with cornea highlight. |
| 7 | Yellow tang, aquarium | https://commons.wikimedia.org/wiki/File:Yellow_tang_01.jpg | CC BY-SA 4.0 (Ad Meskens, 2018) | Yellow tang: uniform yellow is *not* flat — scale texture, translucent fin membranes with visible rays, dark eye. The counter-example to the "flat yellow disc" in the baseline audit. |
| 8 | Yellow tang | https://commons.wikimedia.org/wiki/File:Zebrasoma_flavescens_001.jpg | CC BY 3.0 or GFDL (Amada44, 2011) | Yellow tang in the wild: how the yellow shifts with depth and light; dorsal sail fully extended. |
| 9 | Yellow tangs in captivity (43 files) | https://commons.wikimedia.org/wiki/Category:Zebrasoma_flavescens_in_captivity | Freely licensed per file; verify each | Tank context: yellow tangs against live rock and sand, showing real scale against the aquascape. |
| 10 | Featured fish gallery (curated) | https://commons.wikimedia.org/wiki/Commons:Featured_pictures/Animals/Fish | Freely licensed per file; verify each | Browse entry point for the remaining roster species (gramma, angelfish, wrasse, anthias, chromis): community-selected best fish photographs. |
| 11 | Animals in their habitats (curated) | https://commons.wikimedia.org/wiki/Commons:Featured_pictures/Animals/In_their_habitats | Freely licensed per file; verify each | Fish *in* habitat — clownfish in anemone, schooling fish over reef — the interaction reference for AQ-70.13/AQ-82 behavior work. |
| 12 | Regal blue tang, species page | https://en.wikipedia.org/wiki/Paracanthurus | Lead image freely licensed; verify on file page | Taxonomy + range + the lead photograph as a second blue-tang reference. |
| 13 | Per-species licensed photo credits (Atrium) | https://www.atrium.show/credits | Per photo, as credited on the page | A credits page that names the photographer and license for each fish photo it used, including royal gramma (CC BY 3.0, JoJan), yellow tang (CC BY 3.0, Amada44; public domain, Adrian Pingstone), blue tang (CC BY 3.0, Holger Krisp). Use the "source" link on the page to reach each photo's own page and re-verify. |

### Species coverage map

The starter fish have direct photographs. References 1–4 cover ocellaris
clownfish, 5–6 cover regal blue tang and 7–8 cover yellow tang. References
34–39 cover royal gramma, flame angelfish, Banggai cardinalfish, mandarin
dragonet, blue-green chromis and Desjardins' sailfin tang. For other species,
use the reference links in the [reef fish roster](reef-fish-roster.md).

## 3. Coral — the 8 archetypes in the scene

| # | Subject | URL | License | What it demonstrates |
|---|---|---|---|---|
| 14 | Staghorn coral, *Acropora cervicornis*, Bonaire | https://commons.wikimedia.org/wiki/File:Staghorn-coral-1.jpg | CC BY-SA 3.0 (Adona9, 2007) — reference only | Staghorn branching: thin round branches, pale axial tips, brown-to-tan tissue — the opposite of the baseline's "cotton swab" tips. |
| 15 | Bleached branching *Acropora*, Heron Island | https://commons.wikimedia.org/wiki/File:Bleachedcoral.jpg | CC BY-SA 3.0 (Commons attribution: Acropora at English Wikipedia; description credits J. Roff, 2005) | Negative example: what bleached (white, no tissue color) staghorn looks like — useful to keep the healthy-tissue grade (AQ-88) honest. |
| 16 | *Porites lutea* massive coral | https://commons.wikimedia.org/wiki/File:Porites_lutea.jpg | CC BY-SA 3.0 (Philippe Bourjon) — reference only | Massive/encrusting growth form and polyp-scale surface texture — the brain-coral analogue for corallite detail. |
| 17 | Mixed reef with sand, Great Barrier Reef | https://commons.wikimedia.org/wiki/File:Great_Barrier_Reef_4.JPG | CC BY-SA 3.0 (Cookaa) — reference only | Coral color *range* in one frame: muted tans/browns/olives with localized bright polyps — the antidote to the baseline's uniformly saturated pastels. |
| — | Acropora (tabling/branching) and Euphyllia (torch/hammer) | https://www.atrium.show/credits (ref 13) | Per photo: *Acropora kenti* / *A. tenuis* CC BY 4.0 (MolaAcropora); *Euphyllia glabrescens* CC BY 2.0 (Ryan Boren); *Euphyllia* sp. public domain (David Burdick) | Colony shape, polyp extension, and tentacle-tip color for the two SPS/LPS archetypes the scene mounts on the crest and mid sockets. Follow the "source" links on the credits page. |

The eight source archetypes have direct examples. Compare branching
Acropora (14), table Acropora (42), plating Montipora (28), torch (29),
hammer (43), grooved brain coral (30), bubble-tip anemone (31) and
zoanthid mat (32). The mixed reef in reference 17 supplies a wider tissue
color comparison.

## 4. Live rock, sand, water, glass, lighting

| # | Subject | URL | License | What it demonstrates |
|---|---|---|---|---|
| 18 | Reef aquarium, Aquarium Berlin (front-on) | https://commons.wikimedia.org/wiki/File:Riffbecken.jpg | Public domain (Haplochromis, 2005) | **The composition reference.** Front-on stocked reef tank: rock massing, coral placement, sand foreground, fish scale against the aquascape. Measured 2026-11-09: luminance mean 0.34, p10 0.11 / p90 0.65; saturation mean 0.33, only 7.8% of pixels > 0.6 — the whole-frame saturation target the rubric is built on. |
| 19 | Wild Reef exhibit, Shedd Aquarium | https://commons.wikimedia.org/wiki/File:Wild_Reef_at_Shedd_Aquarium_5,_2009-11-15.jpg | CC BY-SA 3.0 or GFDL (Sage Ross, 2009) | A lit reef display sits at the back of a dim gallery. Use for the contrast between the viewing area and the water. |
| 20 | Front-on mixed reef tank | https://commons.wikimedia.org/wiki/File:Reef_Aquarium.jpg | CC BY 2.0 (Dieter Karner, 2006) | Varied colony heights, fish at several depths, dark blue back glass and a narrow open strip of sand. |
| 21 | Blue Reef Aquarium, Newquay | https://commons.wikimedia.org/wiki/File:Blue_Reef_Aquarium_Newquay_(5884).jpg | CC BY-SA 4.0 (Nilfanion, 2011) | Reflected fixtures break into moving-looking bright patches across the rippled surface of an open public exhibit. See reference 45 for the glass corner. |
| 22 | Shedd Aquarium exhibits (98 files) | https://commons.wikimedia.org/wiki/Category:Exhibits_at_Shedd_Aquarium | Freely licensed per file; verify each | Caribbean Reef tank and Wild Reef series: the best browse set for tank composition, water color, and fish schooling over reef. |
| 23 | Reef tank, Georgia Aquarium | https://commons.wikimedia.org/wiki/Category:Fish_in_Georgia_Aquarium | Freely licensed per file; verify each | Pacific reef tank video + stills: fish movement over reef, water surface seen from below. |
| 24 | Poly Haven — HDRIs, PBR textures, models | https://polyhaven.com | CC0, all assets; no attribution required | The IBL source for AQ-71/AQ-70.4: real HDR environments for image-based lighting, plus CC0 PBR textures for rock/sand surfaces. |
| 25 | ambientCG — PBR materials, HDRIs, models | https://ambientcg.com | CC0 1.0, all assets; no attribution required | Largest CC0 material library: rock, sand, and concrete/stone PBR sets usable as texture references or (per the $0 rule) as bundled sources with provenance recorded. |
| 26 | ambientCG license page | https://docs.ambientcg.com/license/ | CC0 1.0 (license text) | The license statement to save beside any ambientCG download: "copy, modify, distribute and perform the assets, even for commercial purposes, all without asking permission." |
| 27 | Khronos BarramundiFish glTF sample | https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/BarramundiFish/README.md | Verify in the README (Khronos sample assets) | A real-time fish model with textures in glTF: the modeling reference for what a shippable fish asset looks like (rig, maps, scale) — not a visual reference. |

## 5. What is deliberately NOT here

- **Sketchfab / CGTrader / Fab listings** (several appear in
  `docs/gemini-research-links.md`): license is per listing and often
  NC/ND/Editorial or paid. Rejected as references for this set until an
  individual listing is verified CC0/CC-BY 4.0 — the same rule as the
  shortlist in §6 below.
- **YouTube videos** (also in `docs/gemini-research-links.md`): useful for
  motion, not for still-frame color/lighting judgment, and the license of a
  video frame is not the license of a photograph. Motion references stay in
  the behavior tasks (AQ-12, AQ-49).
- **HDRMaps freebies**: royalty-free but the license forbids redistributing
  or bundling the image in a 3D scene — rejected for bundling; usable only
  as a lighting look-dev reference with the restriction noted.
- **FreePBR**: free for personal use only; commercial rights cost $16 —
  rejected (paid).

## 6. Asset-source shortlist (AQ-70.1 AC#4)

The ledger records individual assets evaluated for use or rejected during
review. Eligible external assets require CC0 1.0 or CC BY 4.0. Use the exact
item and creator's license record when choosing a source. The catalog pages
for [Poly Haven](https://polyhaven.com/license/),
[ambientCG](https://docs.ambientcg.com/license/) and
[Smithsonian Open Access](https://www.si.edu/openaccess) help find candidates.
Individual Smithsonian objects and NOAA photos require their own rights
records.

Reject noncommercial, no-derivatives, editorial-only and paid sources under
the project bundle rules. A generic public-domain label, an older CC BY
version or a share-alike license also falls outside this project's whitelist.
See the [Creative Commons license descriptions](https://creativecommons.org/share-your-work/use-remix/cc-licenses/).

### Per-Item Verified Candidate & Rejection Ledger (AQ-70.1 AC#4)

Accepted candidates have an exact item, a verified license and attribution text. Disposition here records source eligibility. Runtime selections and visual acceptance have separate checks.

| Item ID / Subject | Exact Item URL | Verified License | Exact Attribution Text | Verdict & Disposition |
|---|---|---|---|---|
| **ambientCG `Ground052`** (2 m × 2 m white beach-sand photogrammetry PBR maps) | https://ambientcg.com/view?id=Ground052 | `CC0 1.0` | `"Ground052 from ambientCG.com, licensed under CC0 1.0 Universal."` (no attribution legally required) | **Accepted (`CC0 1.0`)** — eligible for aragonite sand albedo/normal/roughness maps (`AQ-70.12`). |
| **ambientCG `Rock035`** (procedural gray cliff-rock PBR maps) | https://ambientcg.com/view?id=Rock035 | `CC0 1.0` | `"Rock035 from ambientCG.com, licensed under CC0 1.0 Universal."` (no attribution legally required) | **Accepted (`CC0 1.0`)** — eligible as a rock-detail study (`AQ-59` / `AQ-94`). |
| **Poly Haven `kloppenheim_06_puresky`** (sky-only IBL HDRI) | https://polyhaven.com/a/kloppenheim_06_puresky | `CC0 1.0` | `"kloppenheim_06_puresky by Greg Zaal, sky edits by Jarod Guest, on Poly Haven, CC0 1.0."` (no attribution legally required) | **Accepted (`CC0 1.0`)** — eligible for PMREM environment lighting (`AQ-71` / `AQ-70.4`). |
| **Sketchfab Clownfish Rig Donor (`zixisun02`)** | https://sketchfab.com/3d-models/clownfish-47ba2679d91a4f14b3fc0bf8e3805af5 | [CC BY 4.0](https://api.sketchfab.com/v3/models/47ba2679d91a4f14b3fc0bf8e3805af5) | `"Clownfish" by zixisun02 on Sketchfab, licensed under CC BY 4.0 (modified rig/animation donor).` | **Accepted (`CC BY 4.0`)** — recorded in `src/rendering/proof/ASSET_NOTICES.md` and `docs/asset-evidence/aq12/splat-candidate-provenance.json`. |
| **Sketchfab “Oxidane - Yellow Tang”** | https://sketchfab.com/3d-models/oxidane-yellow-tang-5750f70ac6734728b0eb3ed81de9bb2d | [CC BY 4.0](https://api.sketchfab.com/v3/models/5750f70ac6734728b0eb3ed81de9bb2d) | “Oxidane - Yellow Tang” by JayNmeGaming on Sketchfab, CC BY 4.0. Modified by Aquarium Homepage. | **Eligible.** Source of the current yellow tang. [Derivative notice](../src/rendering/proof/ASSET_NOTICES.md#oxidane---yellow-tang). |
| **PixForge “Staghorn Coral”** | https://sketchfab.com/3d-models/staghorn-coral-ede640745c16457a9345ef1fa9e8d4d4 | [CC BY 4.0](https://api.sketchfab.com/v3/models/ede640745c16457a9345ef1fa9e8d4d4) | “Staghorn Coral” by PixForge on Sketchfab, CC BY 4.0. Modified by Aquarium Homepage when using the prepared derivative. | **Eligible.** Scan donor for branch and corallite detail. |
| **VIVID REALITY “Underwater Coral Reef Photogrametry 3D Scan”** | https://sketchfab.com/3d-models/underwater-coral-reef-photogrametry-3d-scan-ef94bf857d2a4af5b3691d19d57baaaa | [CC BY 4.0](https://api.sketchfab.com/v3/models/ef94bf857d2a4af5b3691d19d57baaaa) | “Underwater Coral Reef Photogrametry 3D Scan” by VIVID REALITY on Sketchfab, CC BY 4.0. Modified by Aquarium Homepage. | **Eligible.** Controlled live-rock and coral scan study. [Derivative notice](../src/rendering/proof/ASSET_NOTICES.md#underwater-coral-reef-photogrametry-3d-scan). |
| **Susan Prior bubble-tip anemone (*Entacmaea quadricolor*)** | https://commons.wikimedia.org/wiki/File:Entacmaea_quadricolor_276794107.jpg | CC BY 4.0 | “Entacmaea quadricolor” by Susan Prior via iNaturalist and Wikimedia Commons, CC BY 4.0. | **Eligible.** Photo reference or texture donor. |
| **ernielo18 “Zebrasoma desjardinii”** | https://sketchfab.com/3d-models/zebrasoma-desjardinii-61ead32801064cf583711dbfcf88af88 | [CC BY-NC 4.0](https://api.sketchfab.com/v3/models/61ead32801064cf583711dbfcf88af88) | “Zebrasoma desjardinii” by ernielo18 on Sketchfab, CC BY-NC 4.0. Testing copy modified by Aquarium Homepage. | **Outside the standard whitelist.** The user directed that the current optional runtime mapping be retained. |
| **ernielo18 “Clownfish”** | https://sketchfab.com/3d-models/clownfish-fd393e0b695842629bc8e861d6499c09 | [CC BY-NC 4.0](https://api.sketchfab.com/v3/models/fd393e0b695842629bc8e861d6499c09) | “Clownfish” by ernielo18 on Sketchfab, CC BY-NC 4.0. Testing copy modified by Aquarium Homepage. | **Ineligible under the project whitelist.** The current runtime still maps to this testing copy. The zixisun02 donor above is a different asset. |
| **Mixall “Corals and fish - underwater reef”** | https://www.fab.com/listings/3446585b-3dc1-4ea0-9497-01c14b3ca42d?lang=en | Paid marketplace listing | “Corals and fish - underwater reef” by Mixall on Fab. | **Rejected.** Paid acquisition is outside the project budget. |

The reported Mandarin donor has no exact identity and is excluded from the
shortlist. The earlier Yellow Tang listing ID `660f4b86a71a43f9a1c1765f07c7e8d8`
returned 404 from the publisher API. Its previously reported license remains
unverified. The current yellow tang points to the separate JayNmeGaming source.

The unmodified local ernielo18 source files embed the same author, item URLs
and license as Sketchfab's item records. The runtime copies' attribution
fields identify the local source filenames and SHA-256 prefixes
`2366ba739ef5` (sailfin) and `54c99b0dc39a` (clownfish), matching the
downloaded files. The copies also carry an internal `original` label. Use the
upstream license when tracking these derivatives.

## 7. Additional exact visual references

Entries 28–46 add to the 16 exact image pages in §§2–4. The use column
identifies what to compare. These references are linked for review.

| # | Subject and exact file page | File-page author and date | Exact license shown | Use here |
|---|---|---|---|---|
| 28 | Leaf-plate *Montipora capricornis* at OdySea aquarium — https://commons.wikimedia.org/wiki/File:Leaf_plate_montipora.gk.jpg | Grendelkhan; own work; taken 2006-08-19 | CC BY-SA 3.0, 2.5, 2.0, or 1.0; also GFDL 1.2 or later | Use to compare thin plate rims and overlapping growth; reference only under the bundle rules. |
| 29 | Torch coral (*Euphyllia glabrescens*) at Scarborough SEA LIFE Sanctuary — https://commons.wikimedia.org/wiki/File:Vi_-_Euphyllia_glabrescens_-_2.jpg | Emőke Dénes; 2018-08-26; page says kindly granted by author | CC BY-SA 4.0; page also lists CC BY-SA 2.5 | Use to compare extended tentacles and their terminal tips; reference only under the bundle rules. |
| 30 | Yellow/grooved brain coral (*Diploria labyrinthiformis*) near Bonaire — https://commons.wikimedia.org/wiki/File:Brain_coral.jpg | Jan Derk (Janderk); photographed 2005; the page notes the original English Wikipedia upload on 2005-04-09 | Public domain, released by the author | Use to compare the winding ridges and grooves between brain coral polyps; reference only under the bundle rules. |
| 31 | Bubble-tip anemone (*Entacmaea quadricolor*) — https://commons.wikimedia.org/wiki/File:Entacmaea_quadricolor_276794107.jpg | Susan Prior; source iNaturalist photo 276794107; photo dated 2023-05-01; license review and Commons upload 2023-12-01 | CC BY 4.0, confirmed from the original iNaturalist posting | Use to compare bulb-tipped tentacle shape. Eligible with attribution to Susan Prior; record the source, license, and any modifications. |
| 32 | Aquarium zoanthids — https://commons.wikimedia.org/wiki/File:Zoanthid.jpg | Neil Skene; own work; the file-page date is `12/10/08` (not expanded because its date format is ambiguous); Commons upload history is 2008-10-11 | Public domain, released by the author | Use to compare individual oral discs, skirts, and density in a mat; reference only under the bundle rules. |
| 33 | Four pieces of live rock on coarse sand in an Aquarium of the Pacific touch-pool exhibit — https://commons.wikimedia.org/wiki/File:Live_rock_Aquarium_of_the_Pacific.jpg | Coughdrop12; own work; 2020-10-16 | CC BY-SA 4.0 | Use to compare encrusted rock and its contact with coarse sand; reference only under the bundle rules. |
| 34 | Royal gramma (*Gramma loreto*) at the Limoges aquarium — https://commons.wikimedia.org/wiki/File:Gramma_loreto2.jpg | GuideTube, 2017-06-05 | CC BY-SA 4.0 | Compare the transition between the violet forebody and yellow tail and the dark spot on the dorsal fin. |
| 35 | Flame angelfish (*Centropyge loricula*) in aquarium — https://commons.wikimedia.org/wiki/File:Centropyge_loricula_1.jpg | Luc Viatour; 2008 | CC BY-SA 3.0 / GFDL | Reference only; demonstrates vermilion-orange flank saturation, vertical black bars, and electric cobalt-blue dorsal/anal fin margins. |
| 36 | Banggai cardinalfish (*Pterapogon kauderni*) in aquarium — https://commons.wikimedia.org/wiki/File:Pterapogon_kauderni_1.jpg | Citron; 2010 | CC BY-SA 3.0 | Reference only; demonstrates metallic silver flank sheen, three bold black vertical bars, rows of white pearl spots, and elongated first dorsal/anal fin filaments. |
| 37 | Mandarin dragonet (*Synchiropus splendidus*) in aquarium — https://commons.wikimedia.org/wiki/File:Synchiropus_splendidus_2_Luc_Viatour.jpg | Luc Viatour; 2009 | CC BY-SA 3.0 | Reference only; demonstrates scaleless mucus-coated skin specular highlight, orange/turquoise vermiculated maze bands, and elevated red-iris eye turret. |
| 38 | Blue-green chromis (*Chromis viridis*) schooling over branching *Acropora* — https://commons.wikimedia.org/wiki/File:Chromis_viridis_1.jpg | Richard Ling; 2004 | CC BY-SA 3.0 | Reference only; demonstrates view-dependent cyan-green guanine scale iridescence, deeply forked translucent caudal fin, and upper-reef schooling proximity (`AQ-107`). |
| 39 | Desjardins' sailfin tang (*Zebrasoma desjardinii*) — https://commons.wikimedia.org/wiki/File:Zebrasoma_desjardinii_1.jpg | Luc Viatour; 2009 | CC BY-SA 3.0 | Reference only; demonstrates vertical warm-amber bars, golden head speckles, white caudal scalpel spine, and tall banded sailfin dorsal/anal profiles (`AQ-91` / `AQ-70.9`). |
| 40 | Natural caustics in shallow coastal water — https://commons.wikimedia.org/wiki/File:Caustics_Shallow_Water_Pic1.png | Peacelovedeathmetal2; own work; 2021-05-01 | CC BY-SA 4.0 | Reference only. Use to compare the structure of focused sunlight in shallow water (W-2, AQ-70.6). |
| 41 | Reef exhibit at the London Aquarium — https://commons.wikimedia.org/wiki/File:Reef_aquarium.jpg | Daniel78; photographed 2003-06-29 | CC BY-SA 2.5 | Reference only. Use for aquarium exhibit composition. Fixture type and color temperature are unspecified. |
| 42 | Table *Acropora hyacinthus* in Réunion — https://commons.wikimedia.org/wiki/File:Acropora_hyacinthus.jpg | Philippe Bourjon, 2009-09-15 | CC BY-SA 4.0 | Compare the broad table canopy, crowded short branchlets and taper at the edge. |
| 43 | Hammer coral (*Fimbriaphyllia ancora*) in Anilao — https://commons.wikimedia.org/wiki/File:Coral_(Euphyllia_ancora),_Anilao,_Filipinas,_2023-08-22,_DD_292.jpg | Diego Delso, 2023-08-22 | CC BY-SA 4.0 | Compare flattened anchor-shaped tentacle tips and the density of the extended crown. |
| 44 | French Bay aragonite sand micrograph — https://commons.wikimedia.org/wiki/File:Marine_biogenous_aragonite_sand_(modern;_sandy_beach_at_French_Bay,_San_Salvador_Island,_Bahamas)_(48739969587).jpg | Micrograph by Sara Beth Kopczynski, published by James St. John in 2019 | CC BY 2.0 | Use the 2 mm scale bar to compare irregular grains and shell fragments. |
| 45 | Red Sea reef aquarium glass corner — https://static.redseafish.com/wp-content/uploads/2025/07/28125720/REEFER-S-glass-banner-EN.png | Red Sea product media | Manufacturer copyright, no reuse license identified | Compare the joined side and front panes, the bright narrow edge at grazing angles and the clear view through the pane centers. |
| 46 | ReefLED G2 fixture, cover image — https://g1.redseafish.com/wp-content/uploads/2025/02/ReefLED-G2-Manual_ENG_V25B-portrait.pdf#page=1 | Red Sea, manual V25B | Manufacturer copyright, no reuse license identified | Use the underside for the compact emitter and lens arrangement. The manufacturer separately documents 15,000 K and 20,000 K settings and a blue/white blend. The cover's active setting is unspecified. [Fixture settings and measurements](https://redseafish.com/smart-hardware/reefled/). |
