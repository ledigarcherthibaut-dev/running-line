# Layouts — Running Line

No shared layout components/includes (static HTML, no templating) — each layout below is
hand-duplicated markup in its own file.

## Landing page nav (`running_line/index.html`, lines 141–154)
Sticky top nav, dark-only (landing page has no theme toggle).
```html
<nav>
  <div class="wrap">
    <div class="brand">
      <img src="assets/icons-3d/campus-3D-icon=logomark.png" alt=""/>
      <span class="logo-word">Running <em>Line</em></span>
    </div>
    <div class="nav-links">
      <a href="#fonctionnalites">Fonctionnalités</a>
      <a href="#exemple">Exemple</a>
      <a href="#faq">FAQ</a>
      <a class="nav-cta" href="app.html">Se connecter</a>
    </div>
  </div>
</nav>
```
```css
nav { position: sticky; top: 0; z-index: 10; background: rgba(19,18,24,.85); backdrop-filter: blur(10px); border-bottom: 1px solid var(--border); }
nav .wrap { display: flex; align-items: center; justify-content: space-between; height: 68px; }
.brand { display: flex; align-items: center; gap: 10px; font-size: 17px; }
.brand img { width: 30px; height: 30px; border-radius: 8px; }
.brand em { font-style: normal; color: var(--accent); }
.nav-links { display: flex; align-items: center; gap: 28px; }
.nav-links a:not(.nav-cta) { font-size: 14px; color: var(--text2); text-decoration: none; }
.nav-cta { background: var(--accent); color: var(--on-accent); border: none; border-radius: 10px; padding: 10px 20px; font-size: 14px; font-weight: 700; }
@media (max-width: 680px) { .nav-links a:not(.nav-cta) { display: none; } }
```
**Bug worth fixing in the redesign**: `.brand img` uses `assets/icons-3d/campus-3D-icon=logomark.png`
(the generic campus 3D icon) instead of the app's real favicon/brand mark (the lime-green
zigzag SVG used in `<link rel="icon">`, see `extractable-components.md` → Logo).

## App shell header/nav (`running_line/app.html`, lines 329–348) — desktop
```html
<nav id="main-nav">
  <button class="main-nav-btn active" data-page="home" onclick="navigateTo('home')">
    <span class="nav-icon">[inline svg house]</span> Accueil
  </button>
  <button class="main-nav-btn" data-page="generate" onclick="navigateTo('generate')">
    <span class="nav-icon">[inline svg lightning-bolt-path]</span> Générer
  </button>
  <button class="main-nav-btn" data-page="routes" onclick="navigateTo('routes')">
    <span class="nav-icon">[inline svg folder]</span> Mes parcours
  </button>
  <button class="main-nav-btn" data-page="explorer" onclick="navigateTo('explorer')">
    <span class="nav-icon">[inline svg compass]</span> Explorer
  </button>
</nav>
<div class="header-right">
  <button class="hdr-btn" id="theme-toggle-btn" onclick="cycleThemeQuick()" title="Thème">🌙</button>
  <button class="user-avatar-btn" id="user-btn" onclick="showScreen('screen-account')">?</button>
</div>
```
4-item top nav with inline stroke-SVG icons (16×16, `stroke-width:2`) — already a coherent,
non-campus-3D icon language; a good reference for the new icon set's stroke weight/style.
Theme toggle button currently shows a 🌙 emoji (should become part of the new icon set too).

## App shell — mobile (`running_line/app.html`, bottom nav `#mobile-nav`, line 238+)
Bottom tab bar, same 4 destinations (map/home, generate, routes, explorer), same inline-SVG
icon style, mirrored for small screens. `#mobile-profile-btn` (fixed top-right circular avatar
button) replaces the desktop header-right on mobile.

## Results panel shell (`running_line/app.html`, lines 697–712)
Slide-in panel hosting the route-result cards (see `components.md` → `.rp-card`).
```html
<div id="results-panel">
  <div class="rp-header">
    <button class="rp-back-btn" onclick="slideBackToConfig()">[svg chevron-left]</button>
    <img src="assets/icons-3d/campus-3D-icon=flag.png" class="panel-icon-3d-sm" alt="">
    <div>
      <div class="rp-title">Parcours générés</div>
      <div class="rp-subtitle" id="rp-subtitle">— résultats</div>
    </div>
  </div>
  <div class="rp-body">
    <div class="rp-cards" id="rp-cards-list"></div>
  </div>
</div>
```
Another campus-3D-icon usage (`=flag.png`) to replace — this is purely decorative in the
header, a good slot for the new icon set or the logo motif instead.

## Home page layout (`running_line/app.html`, `#page-home`, lines 354+)
Split layout: left = full-height interactive Leaflet map (`#map-home`) with a gradient overlay
and a floating hint pill ("Clique pour générer un parcours"); right = `.home-content-area`
toggling between a dashboard panel (greeting hero with a looping background video
`assets/backgrounds/Background_SEQ_v2.mp4`, stat summary, saved-route previews) and the
generation config panel. This is the main "workspace" screen, map-centric already — a natural
fit for the Komoot-inspired direction.
