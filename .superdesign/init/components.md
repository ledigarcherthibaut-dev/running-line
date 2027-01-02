# Components — Running Line

No component framework (vanilla HTML/CSS, JS via template-literal strings in `app.js`). These
are the shared UI primitives, grouped by file.

## Buttons (`running_line/styles.css`)

```css
.btn-primary {
  width: 100%; padding: 16px;
  background: var(--accent); border: none;
  border-radius: var(--r-lg); color: #000000;
  font-family: 'Anton', sans-serif; font-weight: 400; font-size: 15px;
  min-height: 52px; letter-spacing: .04em; text-transform: uppercase;
  transition: all .15s; position: relative; overflow: hidden;
}
.btn-primary:hover { background: #D8E95A; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(240,251,107,.4); }
.btn-primary:active { transform: scale(.97); }
.btn-primary:disabled { background: var(--surface3); color: var(--text3); cursor: not-allowed; box-shadow: none; transform: none; }

.btn-secondary {
  width: 100%; padding: 14px;
  background: transparent; border: 1.5px solid var(--border3);
  border-radius: var(--r-lg); color: var(--text);
  font-family: 'Anton', sans-serif; font-weight: 400; font-size: 14px;
  min-height: 48px; transition: all .15s; margin-top: 10px;
  letter-spacing: .04em; text-transform: uppercase;
}
.btn-secondary:hover { border-color: var(--text); color: var(--text); background: var(--surface2); }

.link-btn {
  background: none; border: none; color: var(--text);
  font-size: 13px; font-weight: 500; padding: 0; text-decoration: underline;
  text-underline-offset: 2px;
}
```
Both main buttons are ALL-CAPS Anton with heavy letter-spacing — a strong, consistent voice
worth keeping in the redesign.

## Choice / selection grid (onboarding, preferences)
```css
.choice-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 22px; }
.choice-grid.cols3 { grid-template-columns: 1fr 1fr 1fr; }
.choice-btn {
  background: var(--surface2); border: 1.5px solid var(--border);
  border-radius: var(--r-lg); padding: 16px 10px;
  text-align: center; color: var(--text); transition: all .2s;
}
.choice-btn:hover { border-color: var(--border2); background: var(--surface3); }
.choice-btn.selected { border-color: var(--on-accent); background: var(--accent); }
.choice-btn .c-icon { font-size: 26px; display: block; margin-bottom: 7px; }   /* currently an EMOJI */
.choice-btn .c-label { font-size: 12px; color: var(--text2); font-weight: 500; line-height: 1.4; }
.choice-btn.selected .c-label { color: var(--text); font-weight: 600; }
```
`.c-icon` currently renders a plain emoji (🌱🏃⚡🛣️🌿🏔️🎲) per choice — a candidate to replace
with the new flat line-art icon set.

## Route result card (`.rp-card`) — KEY COMPONENT for this redesign pass
Generated dynamically in `app.js` (`populateResultsPanel()`), styled in `styles.css` lines
100–155. This is the primary "route result" card shown after generating routes: name, terrain
badge, 4 stat tiles (km / D+ / max alt / min alt), a canvas-drawn elevation profile line, and
action buttons (Center, Save, GPX export, send to Garmin).

