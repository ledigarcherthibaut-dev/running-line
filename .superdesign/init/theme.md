# Theme — Running Line

Vanilla HTML/CSS/JS, no framework, no Tailwind. Two separate stylesheets with two separate
theme systems:

1. `running_line/styles.css` — the **app** (`app.html`), theme-able via `:root` (light, default)
   and `:root[data-theme="dark"]` (override). JS toggles `data-theme` attribute on `<html>`,
   persisted in `localStorage('rl_theme')`, defaulting to `'dark'` today.
2. `running_line/index.html` (marketing landing page) — **hardcoded dark-only** inline
   `<style>` block, separate `:root` with fewer tokens, no theme toggle.

## Part 1 — Compact token summary

### App theme (`styles.css`) — LIGHT (`:root`, default)
```
--bg:#F5F0EF        page background (warm off-white, not pure white)
--surface:#FFFFFF   card/panel background
--surface2:#F5F0EF
--surface3:#EDE8E7
--surface4:#E5E0DF
--border:rgba(0,0,0,.08)
--border2:rgba(0,0,0,.13)
--border3:rgba(0,0,0,.20)
--text:#000000
--text2:rgba(0,0,0,.6)
--text3:rgba(0,0,0,.38)
--accent:#F0FB6B        brand lime-green — CTAs, active states, highlights
--accent-glow:rgba(240,251,107,.30)
--accent-dim:rgba(240,251,107,.22)
--on-accent:#000000     text color ON TOP of --accent (always black)
--secondary:#BEA3FE     lavender — used decoratively, no fixed semantic meaning today
--secondary-dim:rgba(190,163,254,.22)
--tertiary:#FAAEE4      pink — used decoratively, no fixed semantic meaning today
--tertiary-dim:rgba(250,174,228,.22)
--sky:#60B8F5           used for Garmin-branded buttons/accents + HR zone 1
--sky-dim:rgba(96,184,245,.15)
--energy:#FF9B50        used for HR zone 4
--energy-dim:rgba(255,155,80,.12)
--danger:#E53E3E
--fav:#F59E0B           favorite/star/rating color
--success:#22C55E
--zone1:#60B8F5 --zone2:#22C55E --zone3:#F59E0B --zone4:#FF9B50 --zone5:#E53E3E  (heart-rate zones)
--r-xs:6px --r-sm:10px --r-md:14px --r-lg:20px --r-xl:28px --r-full:999px
--shadow-sm:0 2px 8px rgba(0,0,0,.06)
--shadow-md:0 8px 32px rgba(0,0,0,.10)
--shadow-lg:0 16px 64px rgba(0,0,0,.14)
--shadow-glow:0 0 32px rgba(240,251,107,.30)
--ease:cubic-bezier(.32,.72,0,1)  --ease-spring:cubic-bezier(.34,1.56,.64,1)
```

### App theme — DARK (`:root[data-theme="dark"]` override, current default)
Only overrides bg/surface/border/text/shadow — brand colors (accent/secondary/tertiary/sky/
energy/danger/fav/success/zone*) stay IDENTICAL in both themes.
```
--bg:#131218 --surface:#1D1B24 --surface2:#242230 --surface3:#2C2938 --surface4:#363242
--border:rgba(255,255,255,.08) --border2:rgba(255,255,255,.14) --border3:rgba(255,255,255,.22)
--text:#FFFFFF --text2:rgba(255,255,255,.64) --text3:rgba(255,255,255,.40)
--shadow-sm:0 2px 8px rgba(0,0,0,.35) --shadow-md:0 8px 32px rgba(0,0,0,.45)
--shadow-lg:0 16px 64px rgba(0,0,0,.55) --shadow-glow:0 0 32px rgba(240,251,107,.35)
```

### Landing page (`index.html`) — separate, dark-only, simplified palette
```
--bg:#131218 --surface:#1D1B24 --surface2:#242230 --border:rgba(255,255,255,.10)
--text:#FFFFFF --text2:rgba(255,255,255,.66) --text3:rgba(255,255,255,.42)
--accent:#F0FB6B --on-accent:#000000 --secondary:#BEA3FE --tertiary:#FAAEE4
```

### Typography
- **Anton** (display/headline font) — self-hosted `assets/fonts/Anton-Regular.ttf`, weight 400
  only. Used uppercase, for h1/h2, card titles, button labels, nav brand.
- **Roboto** (body) — self-hosted variable font `assets/fonts/Roboto-VariableFont_wdthwght.ttf`
  (weight 100–900). Default body font.
- **Roboto Mono** — self-hosted variable `assets/fonts/RobotoMono-VariableFont_wght.ttf`
  (weight 100–700). Used for all numeric/data display: stats, distances, dates, labels in
  uppercase+letterspaced micro-text (badges, section eyebrows).

