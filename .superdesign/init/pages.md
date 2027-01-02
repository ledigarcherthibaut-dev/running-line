# Pages — dependency trees

No import graph (vanilla HTML/CSS/JS, everything loaded via `<link>`/`<script>` tags, no
bundler). Trees below list the files each page actually needs — this is the `--context-file`
candidate set per page.

## `/` — Landing page
Entry: `running_line/index.html` (self-contained: CSS is inline in a `<style>` block in the
same file, no external stylesheet)
Dependencies:
- `running_line/assets/icons-3d/campus-3D-icon=logomark.png` (nav brand — TO REPLACE)
- `running_line/assets/icons-3d/campus-3D-icon=*.png` (6× feature icons in `.features` — TO REPLACE)
- `running_line/assets/fonts/Anton-Regular.ttf`, `Roboto-VariableFont_wdthwght.ttf`
- `running_line/privacy.html` (linked from footer)
- `running_line/app.html` (linked from nav CTA "Se connecter")

## `/app.html` — Main application (PRIORITY TARGET: `#page-generate` → results panel)
Entry: `running_line/app.html`
Dependencies:
- `running_line/styles.css` (full app stylesheet + `@font-face`, ~1976 lines)
- `running_line/app.js` (~2600 lines — all app logic, screen/page switching, route generation,
  Supabase calls, Garmin OAuth/push, map rendering via Leaflet)
  - Key function for the priority target: `populateResultsPanel(routes)` (builds `.rp-card`
    list + draws elevation profile canvases via `drawElev()`)
- External CDN: `@supabase/supabase-js@2`, Leaflet (map)
- `running_line/assets/fonts/*` (3 font files)
- `running_line/assets/icons-3d/campus-3D-icon=flag.png` (results panel header icon — TO REPLACE)
- `running_line/assets/backgrounds/Background_SEQ_v2.mp4` (home hero looping video background)
- `running_line/assets/pictos/svg/*` (route-type pictograms — trail/road/EF/competition/sortie
  longue — used for terrain selection, candidate for unification not full replacement)
- `running_line/public/manifest.json` (PWA manifest)

## `/privacy.html`
Entry: `running_line/privacy.html` — standalone, own minimal styling, not a design target this
pass.

## Note on `public/` mirror
`running_line/public/{app.html,app.js,styles.css,index.html,privacy.html,...}` is a byte-for-byte
deployment mirror of the root-level files above (what Cloudflare Workers actually serves). Design
work should target the root-level files; the mirror gets re-copied after edits, not edited
directly.
