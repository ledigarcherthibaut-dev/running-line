# Extractable components — Running Line

## Logo / Brand Mark
- Source: inline SVG data-URI, duplicated in `index.html` (`<link rel="icon">`), `app.html`,
  and `public/manifest.json`; rasterized PNG copy at `running_line/assets/garmin-branding.png`
- Category: brand asset (treat as a Brand Asset / logo, not a regular component)
- Description: 36×36 rounded-square, lime-green `#F0FB6B` background, black zigzag/elevation
  line (`polyline points="4,26 10,14 16,20 22,10 28,18 32,13"`, stroke-width 3.2, round caps) +
  a black dot at the line's end.
  ```svg
  <svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 36 36'>
    <rect width='36' height='36' rx='9' fill='#F0FB6B'/>
    <polyline points='4,26 10,14 16,20 22,10 28,18 32,13' stroke='#000000' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round' fill='none'/>
    <circle cx='32' cy='13' r='2.5' fill='#000000'/>
  </svg>
  ```
- **This is the one brand element the client explicitly wants kept and reused more widely**
  (section dividers, map background texture, loading states) — currently only used as a
  favicon/PWA icon. It is NOT currently used in the landing page nav or the results-panel
  header (both use the generic campus 3D icon pack instead — inconsistent, a bug to fix).

## NavBar (landing) — see `layouts.md` → Landing page nav
- Source: `running_line/index.html` lines 141–154
- Category: layout
- Extractable props: none needed (static marketing nav)
- Hardcoded: logo image (currently wrong asset, see above), 3 anchor links + 1 CTA

## NavBar (app, desktop + mobile) — see `layouts.md` → App shell header/nav
- Source: `running_line/app.html` lines 329–348 (desktop), `#mobile-nav` (mobile)
- Category: layout
- Extractable props: `activeItem` (one of home/generate/routes/explorer)
- Hardcoded: 4 inline SVG icons + labels, theme-toggle emoji, avatar-button initial

## FeatureCard (landing page, `.feature-card`)
- Source: `running_line/index.html`, `.features` section, lines 172–199
- Category: basic
- Description: icon (currently campus-3D PNG) + title + paragraph, 6 instances in a grid
- Extractable props: icon, title, body text
- **Concrete mismatch example to cite when redesigning**: icon assignments today are
  semantically arbitrary — "Bolt" icon → Génération sur mesure, "flag" → Tracé à la main,
  "check" → Import & édition GPX, "trophy" → Sauvegarde & partage, "hand" → Export GPX, "fire"
  → Mode sombre. None of these icons actually depict their feature.

## RouteResultCard (`.rp-card`) — PRIORITY component, see `components.md`
- Source: generated in `running_line/app.js` (`populateResultsPanel()`), styled in
  `running_line/styles.css` lines 100–155
- Category: basic (core product component)
- Description: name + terrain-type pill + 4 stat tiles (km, D+, alt max, alt min) + canvas
  elevation-profile line + 4 action buttons (center/save/GPX/Garmin)
- Extractable props: route name, terrain label, 4 stat values, elevation array (for the canvas
  line), accent color (`--rc-color`, one of `ROUTE_COLORS` per generated alternative), selected
  state
- Hardcoded: action button icons/labels, stat tile labels (km/D+/max/min)
- **This is the component to redesign toward a Komoot-style route/terrain card** — add real
  terrain/difficulty badges (not just the existing good/warn/bad `.badge` traffic-light), lean
  into the elevation-profile motif (echoes the logo itself).

## Landing page example mockup card (`.route-card`, `index.html` `.example` section)
- Source: `running_line/index.html`, `#exemple` section
- Category: basic
- Description: a static marketing mockup of a route card — inline SVG zigzag route line over a
  photo-less background, fake stats ("10,4 km · 182 m D+ · 58 min"), a "Trail" tag, title
  "Boucle de la Crête"
- This is effectively a **second, divergent implementation** of the same concept as
  `RouteResultCard` above — worth converging into ONE shared visual design this redesign pass,
  reused on both the landing page and in the real app.

## StatTile (`.rp-stat` / `.stat-box`)
- Source: `running_line/styles.css` lines 137–142 (`.rp-stat`) and 1160–1165 (`.stat-box`) — two
  near-duplicate implementations, same idea at two sizes
- Category: basic
- Extractable props: value, label, optional accent color
- Opportunity: this is the natural home for the "one accent color per data type" idea (distance
  / elevation gain / pace) the client agreed to.

## Badge (`.badge`)
- Source: `running_line/styles.css` lines 1150–1157
- Category: basic
- Current variants: `good` / `warn` / `bad` (traffic-light feasibility signal only)
- Gap to design: a real terrain/difficulty badge system (trail/road/mixed, easy/moderate/hard)
  à la Komoot/AllTrails — doesn't exist yet, would be a new addition, not a restyle.

## Icon inventory to replace (campus 3D pack — all under `running_line/assets/icons-3d/`)
Glossy Y2K-style 3D-render PNGs + a few animated GIFs, generic gym/motivation iconography,
unrelated to running/route-planning:
`Bolt.png, Peace sign.png, check.png, coeur.png, fire.png(+.gif), fist.png, flag.png(+.gif),
gel nutri.png, hand.png, kettle.png, logomark.png(+.gif), rock sign.png, sablier.png,
thumb-up.png, trophy.png(+.gif)`
Used in: landing nav brand, landing feature cards (6×), results-panel header, choice-grid
`.c-icon` (as emoji today, not these PNGs, but same idea), onboarding.

## Route-type pictograms to unify (KEEP, don't fully replace — already flat line-art)
`running_line/assets/pictos/svg/Campus Sessions Pictos {type} noir.svg` for: PPG, route
competition, route ef, route intensité, route sortie longue, trail EF, trail competition, trail
intensité, trail sortie longue. Already close to the target style (flat, black line-art) — just
needs consistent weight/size and a rename away from "Campus Sessions" (their external origin).

## Backgrounds to replace
`running_line/assets/backgrounds/vaporeux-1..7.png` — generic hazy/blurred gradient PNGs, no
connection to the product. `Background_SEQ_v2.mp4` (looping video on the app home hero) is
product-neutral too but less objectionable (abstract motion, not literally "vaporeux" clip-art)
— lower priority to replace.