### Design direction for THIS redesign pass (client-approved, not yet in code)
- Keep `--accent` lime-green `#F0FB6B` + black (`--on-accent`) as the strong core identity.
- Redesign should START from the LIGHT theme values above (already defined in code as the
  `:root` default — the dark override stays as-is for later, do not touch it this pass).
- Colorimetry/interface conventions inspiration: AllTrails, Strava.
- UX/content structure inspiration (route cards, map-centric display, elevation profile,
  terrain badges): Komoot.
- `--secondary` (lavender) / `--tertiary` (pink) currently feel arbitrary/decorative — give them
  clear semantic roles per data type (e.g. one accent per: distance / elevation gain / pace)
  instead of decorative use.
- Logo (see `extractable-components.md`) should recur as a motif (section dividers, map
  background texture, loading state) rather than appear only as the favicon.

## Part 2 — Raw source

### `running_line/styles.css` (head, lines 1–36)
```css
@font-face {
  font-family: 'Anton';
  src: url('assets/fonts/Anton-Regular.ttf') format('truetype');
  font-weight: 400;
  font-display: swap;
}
@font-face {
  font-family: 'Roboto';
  src: url('assets/fonts/Roboto-VariableFont_wdthwght.ttf') format('truetype');
  font-weight: 100 900;
  font-display: swap;
}
@font-face {
  font-family: 'Roboto Mono';
  src: url('assets/fonts/RobotoMono-VariableFont_wght.ttf') format('truetype');
  font-weight: 100 700;
  font-display: swap;
}

:root {
  --bg:#F5F0EF; --surface:#FFFFFF; --surface2:#F5F0EF; --surface3:#EDE8E7; --surface4:#E5E0DF;
  --border:rgba(0,0,0,.08); --border2:rgba(0,0,0,.13); --border3:rgba(0,0,0,.20);
  --text:#000000; --text2:rgba(0,0,0,.6); --text3:rgba(0,0,0,.38);
  --accent:#F0FB6B; --accent-glow:rgba(240,251,107,.30); --accent-dim:rgba(240,251,107,.22);
  --on-accent:#000000;
  --secondary:#BEA3FE; --secondary-dim:rgba(190,163,254,.22);
  --tertiary:#FAAEE4; --tertiary-dim:rgba(250,174,228,.22);
  --sky:#60B8F5; --sky-dim:rgba(96,184,245,.15);
  --energy:#FF9B50; --energy-dim:rgba(255,155,80,.12);
  --danger:#E53E3E; --fav:#F59E0B; --success:#22C55E;
  --zone1:#60B8F5;--zone2:#22C55E;--zone3:#F59E0B;--zone4:#FF9B50;--zone5:#E53E3E;
  --r-xs:6px;--r-sm:10px;--r-md:14px;--r-lg:20px;--r-xl:28px;--r-full:999px;
  --shadow-sm:0 2px 8px rgba(0,0,0,.06);--shadow-md:0 8px 32px rgba(0,0,0,.10);
  --shadow-lg:0 16px 64px rgba(0,0,0,.14);--shadow-glow:0 0 32px rgba(240,251,107,.30);
  --ease:cubic-bezier(.32,.72,0,1);--ease-spring:cubic-bezier(.34,1.56,.64,1);
}
:root[data-theme="dark"] {
  --bg:#131218; --surface:#1D1B24; --surface2:#242230; --surface3:#2C2938; --surface4:#363242;
  --border:rgba(255,255,255,.08); --border2:rgba(255,255,255,.14); --border3:rgba(255,255,255,.22);
  --text:#FFFFFF; --text2:rgba(255,255,255,.64); --text3:rgba(255,255,255,.40);
  --shadow-sm:0 2px 8px rgba(0,0,0,.35);--shadow-md:0 8px 32px rgba(0,0,0,.45);
  --shadow-lg:0 16px 64px rgba(0,0,0,.55);--shadow-glow:0 0 32px rgba(240,251,107,.35);
}
```

### `running_line/index.html` (head `<style>`, lines 15–32) — landing page palette
```css
@font-face { font-family: 'Anton'; src: url('assets/fonts/Anton-Regular.ttf') format('truetype'); font-weight: 400; font-display: swap; }
@font-face { font-family: 'Roboto'; src: url('assets/fonts/Roboto-VariableFont_wdthwght.ttf') format('truetype'); font-weight: 100 900; font-display: swap; }
:root {
  --bg:#131218; --surface:#1D1B24; --surface2:#242230; --border:rgba(255,255,255,.10);
  --text:#FFFFFF; --text2:rgba(255,255,255,.66); --text3:rgba(255,255,255,.42);
  --accent:#F0FB6B; --on-accent:#000000; --secondary:#BEA3FE; --tertiary:#FAAEE4;
}
```
