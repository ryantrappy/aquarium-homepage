# Rio Negro Blackwater Freshwater Roster and Habitat Plan

<!-- AGENT_DOC_METADATA
Category: Architecture / Habitat Plan
Status: Active
Authority: Active Planning Specification
Backlog: AQ-210, AQ-211
Owner: @gemini
Updated: 2026-12-27
Upstream: docs/requirements.md, docs/reef-fish-roster.md, docs/fish-scale-reference.md, docs/asset-contract.md, docs/behavior-runtime-contract.md, docs/habitat-navigation-core-contract.md
Downstream: Backlog AQ-211 (future switchable Rio Negro WebGPU habitat preset)
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Architecture / Habitat & Biological Roster Plan
> - **Status**: Active (Planning Specification — not yet implemented in runtime)
> - **Authority**: Active Planning Input for `AQ-211`
> - **Backlog Reference**: `AQ-210` (feeds downstream `AQ-211`)
> - **Summary**: Ecological setting, cited 13-species native fish roster, physical tank layout, WebGPU blackwater optical/lighting look-dev specification, and `$0` original asset roadmap for a future Rio Negro blackwater *igapó* freshwater habitat preset.

---

## 1. Scope, Objective & Non-Goals

### 1.1 Objective
This document fulfills Backlog task **`AQ-210`** by defining a scientifically authentic, visually cohesive, and renderer-ready plan for a future freshwater habitat mode (`AQ-211`) scoped to **one narrow ecological setting**: the **middle-to-upper Rio Negro blackwater flooded-forest (*igapó*) and tributary-margin (*igarapé*) habitat** of the Amazon Basin (Brazil, Colombia, and Venezuela).

It establishes:
1. Authoritative limnological and biogeographic baselines for the chosen Rio Negro blackwater setting.
2. A cited **13-species native fish roster** spanning surface, midwater, root-margin, benthic sand/leaf-litter, and driftwood-clinging niches, with verified taxonomy, standard lengths, compatibility, clickable-service suitability, and photographic reference search terms.
3. A front-on aquarium composition and **WebGPU blackwater optical, lighting, and surface specification** mapped directly to the project's existing WebGPU shader architecture (`underwater-optics.ts`, `webgpu-depth-optics.ts`, `webgpu-lighting.ts`, `webgpu-water.ts`, `webgpu-photoperiod.ts`).
4. A `$0`-budget original asset modeling and phased delivery roadmap for downstream implementation in `AQ-211`.

### 1.2 Explicit Non-Goals (AC #3)
`AQ-210` is strictly a **planning and research deliverable**:
- **No app code or UI implementation**: Freshwater mode, Settings preset switching, freshwater catalog files (`src/lib/`), and scene preset loaders are explicitly out of scope and belong to `AQ-211`.
- **No 3D asset or shader edits**: No `.blend`, `.glb`, texture, or WebGPU/WebGL renderer files are created or modified in `AQ-210`.
- **No Reef Tank regressions**: The active coral reef catalog, `docs/fish-scale-reference.md` test fixtures, and Reef WebGPU/WebGL pipelines remain completely untouched.
- **No service health monitoring**: Service links remain static configurable homelab/web links; freshwater fish act as clickable navigation links identical in UX contract to reef fish.

---

## 2. Narrow Ecological Setting: Rio Negro Blackwater *Igapó* & Tributary Margin

### 2.1 Geographic & Ecological Focus
- **Focal Region**: Middle and upper **Rio Negro basin** in Amazonas, Brazil (Barcelos, Mariuá Archipelago, Anavilhanas, Rio Unini, Rio Demini, Rio Aracá, Rio Uaupés / São Gabriel da Cachoeira) extending toward the upper Rio Negro / Casiquiare drainage of southern Venezuela and eastern Colombia.
- **Microhabitat**: Shallow, slow-flowing **seasonally flooded *igapó* forest margins and shaded tributary *igarapés*** (0.3–1.8 m depth) where fallen hardwood trunks, tangled emergent tree roots (*galhada*), and sclerophyllous leaf litter rest over bleached, leached white quartz sand (*podzol* / *campinarana* soils).
- **Ichthyological Context**: The Rio Negro hosts **1,165 documented fish species** across 56 families—dominated by Characiformes (39.0%), Siluriformes (35.7%), Gymnotiformes (9.0%), and Cichliformes (8.8%)—with 54.3% under 10 cm standard length (Beltrão, Zuanon & Ferreira, 2019, `10.3897/zookeys.881.32055`). Despite extremely ion-poor water, the seasonal *igapó* flood pulse links aquatic food webs directly to rainforest litter, terrestrial arthropods, fruit fall, and woody biofilm (Goulding, Carvalho & Ferreira, 1988; Chao et al., 2001).

### 2.2 Verified Water Chemistry & Optical Limnology

| Parameter | Natural Rio Negro *Igapó* Range | Display Biotope Visual Target | Authoritative Source Basis |
|---|---|---|---|
| **pH** | **3.8 – 5.5** (typically 4.0–5.0 in mainstem/igarapés; acidity driven by dissociated organic humic/fulvic acids, not mineral acids) | Visual biotope representing pH ~4.5–5.5 soft blackwater | Sioli (1984); Goulding et al. (1988); Bleher (2006) |
| **Temperature** | **26 – 29 °C** (78.8 – 84.2 °F; up to 30 °C in shallow dry-season pools) | 27–28 °C tropical thermal envelope (shared by all 13 roster species) | Goulding et al. (1988); FishBase species envelopes |
| **Conductivity & Hardness** | **8 – 20 µS/cm**; GH/KH < 1 dH (extremely ion-poor, oligotrophic water) | Crystal-clear dissolved-humic water with minimal mineral scatter | Sioli (1984); Beltrão et al. (2019) |
| **Dissolved Organic Carbon (DOC)** | **5 – 20 mg/L** (dominated by high-molecular-weight aromatic terrigenous humic and fulvic substances) | Clear-tea / cognac-amber clarity (low suspended silt, strong dissolved amber absorption) | Marinho et al. (2024), `10.3390/rs16040613` |
| **CDOM Optical Absorption ($a_{\text{CDOM}}$)** | **$a_{\text{CDOM}}(440) \approx 2\text{–}20+\text{ m}^{-1}$**; exponential decay with wavelength ($a_{\text{CDOM}}(\lambda) = a_{\text{CDOM}}(\lambda_0)e^{-S(\lambda-\lambda_0)}$), lower spectral slope $S$ indicating high-MW aromatic humic acids | Aquarium-calibrated clear tea ($a_{\text{CDOM}}(440) \approx 1.8\text{–}2.5\text{ m}^{-1}$ equivalent) preserving crisp foreground fish and warm cognac depth | Marinho et al. (2024), `10.3390/rs16040613` |
| **Water Flow & Clarity** | Slow laminar riverine drift (~0.03–0.10 m/s in flooded margins); very low suspended sediment (distinct from turbid whitewater Solimões) | Gentle directional surface drift, crisp deep focus, fine organic detritus motes—never muddy or opaque | Sioli (1984); Goulding et al. (1988) |
| **Submerged Flora** | Virtually absent in true acidic, light-attenuated blackwater *igapó* (only emergent tree trunks, submerged roots, wood biofilm, and fallen botanicals) | Authentic **plant-free** flooded-forest scape (submerged roots, driftwood, leaf litter, quartz sand) | Goulding et al. (1988); Bleher (2006) |