```css
.rp-header { display:flex; align-items:center; gap:10px; padding:16px; border-bottom:1px solid var(--border); }
.rp-back-btn { width:34px;height:34px;border-radius:var(--r-sm);border:1px solid var(--border2);background:var(--surface2);color:var(--text2);display:flex;align-items:center;justify-content:center; }
.rp-back-btn:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-dim); }
.rp-title { font-family: 'Anton', sans-serif; font-weight: 400; font-size: 17px; letter-spacing: -.4px; }
.rp-subtitle { font-size: 11px; color: var(--text3); margin-top: 2px; font-family: 'Roboto Mono', monospace; }
.rp-body { flex: 1; overflow-y: auto; padding: 14px 16px; }
.rp-cards { display: flex; flex-direction: column; gap: 10px; }
.rp-card {
  background: var(--surface); border: 1.5px solid var(--border);
  border-radius: var(--r-lg); padding: 13px; cursor: pointer; transition: all .2s; position: relative;
}
.rp-card:hover { border-color: var(--border2); background: var(--surface3); }
.rp-card.selected { border-color: var(--rc-color, var(--accent)); background: var(--surface3); }
.rp-card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.rp-card-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--rc-color); flex-shrink: 0; }
.rp-card-name { font-family: 'Anton', sans-serif; font-weight: 400; font-size: 14px; letter-spacing: -.3px; flex: 1; }
.rp-stats { display: flex; gap: 6px; margin-bottom: 10px; }
.rp-stat { /* one of 4 tiles: km / D+ / alt max / alt min */ flex:1; background:var(--surface2); border-radius:var(--r-xs); padding:6px; text-align:center; }
.rp-stat-val { font-family: 'Roboto Mono', monospace; font-size: 13px; font-weight: 500; }
.rp-stat-lbl { font-size: 8px; color: var(--text3); text-transform: uppercase; letter-spacing: .06em; margin-top: 2px; }
.rp-elev { height: 36px; width: 100%; margin-bottom: 10px; border-radius: 4px; overflow: hidden; } /* <canvas> elevation line, see drawElev() in app.js */
.rp-actions { display: flex; gap: 5px; flex-wrap: wrap; }
.rp-btn {
  flex: 1; min-width: 70px; padding: 8px 6px; border-radius: var(--r-xs);
  border: 1px solid var(--border); background: var(--surface2);
  color: var(--text2); font-size: 10px; font-weight: 600;
  display: flex; align-items: center; justify-content: center; gap: 4px;
}
.rp-btn:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-dim); }
.rp-btn.save { background: var(--accent-dim); border-color: rgba(240,251,107,.5); color: var(--accent); }
.rp-btn.garmin { background: var(--sky-dim); border-color: rgba(96,184,245,.3); color: var(--sky); }
```

Generated markup for one card (`app.js`, `populateResultsPanel()`):
```html
<div class="rp-card selected" style="--rc-color:#F0FB6B">
  <div class="rp-card-head">
    <div class="rp-card-dot" style="background:#F0FB6B"></div>
    <div class="rp-card-name">Boucle de la Crête</div>
    <span style="font-family:'Roboto Mono',monospace;font-size:9px;padding:2px 6px;border-radius:var(--r-full);border:1px solid var(--border2);color:var(--text3)">Trail pur</span>
  </div>
  <div class="rp-stats">
    <div class="rp-stat"><div class="rp-stat-val">10.4</div><div class="rp-stat-lbl">km</div></div>
    <div class="rp-stat"><div class="rp-stat-val" style="color:#F0FB6B">+182</div><div class="rp-stat-lbl">D+ m</div></div>
    <div class="rp-stat"><div class="rp-stat-val">612</div><div class="rp-stat-lbl">max</div></div>
    <div class="rp-stat"><div class="rp-stat-val">430</div><div class="rp-stat-lbl">min</div></div>
  </div>
  <div class="rp-elev"><canvas id="rp-elev-0" style="width:100%;height:36px"></canvas></div>
  <div class="rp-actions">
    <button class="rp-btn"><svg .../>Centrer</button>
    <button class="rp-btn save"><svg .../>Sauvegarder</button>
    <button class="rp-btn"><svg .../>GPX</button>
    <button class="rp-btn garmin"><svg .../>Garmin</button>
  </div>
</div>
```
Icons in `.rp-actions` are inline SVG (stroke-based, 12×12, `stroke-width:2.5`) — NOT from the
campus 3D pack. These are fine/keep-the-style.

