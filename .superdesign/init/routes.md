# Routes — Running Line

No router — two real HTML entry points, each a single page that shows/hides internal
"screens"/"pages" via JS (`showScreen()` / `navigateTo()` in `app.js`), not real navigation.

## Real pages (actual URLs)
| Path | File | Role |
|---|---|---|
| `/` , `/index.html` | `running_line/index.html` | Marketing/landing page (public, no auth) |
| `/app.html` | `running_line/app.html` | The actual application (auth required past boot) |
| `/privacy.html` | `running_line/privacy.html` | RGPD privacy policy (static, linked from both) |

## Landing page sections (`index.html`, single scroll page)
- `nav` — sticky header (see `layouts.md`)
- `.hero` — headline + 2 CTAs + a stat pill ("10,4 km / 182 m D+ / 58 min")
- `.features` `#fonctionnalites` — 6 feature cards (uses campus 3D icons, see
  `extractable-components.md`)
- `.example` `#exemple` — 2-col: bullet claims + a `.route-card` mockup (inline SVG zigzag
  route line, fake stats, "Trail" tag, title "Boucle de la Crête") — **this mockup card is the
  closest existing thing to a polished "route card" and a good seed for the Komoot-style result
  card redesign**
- `.how` — 3-step "Comment ça marche"
- `.faq` `#faq` — native `<details>/<summary>` accordion, 6 Q&A
- `.final-cta`
- `footer` — copyright + link to `privacy.html`

## App screens (`app.html`, toggled via `.screen.active` / `.page.active`)
Auth/onboarding flow (full-screen, one at a time):
1. `#screen-boot` — splash/loading
2. `#screen-login`
3. `#screen-register`
4. `#screen-forgot` — password reset request
5. `#screen-onboarding` — multi-step choice grid (level / terrain / distance preference)
6. `#screen-account` — profile settings, physical data, Garmin connection, danger zone

Main app (after auth, persistent nav, see `layouts.md`), 4 tabs via `navigateTo('<page>')`:
1. `#page-home` — map + dashboard/generate-config split (see `layouts.md`) — **default/landing
   tab after login**
2. `#page-generate` — route generation config form (distance, elevation, terrain, start point)
   → triggers `#results-panel` slide-in (see `layouts.md` → Results panel shell, and
   `components.md` → `.rp-card`) — **this is the other KEY screen for this redesign pass**
3. `#page-routes` — "Mes parcours": saved routes list (uses `.stat-box` / `.action-btn`, see
   `components.md`)
4. `#page-explorer` — public/community routes feed (uses `.trail-card` / `.community-card`, see
   `components.md`)

## Priority for THIS design pass
Per the brief: (1) the **landing page** (`index.html`), and (2) the **route result / map view
with stat cards** — i.e. `#page-generate` → `#results-panel` → `.rp-card` list, alongside the
map. Other screens (auth, account, explorer, saved routes) are lower priority / later passes.