---

## 3. Cited Native Rio Negro Species Roster (13 Species)

### 3.1 Roster Design Principles
- **Strict Biogeographic Authenticity**: Every species is verified native to the Rio Negro basin via FishBase, IUCN Red List, and peer-reviewed Rio Negro checklists/revisions (Beltrão et al., 2019; Bittencourt et al., 2020; Dias et al., 2024; Ready et al., 2006).
- **Full Vertical Stratification**: Covers all four display-tank water layers—surface canopy (2), upper-mid & midwater root arches (5), lower-mid & benthic sand/leaf litter (4), and vertical/horizontal driftwood biofilm grazers (2).
- **Peaceful Community Compatibility**: All 13 species tolerate warm (26–29 °C), acidic (pH 4.5–5.8), gentle-current blackwater and coexist without active piscivory at planned display sizes.
- **Taxonomic Currency**: Adopts current valid nomenclature—including ***Petitella bleheri*** (reassigned from *Hemigrammus* by Bittencourt et al., 2020), ***Hoplisoma adolfoi*** (reassigned from *Corydoras* by Dias et al., 2024), and family **Acestrorhamphidae** for *Paracheirodon*/*Petitella* per updated FishBase classification—while noting legacy hobby synonyms for discoverability.

### 3.2 Master Species Roster Table

> [!IMPORTANT]
> **Length & Render Scale Convention**: Biological column reports verified **FishBase maximum adult Standard Length (SL)** (or Total Length **TL** where FishBase reports TL) in `cm / in`. Proposed render lengths for `AQ-211` follow the project's single-scale convention ([`fish-scale-reference.md`](fish-scale-reference.md), `TANK_UNITS_PER_INCH = 0.12` in `fish-scale.ts`), noting slight readability floors (`>= 2.0 in` visual target or tighter freshwater camera framing) for small schooling tetras so silhouettes remain legible at `1440×900` and `402×874` and clickable targets maintain `>= 44×44` CSS px accessibility.

| Stable ID (Proposed) | Common & Scientific Name (Authority) | Family & IUCN | Verified Rio Negro Distribution | Adult Max Size (FishBase) | Depth Stratum (`0=surf, 1=sand`) | Swimming, Schooling & Habitat Behavior | Compatibility & Service-Link Suitability | Primary Citations |
|---|---|---|---|---|---|---|---|---|
| `marbled-hatchetfish` | **Marbled hatchetfish**<br>*Carnegiella strigata* (Günther, 1864) | Gasteropelecidae<br>**LC** | Amazon Basin including middle/upper Rio Negro *igapó* margins & slow forest *igarapés* | **3.5 cm SL** (1.38 in SL; ~4.2 cm / 1.65 in TL) | **Surface**<br>`0.04 – 0.16` | Forms loose surface shoals (4–6) hugging the water-air underside beneath overhanging roots; deep keel-breasted silhouette, horizontal wing-like pectoral fins; quick darting bursts on startle | Completely peaceful surface specialist. **Tier C** (ambient surface shoal; optional group/lead clickable link) | [FishBase](https://www.fishbase.se/summary/Carnegiella-strigata.html); Beltrão et al. (2019); IUCN LC |
| `hockeystick-pencilfish` | **Brown / Hockeystick pencilfish**<br>*Nannostomus eques* Steindachner, 1876 | Lebiasinidae<br>**LC** | Middle & upper Rio Negro blackwater backwaters, flooded forests, and slow tributaries (+ Amazon/Orinoco) | **5.0 cm TL** (1.97 in TL; ~3.5–4.2 cm SL) | **Surface / Upper Root**<br>`0.08 – 0.28` | Unmistakable **~45° head-up oblique hover** in small loose groups (4–6) along submerged roots and branches; quick fin-hover micro-adjustments; nocturnal color-band shift | Peaceful, timid upper-root browser. **Tier B** (distinct oblique silhouette; secondary clickable service or ambient trio) | [FishBase](https://www.fishbase.se/summary/Nannostomus-eques.html); Beltrão et al. (2019); IUCN LC |
| `cardinal-tetra` | **Cardinal tetra**<br>*Paracheirodon axelrodi* (Schultz, 1956) | Acestrorhamphidae<br>**LC** | Middle & upper Rio Negro (Barcelos, Demini, Itu, Jufari, Aracá, Uaupés) & upper Orinoco *igapós* and *igarapés* | **3.0 cm SL** (1.18 in SL; ~3.8–4.5 cm TL) | **Midwater Shaded Margin**<br>`0.28 – 0.64` | Iconic cohesive shoals (8–14) gliding smoothly along shaded root margins into dappled shafts; iridescent electric-cyan dorsal band + full-length scarlet ventral stripe glow intensely in tea-amber light | Peaceful flagship Rio Negro species; keep with calm cichlids (adult cardinals safe with *S. discus* and *B. wavrini*, monitor juvenile exposure to large *P. scalare*). **Tier C** (signature ambient shoal; optional lead-fish link) | [FishBase](https://www.fishbase.se/summary/Paracheirodon-axelrodi.html); Chao et al. (2001); Beltrão et al. (2019); IUCN LC |
| `rummy-nose-tetra` | **Firehead / Rummy-nose tetra**<br>*Petitella bleheri* (Géry & Mahnert, 1986)<br>*(syn. Hemigrammus bleheri)* | Acestrorhamphidae<br>**LC** | Middle & upper Rio Negro (Brazil/Colombia) & Rio Meta (Orinoco) blackwater forest streams | **3.6 cm SL** (1.42 in SL; ~4.5 cm TL) | **Midwater Open Lane**<br>`0.34 – 0.68` | Tightest synchronous lateral schooling behavior in the roster (6–10 fish sweeping across the central clearing in unison); crimson-scarlet head/snout, silver translucent body, crisp black-and-white zebra caudal fin | Peaceful active schooler contrasting with cardinal tetras' looser hover. **Tier C** (ambient cruising school; optional lead-fish link) | [FishBase](https://www.fishbase.se/summary/Petitella-bleheri.html); Bittencourt et al. (2020), `10.1590/1982-0224-2019-0109`; IUCN LC |
| `rio-negro-angelfish` | **Rio Negro wild angelfish**<br>*Pterophyllum scalare* (Schultze, 1823)<br>*(Rio Negro / Santa Isabel igapó phenotype — see §3.3 note on P. altum)* | Cichlidae<br>**LC** | Widespread Amazon Basin including middle & lower Rio Negro *igapó* (Santa Isabel, Barcelos, Mariuá) sympatric with *S. discus* | **15.0 cm SL** (5.91 in SL; vertical fin height 20–25 cm) | **Upper-Mid to Midwater Roots**<br>`0.18 – 0.58` | Tall diamond-compressed silhouette with trailing dorsal/anal/pelvic filaments and four dark vertical bars + warm russet-copper shoulder blush; poised pectoral-rowing patrol weaving between vertical submerged trunks | Generally peaceful in spacious root habitat; occasional mild conspecific display; adults require full-grown cardinal tetras (`>= 3 cm SL`). **Tier A — Primary Clickable Service Hero** | [FishBase](https://www.fishbase.se/summary/Pterophyllum-scalare.html); Kullander (1986); Bleher (2006); Beltrão et al. (2019) |
| `flag-cichlid` | **Festivum / Flag cichlid**<br>*Mesonauta insignis* (Heckel, 1840) | Cichlidae<br>**LC** | Upper & middle Rio Negro drainage (Brazil/Venezuela) & Orinoco flooded forests, swamps, and root tangles | **12.4 cm SL** (4.88 in SL; up to 20 cm TL) | **Upper-Mid Canopy**<br>`0.16 – 0.48` | Distinctive diagonal black band from mouth through eye to posterior dorsal tip over olive-gold flanks; hovers slightly head-up under overhanging branches and glides calmly across upper root arches | Calm, social upper-mid cichlid; naturally cohabits with *Pterophyllum* and *Symphysodon* in *igapó* wood tangles. **Tier A — Primary Clickable Service Hero** | [FishBase](https://www.fishbase.se/summary/Mesonauta-insignis.html); Beltrão et al. (2019); IUCN LC |
| `heckel-discus` | **Heckel / Red discus**<br>*Symphysodon discus* Heckel, 1840 | Cichlidae<br>**LC** | Endemic to lower & middle Rio Negro blackwater tributaries (Barcelos, Unini, Jaú, Mariuá, Anavilhanas) plus Nhamundá, Trombetas, Abacaxis | **12.3 cm SL** (4.84 in SL; up to 20 cm TL) | **Mid-to-Lower Root Sanctuary**<br>`0.35 – 0.74` | Iconic circular compressed disc; warm ochre-amber flanks overlaid with luminous turquoise-blue horizontal striations and diagnostic **prominent dark 5th vertical "Heckel bar"** (plus 1st eye bar & 9th peduncle bar); stately slow hover and gentle turns among vertical roots | Gentle, social shoaling centerpiece; thrives in quiet, warm (27–29 °C) shaded blackwater; safe with adult tetras. **Tier A — Flagship Clickable Service Hero** | [FishBase](https://www.fishbase.se/summary/Symphysodon-discus.html); Ready, Ferreira & Kullander (2006), `10.1111/j.1095-8649.2006.01232.x`; Bleher (2006); IUCN LC |
| `cupid-eartheater` | **Orinoco / Rio Negro eartheater**<br>*Biotodoma wavrini* (Gosse, 1963) | Cichlidae<br>**LC** | Middle & upper Rio Negro drainage (Brazil/Venezuela) & Orinoco over pale quartz sand flats and shaded tributary margins | **10.0 cm SL** (3.94 in SL; ~12.5 cm TL) | **Lower-Mid & Sand Apron**<br>`0.64 – 0.92` | Warm pearlescent beige-gold flanks, turquoise facial spangles, crisp black mid-flank blotch, ruby iris; deliberate low hover interrupted by bent-head **sand-sifting** (scooping fine quartz sand and expelling grains through gills) | Peaceful dwarf-to-medium geophagine (small mouth makes it safe with adult tetras unlike large *Cichla* or *Geophagus*). **Tier A — Primary Clickable Service Hero** | [FishBase](https://www.fishbase.se/summary/Biotodoma-wavrini.html); Beltrão et al. (2019); IUCN LC |
| `checkerboard-cichlid` | **Checkerboard / Chessboard cichlid**<br>*Dicrossus filamentosus* (Ladiges, 1958) | Cichlidae<br>**LC** | Middle & upper Rio Negro drainage & Orinoco shallow blackwater streams over quartz sand and leaf litter | **3.8 cm SL** (1.50 in SL; male TL 6–8 cm with lyre caudal filaments) | **Lower Margin / Leaf Litter**<br>`0.72 – 0.95` | Slender profile with alternating double rows of dark checkerboard squares; adult males show iridescent turquoise-green cheek stippling and red-and-blue lyrate caudal extensions; stop-start darting and leaf-edge hovering | Peaceful, shy dwarf cichlid thriving in extreme soft blackwater; pairs/harems claim small leaf-litter micro-zones without harming tetras. **Tier B — Secondary Clickable Service** | [FishBase](https://www.fishbase.se/summary/Dicrossus-filamentosus.html); Beltrão et al. (2019); IUCN LC |
| `rio-negro-dwarf-cichlid` | **Barcelos / Few-scaled dwarf cichlid**<br>*Apistogramma paucisquamis* Kullander & Staeck, 1988<br>*(Upper-basin note: A. elizabethae, 4.0 cm SL, Rio Uaupés)* | Cichlidae<br>**DD** | Endemic to middle & lower Rio Negro (type locality Anavilhanas Archipelago; Barcelos/Demini/Aracá *igapó* leaf litter, 0–1 m depth) | **3.4 cm SL** (1.34 in SL; male TL ~4.5–5.5 cm with fin filaments) | **Benthic Leaf Litter & Root Caves**<br>`0.78 – 0.98` | Adult male baseline: metallic steel-blue flanks, vivid saffron-orange belly/throat, serrated dorsal crest, and banded lyrate caudal fin; weaves through curled leaf litter, ducks into root caves, and performs brief lateral fin-flaring displays | Peaceful toward upper-water species; mildly territorial only within a ~25 cm leaf-litter cave zone (separate visually from *D. filamentosus* across opposite flanks). **Tier B — Secondary Clickable Service** | [FishBase](https://www.fishbase.se/summary/Apistogramma-paucisquamis.html); [FishBase (*A. elizabethae*)](https://www.fishbase.se/summary/Apistogramma-elizabethae.html); Beltrão et al. (2019) |
| `adolfos-cory` | **Adolfo's catfish**<br>*Hoplisoma adolfoi* (Burgess, 1982)<br>*(syn. Corydoras adolfoi; sympatric middle-Rio Negro sister: H. burgessi, 4.8 cm SL, Rio Unini)* | Callichthyidae<br>**LC** | Endemic to upper Rio Negro basin, Brazil (São Gabriel da Cachoeira; sister *H. burgessi* in middle Rio Negro / Rio Unini) | **5.7 cm SL** (2.24 in SL; ~6.5 cm TL) | **Benthic Sand Floor**<br>`0.84 – 0.98` | High-contrast cream-white armored body, vivid tangerine-orange nape crown, black vertical eye mask, and dorsal-to-caudal black saddle; lively bottom-hugging group foraging (4–6), barbel-snuffling quartz sand, occasional rapid vertical surface air-gulp dash | Universally peaceful benthic social catfishes; luminous cream/orange coloration reads clearly over pale sand and dark leaves. **Tier B — Secondary Clickable Service** | [FishBase](https://www.fishbase.se/summary/Hoplisoma-adolfoi.html); [FishBase (*H. burgessi*)](https://www.fishbase.se/summary/Hoplisoma-burgessi.html); Dias et al. (2024), `10.1093/zoolinnean/zlae053`; IUCN LC |
| `starlight-bristlenose` | **Starlight bristlenose / Bushymouth catfish**<br>*Ancistrus dolichopterus* Kner, 1854<br>*(hobby code L183)* | Loricariidae<br>**LC** | Rio Negro basin & upper/middle Brazilian Amazon (described from Rio Negro); clings to submerged wood and shaded root crevices | **14.5 cm SL** (5.71 in SL; ~17–18 cm TL; display target ~11–13 cm) | **Wood-Clinging / Lower Root Arches**<br>`0.55 – 0.98` | Velvety jet-black armored body speckled with crisp white pinpoint stars and luminous white dorsal/caudal margins (male snout carries branched tentacle bristles); clings to driftwood undersides and rasps wood biofilm with short crawling hops | Peaceful nocturnal/crepuscular grazer; iconic high-contrast silhouette on dark submerged wood. **Tier A — Primary Clickable Service Hero** | [FishBase](https://www.fishbase.se/summary/Ancistrus-dolichopterus.html); Beltrão et al. (2019); IUCN LC |
| `natterers-twig-catfish` | **Natterer's twig catfish**<br>*Farlowella nattereri* (Steindachner, 1910)<br>*(Micro-grazer alternative note: Otocinclus vittatus, 3.3 cm TL / Acestridium dichromum)* | Loricariidae<br>**LC** | Amazon Basin including Rio Negro blackwater forest streams and submerged branch tangles | **26.5 cm SL** (10.43 in SL; typical adult display 15–18 cm / 5.9–7.1 in) | **Diagonal Submerged Branches**<br>`0.25 – 0.85` | Needle-slim, armored brown-olive twig mimic with elongated paddle rostrum and delicate filamentous caudal lobes; perches motionless along diagonal branches grazing aufwuchs, shifting via smooth undulating wood-to-wood glides | Completely peaceful specialist grazer; extraordinary sculptural silhouette breaking up oval/disc cichlid shapes. **Tier A — Primary Clickable Service Hero** | [FishBase](https://www.fishbase.se/summary/Farlowella-nattereri.html); [FishBase (*A. dichromum*)](https://www.fishbase.se/summary/Acestridium-dichromum.html); Beltrão et al. (2019); IUCN LC |

### 3.3 Taxonomic & Biogeographic Precision Notes (Preventing Common Biotope Errors)

1. ***Pterophyllum scalare* (Rio Negro) vs. *Pterophyllum altum* (Orinoco / Extreme Upper Negro)**:
   - *Pterophyllum altum* (Pellegrin, 1903) is native primarily to the **Upper Orinoco basin** (Río Atabapo, Río Inírida, Río Ventuari) and reaches the **extreme upper Rio Negro / Casiquiare Canal** drainage (Kullander, 1986; Bleher, 2006; [FishBase](https://www.fishbase.se/summary/Pterophyllum-altum.html), max `18.0 cm TL`, IUCN LC).
   - Throughout the **middle and lower Rio Negro *igapó*** (Barcelos, Santa Isabel do Rio Negro, Mariuá)—the exact core range of *Symphysodon discus* and *Apistogramma paucisquamis*—the native wild angelfish is ***Pterophyllum scalare*** (Schultze, 1823), specifically the tall-finned, russet-shouldered Rio Negro ("Santa Isabel") wild phenotype (Kullander, 1986; Beltrão et al., 2019).
   - **Plan Decision**: Use wild Rio Negro *Pterophyllum scalare* as the canonical roster entry so it is strictly sympatric with middle-Rio Negro *Symphysodon discus*, while permitting `AQ-211` to treat *P. altum* (distinct concave predorsal notch, taller silver-bronze profile) as an optional upper-Rio Negro / Casiquiare headwater variant if desired.
2. **Updated Genera (`Petitella` & `Hoplisoma`)**:
   - Bittencourt et al. (2020, `10.1590/1982-0224-2019-0109`) confirmed *Hemigrammus bleheri* belongs to ***Petitella bleheri*** (Rio Negro & Meta); do not confuse with *Petitella georgiae* (Upper Amazon/Peru) or *Petitella rhodostoma* (Lower Amazon/Pará).
   - Dias et al. (2024, `10.1093/zoolinnean/zlae053`) resurrected ***Hoplisoma*** for short-snouted Corydoradinae including *Hoplisoma adolfoi* (upper Rio Negro) and *Hoplisoma burgessi* (middle Rio Negro, Rio Unini). Both are ecologically compatible in this setting; *H. adolfoi* is selected as the primary visual asset for its unmistakable bright-orange nape contrast, with *H. burgessi* noted as a middle-basin morph option.
3. **Excluded Non-Native & Incompatible Species (Guardrail for `AQ-211`)**:
   - **Exclude non-Rio Negro hobby staples**: Neon tetra (*Paracheirodon innesi*, Peruvian/Colombian clear/whitewater), Black phantom tetra (*Hyphessobrycon megalopterus*, Guaporé/Paraguay), Ram cichlid (*Mikrogeophagus ramirezi*, Orinoco Llanos savannas, not Rio Negro), Panda cory (*Hoplisoma panda*, Peruvian Rio Pachitea), Siamese algae eater / Asian rasboras (non-Neotropical).
   - **Exclude incompatible Rio Negro piscivores/giants**: Peacock bass (*Cichla temensis*), Amazon leaf fish (*Monocirrhus polyacanthus* — ambush piscivore that consumes tetras), Black arowana (*Osteoglossum ferreirai* — reaches ~1 m), Piranhas (*Serrasalmus* spp.), and Redtail/Tiger shovelnose catfishes.

### 3.4 Visual Reference Search Terms (for Blender Asset Authoring in `AQ-211`)
All reference imagery is for anatomical/color study only (never direct reuse; `$0` original authoring policy per [`docs/requirements.md`](requirements.md)):

| Stable ID | Authoritative Photographic & Anatomical Reference Search Queries | Key Visual Cues to Preserve in 3D |
|---|---|---|
| `marbled-hatchetfish` | `"Carnegiella strigata" underwater Rio Negro profile`, `"marbled hatchetfish" keel pectoral fins macro` | Deep hatchet sternum, dark marbled ventral contour lines, translucent wing-like pectorals |
| `hockeystick-pencilfish` | `"Nannostomus eques" oblique posture blackwater`, `"brown pencilfish" lateral stripe caudal lobe` | 45° head-up tilt, dark stripe sweeping down onto lower caudal lobe, hyaline upper caudal lobe |
| `cardinal-tetra` | `"Paracheirodon axelrodi" Rio Negro blackwater wild`, `"cardinal tetra" iridescent stripe anatomy` | Full-length ventral crimson band extending past adipose/pelvic zone (unlike *P. innesi*), specular cyan-green lateral band |
| `rummy-nose-tetra` | `"Petitella bleheri" OR "Hemigrammus bleheri" wild Rio Negro`, `"bleheri" crimson head caudal stripes` | Scarlet blush extending behind gill cover onto anterior flank, 3–5 crisp black caudal stripes |
| `rio-negro-angelfish` | `"Pterophyllum scalare" "Santa Isabel" Rio Negro wild`, `"Rio Negro angelfish" red shoulder vertical bars` | Straight/slightly sloped predorsal profile, four dark bars, warm copper-red upper dorsal shoulder, delicate filament tips |
| `flag-cichlid` | `"Mesonauta insignis" Rio Negro wild underwater`, `"Mesonauta insignis" oblique bar dorsal fin` | Crisp black diagonal bar mouth-to-dorsal-tip, golden-olive sheen, black ocellus at upper caudal base |
| `heckel-discus` | `"Symphysodon discus" wild Rio Negro Barcelos`, `"Heckel discus" 5th bar turquoise striations` | Prominent wide dark 5th central bar (plus 1st eye & 9th peduncle bars), turquoise wavy horizontal lines over ochre-amber body |
| `cupid-eartheater` | `"Biotodoma wavrini" Rio Negro blackwater sand`, `"Biotodoma wavrini" lateral spot facial spangles` | Dark blotch *below* upper lateral line (diagnostic vs *B. cupido*), turquoise cheek lines, warm golden-tan sand camouflage |
| `checkerboard-cichlid` | `"Dicrossus filamentosus" male lyretail Rio Negro`, `"checkerboard cichlid" blackwater leaf litter` | Twin alternating rows of dark rectangular blotches, forked lyrate tail edged in crimson & electric blue (male baseline) |
| `rio-negro-dwarf-cichlid` | `"Apistogramma paucisquamis" Rio Negro Barcelos male`, `"Apistogramma paucisquamis" lyrate caudal fin` | Metallic blue-turquoise flanks, bright yellow-orange chest/belly, lyrate tail with vertical banding |
| `adolfos-cory` | `"Corydoras adolfoi" OR "Hoplisoma adolfoi" wild Rio Negro`, `"adolfoi" orange nape black dorsal saddle` | Clean porcelain-cream body, bright orange-gold nape patch, crisp black eye mask and dorsal-to-tail band, tactile oral barbels |
| `starlight-bristlenose` | `"Ancistrus dolichopterus" L183 Rio Negro`, `"L183 starlight bristlenose" white seam spots` | Matte velvety charcoal-black armor plates, pinpoint white polka dots, bright white margins on dorsal & caudal fins |
| `natterers-twig-catfish` | `"Farlowella nattereri" Rio Negro driftwood`, `"Farlowella" rostrum armor plates lateral view` | Elongated narrow rostrum, hexagonal dermal scutes, warm bark-brown lateral band, thin dark-edged lyrate tail filaments |

### 3.5 Proposed `AQ-211` Render Scale & Default Stocking Targets

These proposed render lengths are **planning targets only** (not yet added to [`docs/fish-scale-reference.md`](fish-scale-reference.md) or `src/rendering/scene/fish-scale.ts`, which remain Reef-only in `AQ-210`). They preserve relative biological proportions while keeping small schooling characins visually legible and clickable under `TANK_UNITS_PER_INCH = 0.12`:

| Stable ID | FishBase Max (`cm / in`) | Proposed `AQ-211` Render Target (`in`) | Default Scene Role & Count |
|---|---|---|---|
| `marbled-hatchetfish` | 3.5 cm SL (1.38 in) | `2.0` | Surface ambient shoal (4–6) |
| `hockeystick-pencilfish` | 5.0 cm TL (1.97 in) | `2.25` | Upper-root oblique hover group (3–4) |
| `cardinal-tetra` | 3.0 cm SL (1.18 in) | `2.0` | Iconic midwater ambient shoal (8–12) |
| `rummy-nose-tetra` | 3.6 cm SL (1.42 in) | `2.25` | Tight midwater cruising school (6–8) |
| `rio-negro-angelfish` | 15.0 cm SL (5.91 in) | `6.0` (tall fins ~8.5 in H) | Primary clickable service hero (1–2) |
| `flag-cichlid` | 12.4 cm SL (4.88 in) | `5.5` | Primary clickable service hero (1) |
| `heckel-discus` | 12.3 cm SL (4.84 in) | `6.5` | Flagship clickable service hero (1–3) |
| `cupid-eartheater` | 10.0 cm SL (3.94 in) | `4.75` | Lower-mid clickable service hero (1–2) |
| `checkerboard-cichlid` | 3.8 cm SL (1.50 in) | `2.75` (incl. lyre filaments) | Secondary clickable service / leaf margin (1–2) |
| `rio-negro-dwarf-cichlid` | 3.4 cm SL (1.34 in) | `2.5` (incl. fin filaments) | Secondary clickable service / root cave (1) |
| `adolfos-cory` | 5.7 cm SL (2.24 in) | `2.75` | Benthic sand foraging group (4–6) |
| `starlight-bristlenose` | 14.5 cm SL (5.71 in) | `5.0` | Wood-clinging clickable service hero (1) |
| `natterers-twig-catfish` | 26.5 cm SL (10.43 in) | `6.5` (subadult/display adult) | Wood-clinging clickable service hero (1) |

---

## 4. Aquarium Environment & WebGPU Look-Dev Specification

### 4.1 Front-On Display Composition (Matching the 1.8 m × 0.75 m × 0.6 m Tank Contract)
Consistent with [`docs/requirements.md`](requirements.md) and [`docs/asset-contract.md`](asset-contract.md), the Rio Negro habitat uses the same **sharp, front-on, deep-focus display-tank framing** (no blurry backdrop, no open-ocean vignette, no persistent HUD header):

```text
+---------------------------------------------------------------------------------+
| ~~~ Warm amber waterline (calmer ripples, floating root tips, sunlit canopy) ~~ |
|   \\  \   Left Submerged Tree Buttress     [Primary Canopy Gap]     /  //       |
|   |\ \ \  (Vertical root curtains:         (Warm golden shafts)    / /|  Right  |
|   | \ \ \  Angelfish, Flag Cichlid,         [Open Midwater]       / / |  Fallen |
|   |  \ \ \  Heckel Discus)                  Cardinal & Rummy-    / /  |  Branch |
|   |   \ \ \                                 nose Tetra schools  / /   |  Crown  |
|   |    [Root Arch & Shaded Hollow]                             / /    |  (Galh- |
|   |     (L183 Starlight, Apisto)        (Biotodoma, Corys)    / /     |   ada)  |
|~~~[Leaf Litter Bank]~~~~~~[Pale Quartz Silica Sand Clearing]~~[Leaf Pocket]~~~~~|
+---------------------------------------------------------------------------------+
```

1. **Left Primary Buttress & Submerged Root Arch (x = -0.9 m to -0.15 m)**:
   - One gnarled, weathered *igapó* tree buttress entering from above the left waterline (`y = +2.85`), splitting into descending curved anchor roots and a **true 3D navigable root arch** resting on the quartz sand.
   - Provides vertical visual shelter for *Pterophyllum scalare*, *Mesonauta insignis*, and *Symphysodon discus*, shaded dark wood undersides for *Ancistrus dolichopterus*, and a leaf-packed cave nook for *Apistogramma paucisquamis*.
2. **Central Sunlit Quartz Sand Clearing (x = -0.20 m to +0.35 m)**:
   - Open amber swimming channel framed beneath the strongest overhead canopy light shaft.
   - Leaves **~45–55% of the substrate visible as clean pale quartz sand** so *Paracheirodon axelrodi* and *Petitella bleheri* shoals sweep across illuminated tea water while *Biotodoma wavrini* and *Hoplisoma adolfoi* forage in clear view.
3. **Right Fallen Branch Crown / *Galhada* (x = +0.25 m to +0.9 m)**:
   - Tangled diagonal hardwood limbs and fine rootlets angling down from the upper-right margin into the lower-right leaf litter bed.
   - Anchors surface *Carnegiella strigata* and oblique-hovering *Nannostomus eques*, perches camouflaged *Farlowella nattereri* along diagonal twigs, and shelters *Dicrossus filamentosus* in lower leaf-litter pockets.
4. **Substrate & Botanical Leaf Litter**:
   - **Quartz Silica Sand**: Fine leached white-ivory quartz sand (`0.2–0.6 mm` effective visual grain, smoother micro-ripples than coarse marine aragonite; albedo warm off-white `[0.84, 0.79, 0.70]` before amber lighting so overhead warm shafts read brightly without blowing out).
   - **Multi-Stage Leaf Litter & Botanicals**: Layered dry-to-skeletonized broadleaf litter clustered naturally around root feet and rear eddies—curled sclerophyllous *igapó* leaves (visually referenced from native Amazonian floodplain litter and aquascaping *Terminalia catappa* / magnolia / oak silhouettes, explicitly noting *T. catappa* is a botanical hobby proxy rather than an Amazonian native), thin broken twigs, flaking bark strips, and small seed pods. No bright green manicured aquatic plants.

### 4.2 WebGPU Blackwater Optical Pipeline Mapping (Reef Blue vs. Rio Negro Amber-Tea)

The existing WebGPU renderer already cleanly separates depth optics, volumetric shafts, water surface, rear gradient, and lighting presets. `AQ-211` can drive the Rio Negro look without touching WebGL fallback or Reef defaults by adding a **habitat-scoped WebGPU optical preset** targeting these exact modules:

| WebGPU Module & Uniform / Constant | Active Reef Tank Daylight Baseline (`src/rendering/scene/`) | Proposed Rio Negro Blackwater Starting Look-Dev Target (`AQ-211`) | Physical & Visual Rationale |
|---|---|---|---|
| **Beer-Lambert Depth Optics**<br>`webgpu-depth-optics.ts`<br>`WEBGPU_BEER_LAMBERT_COEFFS` (`[R, G, B]` m⁻¹) | `[0.082, 0.020, 0.004]`<br>(Pope & Fry pure water: red absorbs fastest, blue passes deepest; `START_M = 6.3`, `blend = 0.56`) | **`[0.045, 0.145, 0.340]`**<br>(`START_M = 6.3`, `blend = 0.72`) | **CDOM inversion**: humic/fulvic acids absorb blue (`460 nm`) ~7.5× more strongly than red (`650 nm`), shifting rear roots into warm cognac-amber while keeping foreground fish (`dist <= 6.3 m`) crisp so *P. axelrodi* electric-cyan stripes pop vividly! |
| **Contact AO Shadow Tint**<br>`webgpu-depth-optics.ts`<br>`aoTint` low-end RGB | `vec3(0.86, 0.92, 1.02)` (cool marine fill) | **`vec3(0.96, 0.86, 0.72)`** (warm dark peat/sepia) | Grounds curled leaf litter, root arches, and corydoras in warm tannin-stained shadow rather than marine cyan |
| **Overhead Key & Fill Spectrum**<br>`webgpu-fixture.ts` & `webgpu-photoperiod.ts` | Key `#d8ecff` (14–16 kK daylight-blue), Fill `#1a58e8` (royal blue actinic), `fluorescenceGain: 0.0` (daylight), `exposure: 0.90` | Key **`#ffe6be`** (5,200–5,800 K canopy-filtered tropical sun), Fill **`#7c4c1b`** (warm amber humic scatter), Rim **`#d89a4a`**, `fluorescenceGain: 0.0`, `exposure: 0.86` | Authentic sunlit rainforest canopy warmth; completely removes blue reef actinic cast |
| **Rear Water Backdrop Gradient**<br>`webgpu-photoperiod.ts`<br>`rearBottom` → `rearCrown` (linear RGB) | `rearBottom: [0.0085, 0.028, 0.062]`<br>`rearMid: [0.010, 0.048, 0.096]`<br>`rearUpper: [0.013, 0.075, 0.122]`<br>`rearCrown: [0.014, 0.095, 0.145]`<br>`backgroundHex: '#020a16'` | `rearBottom: [0.018, 0.007, 0.002]`<br>`rearMid: [0.056, 0.024, 0.006]`<br>`rearUpper: [0.112, 0.052, 0.012]`<br>`rearCrown: [0.185, 0.096, 0.024]`<br>`rearArch: [0.068, 0.030, 0.008]`<br>`backgroundHex: '#0d0602'` | Translucent rooibos/cognac-tea depth gradient: luminous honey-amber directly below canopy openings tapering smoothly to dark espresso-umber flanks (never crushed pitch-black or opaque mud) |
| **Depth Haze Layer**<br>`webgpu-water.ts` / `underwater-optics.ts` | `hazeBottom: [0.004, 0.016, 0.052]`<br>`hazeTop: [0.012, 0.048, 0.12]`<br>`depthHazeMaxAlpha: 0.10` | `hazeBottom: [0.030, 0.013, 0.003]`<br>`hazeTop: [0.088, 0.042, 0.010]`<br>`depthHazeMaxAlpha: 0.14` (behind `z < -1.5` only) | Restrained tea-amber scatter behind the fish volume; preserves crisp foreground clarity |
| **Volumetric Canopy Light Shafts**<br>`webgpu-lighting.ts`<br>`WEBGPU_SHAFT_TINT_RGB` & decay | `WEBGPU_SHAFT_TINT_RGB = [0.18, 0.74, 1.06]`<br>3 symmetric LED footprints; depth decay `exp(-depth * 0.26)` | **`[1.12, 0.72, 0.24]`** (golden-amber sunlight)<br>2–3 asymmetric irregular canopy-gap masks; steeper depth decay **`exp(-depth * 0.42)`**; subtle low-frequency foliage-sway dapple | Models sunbeams piercing overhanging forest canopy and attenuating more rapidly in humic water than in clear coral lagoons |
| **Water Surface & Caustics**<br>`surface-waves.ts`, `webgpu-water.ts`, `webgpu-caustics.ts` | `surfaceRippleAmplitudeM: 0.036`, energetic multi-directional reef agitation; cool cyan-white caustic shoulders `[0.82, 0.96, 1.06]` | **`surfaceRippleAmplitudeM: 0.018`** (calmer gentle riverine drift ~0.05 m/s left-to-right); `surfaceBaseTint: [0.038, 0.018, 0.004]`, `surfaceSkyTint: [0.34, 0.28, 0.12]`, `causticShoulderTint: [1.05, 0.78, 0.36]`, `causticGainScale: 0.68` | Gentle forest-stream surface shimmer and softer warm-gold dappled caustics over pale silica sand and curled leaves |
| **Suspended Particulates & Bubbles**<br>`underwater-optics.ts` / `webgpu-particles.ts` | `maxBubbles: 32` (reef aeration streams), `maxSuspendedParticles: 48` (cool white plankton motes) | **`maxBubbles: 0`** (no marine airstone bubbles); `maxSuspendedParticles: 56` tinted warm amber-tan (`particleTint: [1.0, 0.74, 0.38]`) drifting slowly horizontally with laminar stream flow | Replaces reef micro-bubbles with subtle suspended organic humic motes drifting softly along the current |
| **Optional Photoperiod Harmony**<br>`webgpu-photoperiod.ts` (future extension) | `daylight` / `sunset` / `actinic` | Map `daylight` → midday canopy sun (`5,600 K`), `sunset` → late-afternoon equatorial amber (`3,800 K`), `actinic` → twilight / moonlight blackwater (`4,800 K` dim silver-amber night mode, zero marine blue!) | Keeps photoperiod control meaningful in freshwater mode without breaking biotope plausibility |

> [!NOTE]
> **Numeric Parameter Disclaimer**: All WebGPU shader coefficients above are physically informed **starting look-dev proposals** calibrated to the project's existing linear-HDR ACES pipeline, not measured in-situ radiometric constants. `AQ-211` must validate final color/exposure histograms and foreground fish readability visually at `1440×900` (and `402×874` per `AQ-211` AC #4) before acceptance.

---

## 5. Behavior & Habitat Navigation Integration Notes (`AQ-211`)

To reuse the existing engine-independent behavior and navigation contracts ([`docs/behavior-runtime-contract.md`](behavior-runtime-contract.md), [`docs/habitat-navigation-core-contract.md`](habitat-navigation-core-contract.md)) cleanly without rewriting core simulation:

1. **Habitat-Scoped Semantic Anchors** (within the existing 128-anchor / 32-AABB budget):
   - `surfaceRootCanopy` → *Carnegiella strigata*, *Nannostomus eques*
   - `rootCurtainArch` → *Pterophyllum scalare*, *Mesonauta insignis*, *Symphysodon discus*
   - `openChannelSchoolLane` → *Paracheirodon axelrodi*, *Petitella bleheri*
   - `quartzSandForagingApron` → *Biotodoma wavrini*, *Hoplisoma adolfoi*
   - `leafLitterMargin` → *Dicrossus filamentosus*, *Apistogramma paucisquamis*
   - `submergedRootCave` → *Apistogramma paucisquamis*, *Ancistrus dolichopterus*
   - `driftwoodGrazingLimb` → *Ancistrus dolichopterus*, *Farlowella nattereri*
2. **Distinct Freshwater Locomotion Signatures**:
   - **Oblique hover** (*N. eques*): constant `~40°–45°` nose-up pitch offset during `idle` and slow `swim`.
   - **Compressed-disc pectoral glide** (*S. discus*, *P. scalare*, *M. insignis*): minimal lateral body undulation, prominent translucent pectoral rowing and delicate pelvic/dorsal filament trailing.
   - **Tight synchronous schooling** (*P. bleheri*) vs. **loose shimmering shoal** (*P. axelrodi*): shared boids/formation alignment vector with higher cohesion & lateral sweeping turns for *P. bleheri*.
   - **Benthic sand-sifting & barbel snuffling** (*B. wavrini*, *H. adolfoi*): substrate-aligned pitch-down `forage` cycle triggering subtle micro sand-puff particles on the quartz floor.
   - **Surface-clinging wood crawler** (*A. dolichopterus*, *F. nattereri*): mesh-normal alignment onto authored driftwood sockets/splines (analogous to reef benthic/blenny grounding) with short rasping hops.

---

## 6. `$0` Original Asset Modeling & Phased Roadmap for `AQ-211`

All visual assets for `AQ-211` must adhere strictly to the **`$0` asset policy** ([`docs/requirements.md`](requirements.md): original Blender-authored geometry/textures or verified `CC0` / `CC BY 4.0` assets with full provenance), the **canonical meter `+Y`-up export contract** ([`docs/asset-contract.md`](asset-contract.md)), **Blender packed-`.blend` + override `.glb` persistence** (`AGENTS.md`), and existing frame/memory caps ([`docs/photorealism-budgets.md`](photorealism-budgets.md)).

### 6.1 Modular Freshwater Environment Assets (100% Original `$0` Blender Suite)

| Asset ID (Proposed) | Role & Geometry | Budget Target | Technical Contract Notes |
|---|---|---|---|
| `rn-buttress-root-left` | Left submerged tree buttress & primary root arch with hollow root cave | `<= 25k` tris, 2048 PBR bark/wet-wood atlas | Real 3D navigable arch void verified with closed-mesh collision proxies (`<= 12` AABBs); named sockets for biofilm/leaf contact |
| `rn-galhada-branch-right` | Right fallen canopy branch tangle & slender diagonal twigs | `<= 20k` tris, shared 2048 wet-wood atlas | Swept branches leaving open lanes for *P. bleheri* and diagonal perch rails for *F. nattereri* |
| `rn-surface-root-curtain` | Thin hanging aerial/surface rootlets descending from upper waterline (`y = +2.85`) | `<= 8k` tris, alpha-tested/tube roots | Soft gentle current sway via linear `COLOR_0` flexibility mask (`pow(R, 1.8)`), reusing coral soft-motion curve |
| `rn-leaf-litter-kit` | Instanced botanical kit (5 curled broadleaf decay stages, twigs, bark curls, seed pods) | `<= 1.2k` tris per variant, shared 1024 botanical atlas | GPU-instanced (`InstancedMesh`) across sand floor with slope alignment + warm sepia contact AO |
| `rn-quartz-sand-bed` | Fine pale quartz silica sand geometry + subtle current ripple normal map | Reuses `webgpu-sand.ts` mesh topology | Swaps marine aragonite normal/albedo for finer smooth quartz silica (`#d6c9b2` base) and warm amber caustics |

### 6.2 Phased Delivery Plan for `AQ-211`

1. **Phase 1 — Preset Architecture, Blackwater WebGPU Optics & Core MVP Species (6 Species)**:
   - Add persisted `habitatPreset: 'reef' | 'rio-negro'` setting in Settings modal (default `'reef'`; zero changes to Reef appearance, WebGL fallback, or user service links; clean GPU disposal on switch).
   - Implement WebGPU blackwater optical preset (§4.2) and the 5 modular `$0` original hardscape/botanical assets (§6.1).
   - Author and integrate the **6 core MVP species** covering every stratum and primary service slots:
     1. `heckel-discus` (*Symphysodon discus*) — flagship centerpiece
     2. `rio-negro-angelfish` (*Pterophyllum scalare*) — upper-mid root patrol
     3. `cardinal-tetra` (*Paracheirodon axelrodi*) — iconic ambient midwater shoal
     4. `rummy-nose-tetra` (*Petitella bleheri*) — tight schooling midwater contrast
     5. `adolfos-cory` (*Hoplisoma adolfoi*) — benthic pale-sand forager
     6. `starlight-bristlenose` (*Ancistrus dolichopterus*) — driftwood grazer hero
2. **Phase 2 — Complete 13-Species Biotope Roster & Specialized Behaviors (7 Additional Species)**:
   - Author and integrate `marbled-hatchetfish` (*C. strigata*), `hockeystick-pencilfish` (*N. eques* with 45° oblique hover), `flag-cichlid` (*M. insignis*), `cupid-eartheater` (*B. wavrini* with sand-sifting animation), `checkerboard-cichlid` (*D. filamentosus*), `rio-negro-dwarf-cichlid` (*A. paucisquamis*), and `natterers-twig-catfish` (*F. nattereri* wood-clinging camouflage).
   - Add species-matched 2D selector thumbnails (`public/fish-freshwater/*.webp`) and SHA-256 provenance manifest.
3. **Phase 3 — Look-Dev Verification, Performance & Resource Disposal Gate**:
   - Verify Reef Tank byte/visual parity when `'reef'` is active (WebGPU & WebGL fallback untouched).
   - Verify repeated preset switching (`reef ↔ rio-negro`) disposes geometries, textures, render targets, and shader pipelines cleanly with zero memory leaks or console errors at `1440×900` and `402×874`.
   - Confirm full `npm run typecheck`, Vitest, and `npm run build` pass.

---

## 7. Authoritative References & Citations

1. **Beltrão, H., Zuanon, J., & Ferreira, E. (2019).** *Checklist of the ichthyofauna of the Rio Negro basin in the Brazilian Amazon.* **ZooKeys**, 881: 53–89. DOI: [10.3897/zookeys.881.32055](https://doi.org/10.3897/zookeys.881.32055)
2. **Bittencourt, P. S., Machado, V. N., Marshall, B. G., Hrbek, T., & Farias, I. P. (2020).** *Phylogenetic relationships of the neon tetras Paracheirodon spp. (Characiformes: Characidae: Stethaprioninae), including comments on Petitella georgiae and Hemigrammus bleheri.* **Neotropical Ichthyology**, 18(2): e190109. DOI: [10.1590/1982-0224-2019-0109](https://doi.org/10.1590/1982-0224-2019-0109)
3. **Bleher, H. (2006).** *Bleher's Discus, Volume 1.* Aquapress, Pavia, Italy. (Field biotope water chemistry, habitat photography, and distribution of *Symphysodon discus* and sympatric Rio Negro *igapó* fauna.)
4. **Chao, N. L., Petry, P., Prang, G., Sonneschien, L., & Tlusty, M. (Eds.) (2001).** *Conservation and Management of Ornamental Fish Resources of the Rio Negro Basin, Amazonia, Brazil (Project Piaba).* EDUA, Manaus.
5. **Dias, A. C., Tencatt, L. F. C., Roxo, F. F., Silva, G. S. C., Santos, S. A., Britto, M. R., Taylor, M. I., & Oliveira, C. (2024).** *Phylogenomic analyses in the complex Neotropical subfamily Corydoradinae (Siluriformes: Callichthyidae) with a new classification based on morphological and molecular data.* **Zoological Journal of the Linnean Society**, zlae053. DOI: [10.1093/zoolinnean/zlae053](https://doi.org/10.1093/zoolinnean/zlae053)
6. **FishBase (Froese, R., & Pauly, D., Eds.).** Species summaries verified for all 13 roster species (`Carnegiella strigata`, `Nannostomus eques`, `Paracheirodon axelrodi`, `Petitella bleheri`, `Pterophyllum scalare`, `Pterophyllum altum`, `Mesonauta insignis`, `Symphysodon discus`, `Biotodoma wavrini`, `Dicrossus filamentosus`, `Apistogramma paucisquamis`, `Apistogramma elizabethae`, `Hoplisoma adolfoi`, `Hoplisoma burgessi`, `Ancistrus dolichopterus`, `Farlowella nattereri`, `Acestridium dichromum`): [https://www.fishbase.se/](https://www.fishbase.se/)
7. **Goulding, M., Carvalho, M. L., & Ferreira, E. G. (1988).** *Rio Negro, Rich Life in Poor Water: Amazonian Diversity and Foodchain Ecology as Seen Through Fish Communities.* SPB Academic Publishing, The Hague.
8. **IUCN Red List of Threatened Species.** Global conservation assessments verified for roster species (12 Least Concern, 1 Data Deficient [*Apistogramma paucisquamis*]): [https://www.iucnredlist.org/](https://www.iucnredlist.org/)
9. **Kullander, S. O. (1986).** *Cichlid Fishes of the Amazon River Drainage of Peru.* Swedish Museum of Natural History, Stockholm. (Modern three-species taxonomy of *Pterophyllum* and *Apistogramma*/*Dicrossus* framework.)
10. **Marinho, R. R., Martinez, J.-M., de Oliveira, T. C. S., Moreira, W. P., de Carvalho, L. A. S., Moreira-Turcq, P., & Harmel, T. (2024).** *Estimating the Colored Dissolved Organic Matter in the Negro River, Amazon Basin, with In Situ Remote Sensing Data.* **Remote Sensing**, 16(4): 613. DOI: [10.3390/rs16040613](https://doi.org/10.3390/rs16040613)
11. **Pope, R. M., & Fry, E. S. (1997).** *Absorption spectrum (380–700 nm) of pure water. II. Integrating cavity measurements.* **Applied Optics**, 36(33): 8710–8723. (Reef clear-water baseline in `src/rendering/scene/underwater-optics.ts`.)
12. **Ready, J. S., Ferreira, E. J. G., & Kullander, S. O. (2006).** *Discus fishes: mitochondrial DNA evidence for a phylogeographic barrier in the Amazonian genus Symphysodon (Teleostei: Cichlidae).* **Journal of Fish Biology**, 69(Suppl. B): 200–211. DOI: [10.1111/j.1095-8649.2006.01232.x](https://doi.org/10.1111/j.1095-8649.2006.01232.x)
13. **Sioli, H. (Ed.) (1984).** *The Amazon: Limnology and Landscape Ecology of a Mighty Tropical River and Its Basin.* Monographiae Biologicae, Vol. 56. Dr W. Junk Publishers, Dordrecht.

---

## 8. Verification & Acceptance Criteria Traceability (`AQ-210`)

- **AC #1 (Cited native Rio Negro roster)**: Verified in §3 with 13 native Rio Negro blackwater species spanning all water strata, supported by FishBase, IUCN Red List, Beltrão et al. (2019), Bittencourt et al. (2020), Dias et al. (2024), Ready et al. (2006), Kullander (1986), and Goulding et al. (1988), including explicit *P. scalare* vs. *P. altum* biogeographic verification.
- **AC #2 (Matching blackwater tank & lighting spec)**: Verified in §2 and §4 with Rio Negro *igapó* water chemistry, CDOM optical attenuation math mapped onto the existing WebGPU pipeline, submerged driftwood root arch + *galhada*, botanical leaf litter, fine pale quartz silica sand, dappled canopy shafts, and calm riverine flow.
- **AC #3 (Strictly scoped to planning)**: Verified in §1.2 and by zero modifications under `src/`, `public/`, or runtime configuration.

---

## 9. Dependencies & Consumers

- **Upstream Tasks / Contracts**:
  - [`docs/requirements.md`](requirements.md)
  - [`docs/reef-fish-roster.md`](reef-fish-roster.md)
  - [`docs/fish-scale-reference.md`](fish-scale-reference.md)
  - [`docs/asset-contract.md`](asset-contract.md)
  - [`docs/behavior-runtime-contract.md`](behavior-runtime-contract.md)
  - [`docs/habitat-navigation-core-contract.md`](habitat-navigation-core-contract.md)
  - [`docs/photorealism-budgets.md`](photorealism-budgets.md)
- **Downstream Implementations / Consumers**:
  - Backlog `AQ-211` (*Implement switchable Rio Negro blackwater freshwater aquarium habitat preset*)

---

## 10. Revision & Review History

| Date | Agent / Author | Backlog Task | Summary of Changes |
|---|---|---|---|
| 2026-12-27 | @gemini | AQ-210 | Initial Rio Negro blackwater *igapó* roster (13 cited native species), habitat layout, WebGPU optical look-dev specification, and `$0` original asset roadmap for `AQ-211`. |