## Generic stat box (used on home feed / saved-route previews — simpler sibling of `.rp-stat`)
```css
.stats-row { display: flex; gap: 5px; margin-bottom: 7px; }
.stat-box { flex: 1; background: var(--surface); border-radius: var(--r-xs); padding: 6px; text-align: center; border: 1px solid var(--border); }
.stat-val { font-family: 'Roboto Mono', monospace; font-size: 12px; font-weight: 500; }
.stat-label { font-size: 8px; color: var(--text3); margin-top: 1px; text-transform: uppercase; letter-spacing: .06em; }
.elevation-bar { height: 32px; width: 100%; margin-bottom: 7px; border-radius: 4px; overflow: hidden; } /* canvas elevation line, smaller variant */
.result-actions { display: flex; gap: 4px; }
.action-btn { flex: 1; padding: 7px 4px; border-radius: var(--r-xs); border: 1px solid var(--border); background: var(--surface); color: var(--text2); font-size: 10px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 3px; min-height: 34px; }
.action-btn.primary { background: var(--accent-dim); border-color: rgba(240,251,107,.45); color: var(--accent); }
.action-btn.garmin { background: var(--sky-dim); border-color: rgba(103,212,255,.25); color: var(--sky); }
```
Note: `.action-btn` buttons in `app.js` currently use EMOJI labels (e.g. `📲 Envoyer vers
Garmin`) instead of inline SVG like `.rp-btn` does — inconsistent, worth unifying.

## Badges (feasibility/quality indicator on a generated route)
```css
.result-badges { display: flex; gap: 3px; flex-wrap: wrap; margin-bottom: 8px; }
.badge { font-family: 'Roboto Mono', monospace; font-size: 9px; padding: 2px 6px; border-radius: var(--r-full); border: 1px solid var(--border2); color: var(--text3); }
.badge.good { background: var(--accent-dim); border-color: rgba(240,251,107,.45); color: var(--accent); }
.badge.warn { background: rgba(255,209,102,.08); border-color: rgba(255,209,102,.25); color: var(--fav); }
.badge.bad { background: rgba(255,107,107,.08); border-color: rgba(255,107,107,.25); color: var(--danger); }
```
This is the closest existing thing to "Komoot-style route badges" — currently only a
good/warn/bad traffic-light semantic, not a terrain/difficulty badge system. A real
terrain/difficulty badge system (à la Komoot/AllTrails) is a gap to design.

## Explorer / community cards (public routes feed)
```css
.trail-card { background: var(--surface2); border: 1px solid var(--border); border-radius: var(--r-md); padding: 12px 14px; margin-bottom: 8px; cursor: pointer; display: flex; align-items: center; gap: 10px; }
.trail-card.active-trail { border-color: var(--accent); background: var(--accent-dim); }
.trail-card-icon { width: 36px; height: 36px; border-radius: var(--r-sm); background: var(--surface3); display: flex; align-items: center; justify-content: center; font-size: 18px; } /* emoji icon */
.trail-card-name { font-family: 'Anton', sans-serif; font-weight: 400; font-size: 12px; }
.trail-card-meta { font-family: 'Roboto Mono', monospace; font-size: 10px; color: var(--text3); }

.community-card { background: var(--surface2); border: 1px solid var(--border); border-radius: var(--r-md); padding: 13px; margin-bottom: 8px; }
.cc-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.cc-avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--accent); display: flex; align-items: center; justify-content: center; font-family: 'Anton', sans-serif; font-size: 11px; text-transform: uppercase; } /* initial letter, no photo */
.cc-name { font-family: 'Anton', sans-serif; font-size: 12px; }
.cc-user { font-size: 10px; color: var(--text3); font-family: 'Roboto Mono', monospace; }
.cc-stat { font-family: 'Roboto Mono', monospace; font-size: 10px; color: var(--text2); background: var(--surface); padding: 2px 7px; border-radius: 4px; border: 1px solid var(--border); }
.rating-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
.star.filled { color: var(--fav); }
.star.empty { color: var(--border2); }
```

## Filter tabs (pill-style)
```css
.filter-tabs { display: flex; gap: 6px; padding: 12px 22px; overflow-x: auto; }
.filter-tab { padding: 6px 14px; border-radius: var(--r-full); background: var(--surface2); border: 1px solid var(--border); color: var(--text2); font-size: 12px; font-weight: 500; white-space: nowrap; }
.filter-tab.active { background: var(--accent-dim); border-color: rgba(240,251,107,.5); color: var(--accent); }
```

## Account avatar
```css
.account-avatar { width: 72px; height: 72px; border-radius: 50%; background: var(--accent); border: 2px solid rgba(0,0,0,.15); display: flex; align-items: center; justify-content: center; font-family: 'Anton', sans-serif; font-size: 28px; color: var(--text); text-transform: uppercase; }
```
Initial-letter avatar (no photo upload feature today).
