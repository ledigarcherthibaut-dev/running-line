'use strict';

/* ── SÉCURITÉ : échappement HTML ── */
function escapeHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

const SUPABASE_URL  = "https://zkabmvyiiexuxspywqyi.supabase.co";
const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprYWJtdnlpaWV4dXhzcHl3cXlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNTkyMDksImV4cCI6MjA5NTYzNTIwOX0.Kgt9auROJpaHsWdZP4Mgr_MPPQTnYuJ0mlLuDDmM01Q";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
 
/* ══════════════════════════════════════════════════
   ÉTAT GLOBAL
   ══════════════════════════════════════════════════ */
let currentUser    = null;
let userProfile    = null;
let savedRoutes    = [];
let _pendingSave   = null;
let _pendingRate   = null;
let _rateScore     = 0;
let currentTheme   = 'light';
let regThemeChoice = 'light';
let mapInitialized        = false;
let mobileMapInitialized  = false;
let drawMapInitialized    = false;
let explorerMapInitialized = false;
let homeMapInitialized    = false;
let hgTerrain             = 'mixed';
let currentMobilePage     = 'map';
let sheetExpanded         = false;
let currentGenStep        = 1;
let selectedActivity      = 'recovery';
let currentExplorerTab    = 'trails';
let routeFilterCurrent    = 'all';
 
const obChoices = { level: null, terrain: null, dist: null };
 
const drawState = {
  active: false, points: [], layers: [],
  routeLine: null, snapMarkers: [], allCoords: []
};
 
const state = {
  mode: 'distance', terrain: 'mixed',
  userCoords: null, routes: [], selectedRoute: null,
  map: null, mMap: null, drawMap: null, explorerMap: null, homeMap: null,
  routeLayers: [], mRouteLayers: [],
  markerStart: null, markerEnd: null, markerUser: null,
  tileLayer: null, mTileLayer: null, drawTileLayer: null, explorerTileLayer: null, homeTileLayer: null,
  activeOsmTrailId: null
};
 
const MOBILE_PAGES = ['map', 'creer', 'parcours', 'explorer'];
const ROUTE_COLORS = ['#BEA3FE', '#60B8F5', '#FAAEE4'];
const ROUTE_NAMES  = ['Boucle des Crêtes', 'Sentier Sauvage', 'Boucle des Écureuils'];
const delay = ms => new Promise(r => setTimeout(r, ms));
let _allTrails = [];

/* ══════════════════════════════════════════════════
   THÈME
   ══════════════════════════════════════════════════ */
function applyTheme(t) {
  const eff = t === 'auto'
    ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : t;
  document.documentElement.setAttribute('data-theme', eff);
  currentTheme = t;
  localStorage.setItem('rl_theme', t);
  const icons  = { dark: '🌙', auto: '⚡', light: '☀️' };
  const labels = { dark: '🌙 Sombre', auto: '⚡ Auto', light: '☀️ Clair' };
  const tb = document.getElementById('theme-toggle-btn');
  if (tb) tb.textContent = icons[t];
  const cb = document.getElementById('theme-cycle-btn');
  if (cb) cb.textContent = labels[t];
}
function cycleTheme() {
  const o = ['dark', 'auto', 'light'];
  applyTheme(o[(o.indexOf(currentTheme) + 1) % 3]);
  if (currentUser) sb.from('profiles').update({ theme: currentTheme }).eq('id', currentUser.id);
}
function cycleThemeQuick() { cycleTheme(); }
function setTheme(t) {
  regThemeChoice = t;
  ['dark','auto','light'].forEach(v => {
    const b = document.getElementById('theme-choice-' + v);
    if (b) b.classList.toggle('selected', v === t);
  });
  applyTheme(t);
}
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
  if (currentTheme === 'auto') applyTheme('auto');
});
 
/* ══════════════════════════════════════════════════
   NAVIGATION — DESKTOP
   ══════════════════════════════════════════════════ */
function navigateTo(page) {
  // Désactiver toutes les pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.main-nav-btn').forEach(b => b.classList.remove('active'));
 
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');
 
  const navBtn = document.querySelector(`.main-nav-btn[data-page="${page}"]`);
  if (navBtn) navBtn.classList.add('active');
 
  // Actions spécifiques selon page
  if (page === 'generate') {
    if (!mapInitialized) { initMap(); mapInitialized = true; }
    else if (state.map) setTimeout(() => state.map.invalidateSize(), 100);
    resetGenSteps();
  }
  if (page === 'draw') {
    if (!drawMapInitialized) { initDrawMap(); drawMapInitialized = true; }
    else if (state.drawMap) setTimeout(() => state.drawMap.invalidateSize(), 100);
  }
  if (page === 'explorer') {
    if (!explorerMapInitialized) { initExplorerMap(); explorerMapInitialized = true; }
    else if (state.explorerMap) setTimeout(() => state.explorerMap.invalidateSize(), 100);
  }
  if (page === 'routes') renderSavedList();
  if (page === 'home') {
    if (!homeMapInitialized) { initHomeMap(); homeMapInitialized = true; }
    else if (state.homeMap) setTimeout(() => state.homeMap.invalidateSize(), 100);
    renderHomeRecent();
  }
}
 
/* ══════════════════════════════════════════════════
   SCREENS AUTH
   ══════════════════════════════════════════════════ */
function showScreen(id) {
  if (id === 'screen-account') populateAccountScreen();
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.getElementById('app').classList.remove('active');
  const mp = document.getElementById('mobile-pages');
  if (mp) mp.classList.add('hidden');
  const mn = document.getElementById('mobile-nav');
  if (mn) mn.style.display = 'none';
  const mpb = document.getElementById('mobile-profile-btn');
  if (mpb) mpb.style.display = 'none';
}
 
function showApp() {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const boot = document.getElementById('screen-boot');
  if (boot) boot.style.display = 'none';
 
  if (isMobile()) {
    document.getElementById('app').classList.remove('active');
    const mp = document.getElementById('mobile-pages');
    mp.classList.remove('hidden');
    const mn = document.getElementById('mobile-nav');
    mn.style.display = 'flex';
    if (!mobileMapInitialized) { initMobileMap(); mobileMapInitialized = true; }
    mobileNav('map');
    // Afficher le bouton profil mobile
    const mpb = document.getElementById('mobile-profile-btn');
    if (mpb) mpb.style.display = 'flex';
  } else {
    const mp = document.getElementById('mobile-pages');
    if (mp) mp.classList.add('hidden');
    const mn = document.getElementById('mobile-nav');
    if (mn) mn.style.display = 'none';
    document.getElementById('app').classList.add('active');
    // Init la carte generate par défaut
    if (!mapInitialized) { initMap(); mapInitialized = true; }
    navigateTo('home');
  }
}
 
function backToApp() { showApp(); }
 
/* ══════════════════════════════════════════════════
   AUTH
   ══════════════════════════════════════════════════ */
function setFormLoading(id, v) {
  const b = document.getElementById(id);
  if (!b) return;
  b.disabled = v;
  b.classList.toggle('loading', v);
}
function setFormError(id, m) {
  const e = document.getElementById(id);
  if (e) e.textContent = m;
}
/* Traduit les messages d'erreur bruts de Supabase (auth ou base de données,
   toujours en anglais) en français pour rester cohérent avec le reste de
   l'interface — retombe sur un message générique pour les cas non prévus. */
function toFrenchError(message) {
  if (!message) return '';
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials'))        return 'Email ou mot de passe incorrect.';
  if (m.includes('user already registered'))          return 'Un compte existe déjà avec cet email.';
  if (m.includes('email not confirmed'))               return 'Confirme ton email avant de te connecter.';
  if (m.includes('password should be at least'))       return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (m.includes('unable to validate email'))          return 'Adresse email invalide.';
  if (m.includes('email rate limit') || m.includes('for security purposes')) return 'Trop de tentatives — réessaie dans quelques instants.';
  if (m.includes('network') || m.includes('fetch'))    return 'Connexion impossible — vérifie ta connexion internet.';
  return 'Une erreur est survenue. Réessaie dans un instant.';
}
 
async function doLogin() {
  setFormError('login-error', '');
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  if (!email || !pass) { setFormError('login-error', 'Email et mot de passe requis.'); return; }
  setFormLoading('login-btn', true);
  const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
  setFormLoading('login-btn', false);
  if (error) { setFormError('login-error', toFrenchError(error.message)); return; }
  currentUser = data.user;
  await loadProfile();
}
 
async function doRegister() {
  setFormError('reg-error', '');
  const name  = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const pass  = document.getElementById('reg-pass').value;
  if (!email || pass.length < 6) { setFormError('reg-error', 'Email valide et mot de passe 6 car. min.'); return; }
  setFormLoading('reg-btn', true);
  const { data, error } = await sb.auth.signUp({ email, password: pass, options: { data: { name } } });
  setFormLoading('reg-btn', false);
  if (error) { setFormError('reg-error', toFrenchError(error.message)); return; }
  currentUser = data.user;
  showScreen('screen-onboarding');
}
 
async function doForgot() {
  setFormError('forgot-error', '');
  const email = document.getElementById('forgot-email').value.trim();
  if (!email) { setFormError('forgot-error', 'Entre ton email.'); return; }
  setFormLoading('forgot-btn', true);
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });
  setFormLoading('forgot-btn', false);
  if (error) { setFormError('forgot-error', toFrenchError(error.message)); return; }
  showToast('📧 Email envoyé !');
  setTimeout(() => showScreen('screen-login'), 2000);
}
 
async function doLogout() {
  await sb.auth.signOut();
  currentUser = null; userProfile = null; savedRoutes = [];
  showScreen('screen-login');
  showToast('Déconnecté');
}
 
async function doUpdatePassword() {
  const np = document.getElementById('new-pass-input').value;
  if (np.length < 6) { showToast('Mot de passe trop court', true); return; }
  const { error } = await sb.auth.updateUser({ password: np });
  if (error) { showToast('Erreur : ' + toFrenchError(error.message), true); return; }
  showToast('✓ Mot de passe mis à jour');
  document.getElementById('new-pass-input').value = '';
}
 
/* ══════════════════════════════════════════════════
   PROFIL
   ══════════════════════════════════════════════════ */
async function loadProfile() {
  if (!currentUser) return;
  const { data } = await sb.from('profiles').select('*').eq('id', currentUser.id).single();
 
  if (data && data.level) {
    userProfile = data;
    if (data.theme) applyTheme(data.theme);
    if (data.preferred_terrain && data.preferred_terrain !== 'any') setTerrain(data.preferred_terrain);
    const distInputs = ['input-distance', 'm-input-distance'];
    if (data.preferred_dist) distInputs.forEach(id => {
      const el = document.getElementById(id); if (el) el.value = data.preferred_dist;
    });
    await fetchSavedRoutes();
    showApp();
  } else if (data && !data.level) {
    userProfile = data;
    if (data.theme) applyTheme(data.theme);
    showScreen('screen-onboarding');
  } else {
    showScreen('screen-onboarding');
  }
  updateUserBtn();
}
 
async function saveProfile(level, terrain, dist, name) {
  if (!currentUser) return;
  const rec = {
    id: currentUser.id,
    name: name || currentUser.email.split('@')[0],
    level, preferred_terrain: terrain,
    preferred_dist: parseInt(dist) || 15,
    theme: regThemeChoice,
    updated_at: new Date().toISOString()
  };
  await sb.from('profiles').upsert(rec);
  userProfile = rec;
}
 
function updateUserBtn() {
  const initial = userProfile?.name?.[0]?.toUpperCase() || currentUser?.email?.[0]?.toUpperCase() || '?';
  const btn = document.getElementById('user-btn');
  if (btn) { btn.textContent = initial; btn.classList.add('active'); }
  const hn = document.getElementById('hero-name');
  if (hn) hn.textContent = userProfile?.name || currentUser?.email?.split('@')[0] || 'Coureur';
  const mpb = document.getElementById('mobile-profile-btn');
  if (mpb) {
    mpb.textContent = initial;
    mpb.style.display = isMobile() ? 'flex' : 'none';
    mpb.title = userProfile?.name || currentUser?.email || '';
  }
}
 
function populateAccountScreen() {
  if (!currentUser || !userProfile) return;
  document.getElementById('account-avatar').textContent = userProfile.name?.[0]?.toUpperCase() || '?';
  document.getElementById('account-name').textContent  = userProfile.name || '—';
  document.getElementById('account-email').textContent = currentUser.email;
  const vmaI = document.getElementById('acc-vma-input');
  const fcI  = document.getElementById('acc-fcmax-input');
  if (vmaI)  vmaI.value  = userProfile.vma    || '';
  if (fcI)   fcI.value   = userProfile.fc_max || '';
  document.getElementById('account-count').textContent = savedRoutes.length + ' parcours';
  refreshGarminStatus();
  // Mark active preference buttons
  ['level', 'terrain'].forEach(pref => {
    const val = pref === 'level' ? userProfile.level : userProfile.preferred_terrain;
    const group = document.getElementById('acc-' + pref + '-choices');
    if (!group) return;
    group.querySelectorAll('.choice-btn').forEach(b => b.classList.toggle('selected', b.dataset.val === val));
  });
  applyTheme(currentTheme);
}

async function savePhysicalData() {
  if (!currentUser || !userProfile) return;
  const vmaInput = document.getElementById('acc-vma-input');
  const fcInput  = document.getElementById('acc-fcmax-input');
  const vmaRaw   = vmaInput?.value;
  const fcRaw    = fcInput?.value;
  const vma      = vmaRaw ? parseFloat(vmaRaw) : null;
  const fcMax    = fcRaw  ? parseInt(fcRaw)    : null;
  if (vma !== null && (isNaN(vma) || vma < 5 || vma > 30)) {
    showToast('VMA invalide — entre 5 et 30 km/h', true);
    vmaInput.value = userProfile.vma || '';
    return;
  }
  if (fcMax !== null && (isNaN(fcMax) || fcMax < 100 || fcMax > 230)) {
    showToast('FC max invalide — entre 100 et 230 bpm', true);
    fcInput.value = userProfile.fc_max || '';
    return;
  }
  const rec = { ...userProfile, id: currentUser.id, vma, fc_max: fcMax, updated_at: new Date().toISOString() };
  const { error } = await sb.from('profiles').upsert(rec);
  if (!error) { userProfile = rec; showToast('Données physiques enregistrées'); }
  else showToast('Erreur lors de la sauvegarde', true);
}

let _accPrefs = {};
function accSelectPref(pref, val, btn) {
  _accPrefs[pref] = val;
  const group = btn.closest('.ob-choices');
  if (group) group.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  // Save immediately
  const level   = _accPrefs.level   || userProfile?.level;
  const terrain = _accPrefs.terrain || userProfile?.preferred_terrain;
  saveProfile(level, terrain, userProfile?.preferred_dist || 15, userProfile?.name || '')
    .then(() => { showToast('Préférences mises à jour'); if (terrain) setTerrain(terrain); })
    .catch(() => showToast('Erreur lors de la sauvegarde', true));
}
 
/* ══════════════════════════════════════════════════
   HOME STATS
   ══════════════════════════════════════════════════ */
function updateHomeStats() {
  const emptyState = document.getElementById('home-empty-state');
  const statsGrid  = document.getElementById('home-stats-grid');
  if (emptyState && statsGrid) {
    const isEmpty = savedRoutes.length === 0;
    emptyState.style.display = isEmpty ? 'block' : 'none';
    statsGrid.style.display  = isEmpty ? 'none'  : 'grid';
  }
  if (savedRoutes.length === 0) return;

  const km   = savedRoutes.reduce((s, r) => s + (r.distKm || 0), 0);
  const dp   = savedRoutes.reduce((s, r) => s + (r.elevation?.totalAscent || 0), 0);
  const favs = savedRoutes.filter(r => r.isFav).length;

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
  setVal('stat-km',     km.toFixed(0) + ' <span>km</span>');
  setVal('stat-dp',     dp.toFixed(0) + ' <span>m</span>');
  setVal('stat-routes', savedRoutes.length.toString());
  setVal('stat-favs',   favs.toString());
}
 
function renderHomeRecent() {
  const container = document.getElementById('home-recent-routes');
  const section   = document.getElementById('home-recent-section');
  if (!container || !section) return;
 
  const recent = savedRoutes.slice(0, 3);
  if (!recent.length) { section.style.display = 'none'; return; }
  section.style.display = 'block';
 
  container.innerHTML = recent.map(r => {
    const color = r.color || ROUTE_COLORS[0];
    const routeSvg = buildRoutePreviewSVG(r.coords, color);
    return `<div class="route-card-home" onclick="loadSavedRoute('${r.id}')">
      <div class="rch-map" style="height:100px;background:#080d12;position:relative;overflow:hidden">
        <div style="position:absolute;inset:0">${buildSatelliteTileBackground(r.coords)}</div>
        <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,.42) 0%,rgba(0,0,0,.05) 55%,rgba(0,0,0,.42) 100%)"></div>
        <div style="position:absolute;inset:0">${routeSvg}</div>
        <div style="position:absolute;top:0;left:0;right:0;height:3px;background:${color}"></div>
      </div>
      <div class="rch-body">
        <div class="rch-name">${escapeHtml(r.name)}</div>
        <div class="rch-meta">
          <span class="rch-stat">📏 ${r.distKm?.toFixed(1)} km</span>
          <span class="rch-stat">⛰ D+${r.elevation?.totalAscent || 0}m</span>
          <span class="rch-stat">🌿 ${r.terrain || 'mixte'}</span>
        </div>
      </div>
    </div>`;
  }).join('');
}
 
/* Quick generate depuis home */
function quickGenerate(type, km) {
  navigateTo('generate');
  setTimeout(() => {
    // Prérégler distance
    const distEl = document.getElementById('input-distance');
    const mcVal  = document.getElementById('mc-dist-val');
    if (distEl) distEl.value = km;
    if (mcVal)  mcVal.textContent = km;
    // Prérégler terrain selon type
    if (type === 'trail') setTerrain('trail');
    else if (type === 'road') setTerrain('road');
    else if (type === 'recovery' || type === 'endurance') setTerrain('mixed');
  }, 100);
}
 
/* ══════════════════════════════════════════════════
   ONBOARDING
   ══════════════════════════════════════════════════ */
function selectChoice(g, v, btn) {
  obChoices[g] = v;
  btn.parentElement.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}
function updateDots(s) {
  document.querySelectorAll('#ob-dots .dot').forEach((d, i) => d.classList.toggle('active', i < s));
}
const OB_STEPS_TOTAL = 4;
function obNext(s) {
  const k = s === 1 ? 'level' : s === 2 ? 'terrain' : 'dist';
  if (!obChoices[k]) { showToast('Fais un choix', true); return; }
  document.getElementById('ob-step-' + s).classList.remove('active');
  document.getElementById('ob-step-' + (s + 1)).classList.add('active');
  updateDots(s + 1);
  if (s === 3) obSaveProfileSoFar();
}
function obPrev(s) {
  document.getElementById('ob-step-' + s).classList.remove('active');
  document.getElementById('ob-step-' + (s - 1)).classList.add('active');
  updateDots(s - 1);
}
function obSkip(s) {
  if (s === 1 && !obChoices.level)   { obChoices.level   = 'intermediate'; showToast('Niveau réglé sur Intermédiaire — modifiable dans Mon compte'); }
  if (s === 2 && !obChoices.terrain) { obChoices.terrain = 'mixed';        showToast('Terrain réglé sur Mixte — modifiable dans Mon compte'); }
  if (s === 3 && !obChoices.dist)    { obChoices.dist    = '10';           showToast('Distance réglée sur 10 km — modifiable dans Mon compte'); }
  if (s < OB_STEPS_TOTAL) {
    document.getElementById('ob-step-' + s).classList.remove('active');
    document.getElementById('ob-step-' + (s + 1)).classList.add('active');
    updateDots(s + 1);
    if (s === 3) obSaveProfileSoFar();
  } else {
    finishOnboarding();
  }
}
/* Sauvegarde le profil dès la fin des 3 premières étapes, pour que le
   profil existe déjà si l'utilisateur part se connecter à Garmin (étape 4)
   et revient via une redirection OAuth en plein milieu de l'onboarding. */
async function obSaveProfileSoFar() {
  if (!obChoices.level)   obChoices.level   = 'intermediate';
  if (!obChoices.terrain) obChoices.terrain = 'mixed';
  if (!obChoices.dist)    obChoices.dist    = '10';
  const name = currentUser?.user_metadata?.name || document.getElementById('reg-name')?.value?.trim() || '';
  await saveProfile(obChoices.level, obChoices.terrain, obChoices.dist, name);
  if (obChoices.terrain !== 'any') setTerrain(obChoices.terrain);
  ['input-distance', 'm-input-distance'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = obChoices.dist;
  });
}
async function obConnectGarmin() {
  await obSaveProfileSoFar();
  await garminConnect();
}
async function finishOnboarding() {
  await obSaveProfileSoFar();
  await fetchSavedRoutes();
  showApp();
  updateUserBtn();
  showToast('Bienvenue, ' + (userProfile.name || 'Coureur') + ' ! 🎉');
}
 
/* ══════════════════════════════════════════════════
   BOOT
   ══════════════════════════════════════════════════ */
async function boot() {
  // Fenêtre popup du flow de connexion Garmin lancé depuis "Envoyer vers
  // Garmin" (hash dédié posé par le Worker, voir handleStart/handleCallback) :
  // on informe la fenêtre d'origine du résultat puis on se referme, sans
  // jamais afficher l'app dans le popup.
  const popupHash = window.location.hash;
  if (popupHash === '#garmin-connected-popup' || popupHash === '#garmin-error-popup') {
    const success = popupHash === '#garmin-connected-popup';
    try { localStorage.setItem('rl_garmin_oauth_result', JSON.stringify({ success, ts: Date.now() })); } catch (e) {}
    try { window.opener && window.opener.postMessage({ type: 'garmin-oauth-result', success }, window.location.origin); } catch (e) {}
    window.close();
    // Si le navigateur refuse de fermer la fenêtre (rare), laisse un message
    // clair plutôt que de charger toute l'app dans le popup.
    setTimeout(() => {
      document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font:15px system-ui;text-align:center;padding:20px">' +
        (success ? 'Compte Garmin connecté ✓<br>Tu peux fermer cette fenêtre.' : 'Échec de la connexion Garmin.<br>Tu peux fermer cette fenêtre.') +
        '</div>';
    }, 300);
    return;
  }

  applyTheme(localStorage.getItem('rl_theme') || 'light');
  const bootEl = document.getElementById('screen-boot');
  bootEl.style.display = 'flex';

  // Reset mot de passe via lien email
  const hash = window.location.hash;
  if (hash.includes('access_token') && hash.includes('type=recovery')) {
    const { data } = await sb.auth.getSession();
    bootEl.style.display = 'none';
    if (data.session) { currentUser = data.session.user; showScreen('screen-account'); showToast('Entre ton nouveau mot de passe'); }
    else showScreen('screen-login');
    return;
  }
 
  const { data: { session } } = await sb.auth.getSession();
  bootEl.style.display = 'none';

  if (session?.user) {
    currentUser = session.user;
    await loadProfile();
    if (hash === '#garmin-connected') {
      showToast('Compte Garmin connecté ! 🎉');
      history.replaceState(null, '', location.pathname);
    } else if (hash === '#garmin-error') {
      showToast('Échec de la connexion à Garmin, réessaie', true);
      history.replaceState(null, '', location.pathname);
    }
  } else {
    showScreen('screen-login');
  }
}
 
/* ══════════════════════════════════════════════════
   DB — ROUTES
   ══════════════════════════════════════════════════ */
async function fetchSavedRoutes() {
  if (!currentUser) return;
  const { data } = await sb.from('routes').select('*')
    .eq('user_id', currentUser.id)
    .order('saved_at', { ascending: false });
  if (data) {
    savedRoutes = data.map(r => ({
      id: r.id, name: r.name, isFav: r.is_fav,
      distKm: r.dist_km, elevation: r.elevation,
      terrain: r.terrain, coords: r.coords, isPublic: r.is_public
    }));
    renderSavedList();
    updateHomeStats();
    renderHomeRecent();
  }
}
 
async function saveRouteDB(route, name, isFav, isPublic) {
  if (!currentUser) { showToast('Connecte-toi pour sauvegarder', true); return; }
  const base = {
    user_id: currentUser.id, name, is_fav: !!isFav,
    dist_km: route.distKm,
    elevation: { totalAscent: route.elevation.totalAscent, maxEle: route.elevation.maxEle, minEle: route.elevation.minEle },
    terrain: state.terrain, coords: route.coords
  };
  const full = { ...base, user_name: userProfile?.name || currentUser.email.split('@')[0], is_public: !!isPublic, saved_at: new Date().toISOString() };
  let { error } = await sb.from('routes').insert([full]);
  if (error && (error.message.includes('is_public') || error.message.includes('schema'))) {
    const fb = await sb.from('routes').insert([base]); error = fb.error;
  }
  if (error) { showToast('Erreur : ' + toFrenchError(error.message), true); return; }
  showToast(isFav ? '⭐ "' + name + '" en favori' : '💾 "' + name + '" sauvegardé');
  await fetchSavedRoutes();
}
 
async function toggleFav(id) {
  const r = savedRoutes.find(x => x.id === id); if (!r) return;
  await sb.from('routes').update({ is_fav: !r.isFav }).eq('id', id).eq('user_id', currentUser.id);
  r.isFav = !r.isFav;
  renderSavedList();
  updateHomeStats();
}
 
async function deleteSaved(id) {
  await sb.from('routes').delete().eq('id', id).eq('user_id', currentUser.id);
  showToast('Parcours supprimé');
  await fetchSavedRoutes();
}
 
/* ══════════════════════════════════════════════════
   RATINGS
   ══════════════════════════════════════════════════ */
function openRateModal(routeId, routeName) {
  _pendingRate = { routeId, routeName }; _rateScore = 0;
  document.getElementById('rate-modal-route-name').textContent = routeName;
  document.getElementById('rate-comment').value = '';
  updateRateStars(0);
  document.getElementById('rate-modal').classList.add('show');
}
function setRateStar(v) { _rateScore = v; updateRateStars(v); }
function updateRateStars(v) {
  document.querySelectorAll('.rate-star-big').forEach((s, i) => s.classList.toggle('active', i < v));
}
async function submitRating() {
  if (!_pendingRate || _rateScore === 0) { showToast('Choisis une note', true); return; }
  const comment = document.getElementById('rate-comment').value.trim();
  const { error } = await sb.from('ratings').upsert(
    [{ user_id: currentUser.id, route_id: _pendingRate.routeId, score: _rateScore, comment }],
    { onConflict: 'user_id,route_id' }
  );
  if (error) { showToast('Erreur : ' + toFrenchError(error.message), true); return; }
  showToast('⭐ Note ' + _rateScore + '/5 envoyée !');
  closeModal('rate-modal'); _pendingRate = null; _rateScore = 0;
  loadCommunityRoutes();
}
function renderStars(avg, count, small = false) {
  const full = Math.round(avg), sz = small ? 11 : 13;
  const stars = [1,2,3,4,5].map(i =>
    `<span class="star ${i <= full ? 'filled' : 'empty'}" style="font-size:${sz}px">★</span>`
  ).join('');
  return `<div class="rating-row">
    <div class="stars-display">${stars}</div>
    <span class="rating-avg" style="font-size:${small?9:11}px">${avg > 0 ? avg.toFixed(1) : '—'}</span>
    <span class="rating-count" style="font-size:${small?9:10}px">(${count})</span>
  </div>`;
}
 
/* ══════════════════════════════════════════════════
   SAVE UI
   ══════════════════════════════════════════════════ */
function openSaveModal(idx) {
  _pendingSave = idx;
  const r = state.routes[idx];
  document.getElementById('save-name-input').value = r?.name || '';
  document.getElementById('save-fav-check').checked = false;
  document.getElementById('save-public-check').checked = false;
  document.getElementById('save-modal').classList.add('show');
}
function confirmSave() {
  if (_pendingSave === null) return;
  const r = state.routes[_pendingSave];
  const name     = document.getElementById('save-name-input').value.trim() || r.name;
  const isFav    = document.getElementById('save-fav-check').checked;
  const isPublic = document.getElementById('save-public-check').checked;
  saveRouteDB(r, name, isFav, isPublic);
  closeModal('save-modal'); _pendingSave = null;
}
 
/* ══════════════════════════════════════════════════
   RENDER SAVED LIST
   ══════════════════════════════════════════════════ */
function filterRoutes(filter, btn) {
  routeFilterCurrent = filter;
  document.querySelectorAll('.rf-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderSavedList();
}
 
function renderSavedList() {
  const html = buildSavedHTML(routeFilterCurrent);
  // Desktop grid
  const el  = document.getElementById('saved-list');
  if (el) el.innerHTML = html;
  // Mobile
  const mel = document.getElementById('mobile-saved-list');
  if (mel) mel.innerHTML = html;
}
 
function buildRoutePreviewSVG(coords, color) {
  if (!coords || coords.length < 2) return '';
  const sample = coords.filter((_, i) => i % Math.max(1, Math.floor(coords.length / 60)) === 0);
  const lngs = sample.map(c => c[1]);
  const lats = sample.map(c => c[0]);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const W = 300, H = 90, pad = 14;
  const rng = v => (v === 0 ? 1 : v);
  const sx = (lng) => pad + ((lng - minLng) / rng(maxLng - minLng)) * (W - 2 * pad);
  const sy = (lat) => (H - pad) - ((lat - minLat) / rng(maxLat - minLat)) * (H - 2 * pad);
  const pts = sample.map(c => `${sx(c[1]).toFixed(1)},${sy(c[0]).toFixed(1)}`).join(' ');
  return `<svg width="100%" height="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="glow-${color.replace('#','')}">
        <feGaussianBlur stdDeviation="2" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".3" filter="url(#glow-${color.replace('#','')})"/>
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="1"/>
    <circle cx="${sx(sample[0][1]).toFixed(1)}" cy="${sy(sample[0][0]).toFixed(1)}" r="3.5" fill="${color}" opacity=".9"/>
    <circle cx="${sx(sample[sample.length-1][1]).toFixed(1)}" cy="${sy(sample[sample.length-1][0]).toFixed(1)}" r="3.5" fill="white" stroke="${color}" stroke-width="1.5" opacity=".9"/>
  </svg>`;
}

function buildSatelliteTileBackground(coords) {
  if (!coords || coords.length < 2) return '<div style="position:absolute;inset:0;background:#0a1020"></div>';
  const lats = coords.map(c => c[1]), lngs = coords.map(c => c[0]);
  const cLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const cLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const ext = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
  const zoom = ext > 0.4 ? 11 : ext > 0.15 ? 12 : ext > 0.07 ? 13 : 14;
  const n = Math.pow(2, zoom);
  const tXf = (cLng + 180) / 360 * n;
  const latR = cLat * Math.PI / 180;
  const tYf = (1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2 * n;
  const tX = Math.floor(tXf), tY = Math.floor(tYf);
  const fX = tXf - tX, fY = tYf - tY;
  const mL = -Math.round(256 * (1 + fX));
  const mT = -Math.round(256 * (1 + fY));
  const base = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
  let imgs = '';
  for (let tr = 0; tr < 3; tr++)
    for (let tc = 0; tc < 3; tc++)
      imgs += `<img src="${base}/${zoom}/${tY + tr - 1}/${tX + tc - 1}" style="position:absolute;left:${tc*256}px;top:${tr*256}px;width:256px;height:256px;display:block" loading="lazy"/>`;
  return `<div style="position:absolute;inset:0"><div style="position:absolute;top:50%;left:50%;margin-left:${mL}px;margin-top:${mT}px;width:768px;height:768px;pointer-events:none">${imgs}</div></div>`;
}

function buildSavedHTML(filter = 'all') {
  let routes = savedRoutes;
  if (filter === 'fav')   routes = savedRoutes.filter(r => r.isFav);
  if (filter === 'trail') routes = savedRoutes.filter(r => r.terrain === 'trail');
  if (filter === 'road')  routes = savedRoutes.filter(r => r.terrain === 'road');
  if (filter === 'mixed') routes = savedRoutes.filter(r => r.terrain === 'mixed');

  if (!routes.length) {
    return `<div class="saved-empty">
      <span class="empty-icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="3,17 8,9 12,13 16,6 21,11" stroke-dasharray="3 4"/></svg>
      </span>
      <h3>Aucun parcours ici</h3>
      <p>Génère un parcours et sauvegarde-le pour le retrouver ici.</p>
    </div>`;
  }

  return routes.map(r => {
    const color = r.color || ROUTE_COLORS[0];
    const isPublic = r.isPublic;
    const routeSvg = buildRoutePreviewSVG(r.coords, color);
    return `<div class="saved-card${r.isFav ? ' fav' : ''}">
      <div class="saved-card-map" onclick="loadSavedRoute('${r.id}')" style="height:110px;background:#080d12;position:relative;overflow:hidden;cursor:pointer">
        <div style="position:absolute;inset:0">${buildSatelliteTileBackground(r.coords)}</div>
        <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,.45) 0%,rgba(0,0,0,.05) 52%,rgba(0,0,0,.45) 100%)"></div>
        <div style="position:absolute;inset:0">${routeSvg}</div>
        <div class="saved-card-color-bar" style="position:absolute;top:0;left:0;right:0;height:3px;background:${color}"></div>
        ${r.isFav ? `<div class="saved-card-fav-badge">⭐ Favori</div>` : ''}
        <div style="position:absolute;bottom:7px;left:8px;display:flex;gap:5px;align-items:center">
          <span style="font-family:'Roboto Mono',monospace;font-size:9px;color:rgba(255,255,255,.5);background:rgba(0,0,0,.35);backdrop-filter:blur(6px);border-radius:4px;padding:2px 6px">${r.distKm?.toFixed(1)} km · D+${r.elevation?.totalAscent || 0}m</span>
        </div>
        <button class="saved-card-public-btn ${isPublic ? 'is-public' : ''}"
          onclick="event.stopPropagation();toggleRoutePublic('${r.id}')"
          title="${isPublic ? 'Public — cliquer pour rendre privé' : 'Privé — cliquer pour partager'}">
          ${isPublic
            ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> Public`
            : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Privé`
          }
        </button>
      </div>
      <div class="saved-card-body" style="padding:12px 13px">
        <div class="saved-card-name" style="font-family:'Anton',sans-serif;font-weight:700;font-size:14px;letter-spacing:-.3px;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(r.name)}</div>
        <div class="saved-card-meta" style="font-family:'Roboto Mono',monospace;font-size:10px;color:var(--text3);margin-bottom:10px">${r.terrain || 'mixte'} · sauvegardé</div>
        <div class="saved-card-actions" style="display:flex;gap:5px">
          <button class="sc-btn ${r.isFav ? 'fav' : ''}" onclick="event.stopPropagation();toggleFav('${r.id}')" title="${r.isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="${r.isFav ? 'var(--fav)' : 'none'}" stroke="${r.isFav ? 'var(--fav)' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button class="sc-btn" data-rid="${r.id}" data-rname="${escapeHtml(r.name)}" onclick="event.stopPropagation();openRateModal(this.dataset.rid,this.dataset.rname)" title="Noter" aria-label="Noter ce parcours">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8.56 2.75c4.37 6.03 6.02 9.42 8.03 17.72m2.54-15.38c-3.72 4.35-8.94 5.66-16.88 5.85m19.5 1.9c-3.5-.93-6.63-.82-8.94 0-2.58.92-5.01 2.86-7.44 6.32"/></svg>
          </button>
          <button class="sc-btn" style="${isPublic ? 'background:var(--accent);color:var(--on-accent);border-color:rgba(0,0,0,.2)' : ''}"
            onclick="event.stopPropagation();shareRouteCommunity('${r.id}')" title="${isPublic ? 'Partagé — retirer de la communauté' : 'Partager à la communauté'}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          </button>
          <button class="sc-btn" onclick="event.stopPropagation();downloadGPX(savedRoutes.find(x=>x.id==='${r.id}'))" title="Télécharger GPX" aria-label="Télécharger GPX">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          </button>
          <button class="sc-btn" onclick="event.stopPropagation();sendToGarmin(savedRoutes.find(x=>x.id==='${r.id}'))" title="Envoyer vers Garmin" aria-label="Envoyer vers Garmin">
            <img src="assets/icons/garmin-logo-tight.png" alt="" class="garmin-icon" width="14" height="14">
          </button>
          <button class="sc-btn" onclick="event.stopPropagation();shareRoute(savedRoutes.find(x=>x.id==='${r.id}'))" title="Partager" aria-label="Partager ce parcours">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
          <button class="sc-btn" onclick="event.stopPropagation();if(confirm('Supprimer ce parcours ?'))deleteSaved('${r.id}')" title="Supprimer" aria-label="Supprimer ce parcours" style="color:var(--danger)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}
 
function loadSavedRoute(id) {
  const r = savedRoutes.find(x => x.id === id); if (!r) return;
  clearRoutes();
  const route = {
    coords: r.coords, distKm: r.distKm,
    elevation: { ...r.elevation, elevations: r.coords.map(c => c[2] || 0) },
    name: r.name
  };
  state.routes = [route];
  displayRoute(route, 0);
  selectRoute(0);
  if (isMobile()) { renderPills([route]); mobileNav('map'); }
  else navigateTo('generate');
}
 
/* ══════════════════════════════════════════════════
   COMMUNITY ROUTES
   ══════════════════════════════════════════════════ */
async function loadCommunityRoutes() {
  const targets = [
    document.getElementById('community-routes-list'),
    document.getElementById('mobile-community-list')
  ].filter(Boolean);
 
  const loading = `<div style="text-align:center;padding:20px;font-family:'Roboto Mono',monospace;font-size:11px;color:var(--text3)">⏳ Chargement…</div>`;
  targets.forEach(t => t.innerHTML = loading);
 
  try {
    let { data: routes, error } = await sb.from('routes')
      .select('id,name,dist_km,elevation,terrain,coords,user_name,saved_at')
      .eq('is_public', true)
      .order('saved_at', { ascending: false })
      .limit(20);
 
    if (error && (error.message.includes('is_public') || error.message.includes('schema'))) {
      const msg = `<div style="padding:14px;font-size:11px;color:var(--text3)">Migration SQL requise pour les parcours communautaires.</div>`;
      targets.forEach(t => t.innerHTML = msg); return;
    }
    if (error) throw error;
 
    if (!routes?.length) {
      const msg = `<div style="text-align:center;padding:20px;font-size:13px;color:var(--text3)">Aucun parcours partagé.<br>Sois le premier ! 🌍</div>`;
      targets.forEach(t => t.innerHTML = msg); return;
    }
 
    const ids = routes.map(r => r.id);
    const { data: allRatings } = await sb.from('ratings').select('route_id,score').in('route_id', ids);
    const rMap = {};
    (allRatings || []).forEach(r => {
      if (!rMap[r.route_id]) rMap[r.route_id] = [];
      rMap[r.route_id].push(r.score);
    });
 
    const html = routes.map(r => {
      const sc = rMap[r.id] || [];
      const avg = sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length * 10) / 10 : 0;
      const initial = (r.user_name || 'A')[0].toUpperCase();
      return `<div class="community-card" onclick="loadCommunityRoute('${r.id}')">
        <div class="cc-header">
          <div class="cc-avatar">${initial}</div>
          <div class="cc-name">${escapeHtml(r.name)}</div>
          <div class="cc-user">${escapeHtml(r.user_name || 'Anonyme')}</div>
        </div>
        <div class="cc-meta">
          <span class="cc-stat">${(r.dist_km || 0).toFixed(1)} km</span>
          <span class="cc-stat">D+ ${r.elevation?.totalAscent || 0}m</span>
          <span class="cc-stat">${r.terrain || 'mixte'}</span>
        </div>
        ${renderStars(avg, sc.length, true)}
        <button data-rid="${r.id}" data-rname="${escapeHtml(r.name)}" onclick="event.stopPropagation();openRateModal(this.dataset.rid,this.dataset.rname)" style="margin-top:7px;font-size:10px;color:var(--fav);background:none;border:1px solid rgba(255,209,102,.3);border-radius:var(--r-full);padding:3px 9px;cursor:pointer;font-family:'Roboto Mono',monospace">⭐ Noter</button>
      </div>`;
    }).join('');
    targets.forEach(t => t.innerHTML = html);
  } catch (e) {
    const msg = `<div style="color:var(--danger);padding:14px;font-size:12px">Erreur : ${e.message}</div>`;
    targets.forEach(t => t.innerHTML = msg);
  }
}
 
async function loadCommunityRoute(id) {
  const { data, error } = await sb.from('routes').select('*').eq('id', id).single();
  if (error || !data) { showToast('Impossible de charger', true); return; }
  clearRoutes();
  const route = {
    coords: data.coords, distKm: data.dist_km,
    elevation: { ...data.elevation, elevations: data.coords.map(c => c[2] || 0) },
    name: data.name
  };
  state.routes = [route];
  displayRoute(route, 0);
  selectRoute(0);
  if (isMobile()) { renderPills([route]); mobileNav('map'); }
  else navigateTo('generate');
}
 
/* ══════════════════════════════════════════════════
   EXPLORER TABS
   ══════════════════════════════════════════════════ */
function switchExplorerTab(tab, btn) {
  currentExplorerTab = tab;
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('explorer-trails-tab').style.display    = tab === 'trails'    ? 'block' : 'none';
  document.getElementById('explorer-community-tab').style.display = tab === 'community' ? 'block' : 'none';
}
 
function mSwitchExplorerTab(tab) {
  ['trails','community'].forEach(t => {
    const btn = document.getElementById('m-exp-tab-' + t);
    if (btn) btn.classList.toggle('active', t === tab);
    const panel = document.getElementById('m-explorer-' + t);
    if (panel) panel.style.display = t === tab ? 'block' : 'none';
  });
}
 
function selectActivity(type, el) {
  selectedActivity = type;
  document.querySelectorAll('.activity-card').forEach(c => c.classList.remove('selected'));
  if (el) el.classList.add('selected');
}
 
/* ══════════════════════════════════════════════════
   MOBILE NAV + BOTTOM SHEET
   ══════════════════════════════════════════════════ */
const isMobile = () => window.innerWidth <= 768;
 
function mobileNav(page) {
  currentMobilePage = page;
  const mp = document.getElementById('mobile-pages');
  if (!mp) return;
  mp.setAttribute('data-active', page);
 
  document.querySelectorAll('.mnav-btn').forEach(b => b.classList.remove('active'));
  const activeBtn = document.querySelector(`.mnav-btn[data-page="${page}"]`);
  if (activeBtn) activeBtn.classList.add('active');
 
  if (page === 'parcours') renderSavedList();
  if (page === 'map' && state.mMap) setTimeout(() => state.mMap.invalidateSize(), 100);
}
 
function mobileNavGenerate() {
  mobileNav('map');
  setTimeout(() => {
    const sheet = document.getElementById('m-generate-sheet');
    if (sheet) { sheet.classList.remove('collapsed'); sheet.classList.add('expanded'); sheetExpanded = true; }
    const hint = document.getElementById('peek-summary');
    if (hint) hint.textContent = '↓ Réduire';
  }, 50);
}
 
function toggleSheet() {
  const sheet = document.getElementById('m-generate-sheet');
  if (!sheet) return;
  sheetExpanded = !sheetExpanded;
  sheet.classList.toggle('collapsed', !sheetExpanded);
  sheet.classList.toggle('expanded', sheetExpanded);
  const hint = document.getElementById('peek-summary');
  if (hint) hint.textContent = sheetExpanded ? '↓ Réduire' : 'Appuie pour ouvrir';
}
 
// Swipe horizontal
(function() {
  let startX = 0, startY = 0, isDragging = false;
  const mp = document.getElementById('mobile-pages');
  if (!mp) return;
 
  mp.addEventListener('touchstart', e => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    isDragging = false;
  }, { passive: true });
 
  mp.addEventListener('touchmove', e => {
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (!isDragging && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) isDragging = true;
  }, { passive: true });
 
  mp.addEventListener('touchend', e => {
    if (!isDragging) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) < 50) return;
    const idx = MOBILE_PAGES.indexOf(currentMobilePage);
    if (dx < 0 && idx < MOBILE_PAGES.length - 1) mobileNav(MOBILE_PAGES[idx + 1]);
    if (dx > 0 && idx > 0) mobileNav(MOBILE_PAGES[idx - 1]);
  }, { passive: true });
})();
 
/* ══════════════════════════════════════════════════
   MAPS — INIT
   ══════════════════════════════════════════════════ */
const TILES = {
  topo:        { url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',         attr: '© OpenTopoMap' },
  osm:         { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',        attr: '© OpenStreetMap' },
  satellite:   { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: '© Esri' },
  cyclosm:     { url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', attr: '© CyclOSM' },
  'carto-dark': { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', attr: '© CARTO' }
};
 
function makeTileLayer(name) {
  const t = TILES[name] || TILES.osm;
  return L.tileLayer(t.url, { attribution: t.attr, maxZoom: 17 });
}
 
function initMap() {
  state.map = L.map('map', { center: [46.5, 2.5], zoom: 6, zoomControl: true, tap: false });
  state.tileLayer = makeTileLayer('osm').addTo(state.map);
  document.getElementById('btn-geo').addEventListener('click', () => geolocate('main'));
  setTimeout(() => state.map && state.map.invalidateSize(), 200);
}
 
function initMobileMap() {
  state.mMap = L.map('map-mobile', { center: [46.5, 2.5], zoom: 6, zoomControl: false, tap: false });
  state.mTileLayer = makeTileLayer('osm').addTo(state.mMap);
  const mbg = document.getElementById('m-btn-geo');
  if (mbg) mbg.addEventListener('click', () => geolocate('mobile'));
  setTimeout(() => state.mMap && state.mMap.invalidateSize(), 200);
}
 
function initDrawMap() {
  state.drawMap = L.map('map-draw', { center: [46.5, 2.5], zoom: 6, zoomControl: true, tap: false });
  state.drawTileLayer = makeTileLayer('osm').addTo(state.drawMap);
  // Le draw map utilise la même logique onclick
  state.drawMap.on('click', onMapClick);
  setTimeout(() => state.drawMap && state.drawMap.invalidateSize(), 200);
}
 
function initExplorerMap() {
  state.explorerMap = L.map('map-explorer', { center: [46.5, 2.5], zoom: 6, zoomControl: true, tap: false });
  state.explorerTileLayer = makeTileLayer('osm').addTo(state.explorerMap);
  setTimeout(() => state.explorerMap && state.explorerMap.invalidateSize(), 200);
}

function initHomeMap() {
  state.homeMap = L.map('map-home', {
    center: [46.5, 2.5], zoom: 6,
    zoomControl: true, tap: false,
    attributionControl: false
  });
  state.homeTileLayer = makeTileLayer('osm').addTo(state.homeMap);
  state.homeMap.on('click', () => navigateTo('generate'));
  setTimeout(() => state.homeMap && state.homeMap.invalidateSize(), 200);
  // Try to center on user position
  if (state.userCoords) {
    state.homeMap.setView(state.userCoords, 13);
  } else if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      state.homeMap.setView([pos.coords.latitude, pos.coords.longitude], 12);
    }, () => {});
  }
}

function openHomeGenPanel(e) {
  if (e && e.latlng) {
    state.userCoords = [e.latlng.lat, e.latlng.lng];
    const hgStart = document.getElementById('hg-input-start');
    if (hgStart) hgStart.placeholder = `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
  }
  document.getElementById('home-dashboard-panel').classList.add('slide-out');
  document.getElementById('home-gen-panel').classList.add('slide-in');
}

function closeHomeGenPanel() {
  document.getElementById('home-gen-panel').classList.remove('slide-in');
  document.getElementById('home-dashboard-panel').classList.remove('slide-out');
}

function hgSetTerrain(t, el) {
  hgTerrain = t;
  document.querySelectorAll('#home-gen-panel .terrain-card').forEach(c => c.classList.remove('selected'));
  if (el) el.classList.add('selected');
}

function geolocateHome() {
  if (!navigator.geolocation) { showToast('Géolocalisation non disponible', true); return; }
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude: lat, longitude: lng } = pos.coords;
    state.userCoords = [lat, lng];
    const el = document.getElementById('hg-input-start');
    if (el) el.value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    if (state.homeMap) state.homeMap.setView([lat, lng], 13);
  }, () => showToast('Position non disponible', true));
}

function homeStartGenerate() {
  const start = document.getElementById('hg-input-start').value.trim();
  const dist  = document.getElementById('hg-input-distance').value;
  const elev  = document.getElementById('hg-input-elev').value;
  if (start) {
    const el = document.getElementById('input-start');
    if (el) el.value = start;
  }
  const distEl = document.getElementById('input-distance');
  const mcVal  = document.getElementById('mc-dist-val');
  if (distEl) distEl.value = dist;
  if (mcVal)  mcVal.textContent = parseFloat(dist).toFixed(dist % 1 ? 1 : 0);
  const elevEl  = document.getElementById('slider-elev');
  const mcElevV = document.getElementById('mc-elev-val');
  if (elevEl)  elevEl.value = elev;
  if (mcElevV) mcElevV.textContent = elev;
  setTerrain(hgTerrain);
  closeHomeGenPanel();
  navigateTo('generate');
}

function getMap() { return isMobile() && state.mMap ? state.mMap : (state.map || state.drawMap); }
 
function setTileFromSelect(n) {
  const maps = [
    { map: state.map,         tl: 'tileLayer' },
    { map: state.mMap,        tl: 'mTileLayer' },
    { map: state.drawMap,     tl: 'drawTileLayer' },
    { map: state.explorerMap, tl: 'explorerTileLayer' },
  ];
  maps.forEach(({ map, tl }) => {
    if (!map) return;
    if (state[tl]) map.removeLayer(state[tl]);
    state[tl] = makeTileLayer(n).addTo(map);
  });
  document.querySelectorAll('select').forEach(s => {
    if (s.querySelector(`option[value="${n}"]`)) s.value = n;
  });
}
 
/* ══════════════════════════════════════════════════
   GEO
   ══════════════════════════════════════════════════ */
function getUserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('Géolocalisation non supportée.')); return; }
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      async (e) => {
        if (e.code === 1 /* PERMISSION_DENIED */) {
          reject(new Error('Accès à la position refusé. Active la géolocalisation ou saisis un lieu.')); return;
        }
        if (e.code === 3 /* TIMEOUT */) {
          reject(new Error('Délai GPS dépassé. Réessaie ou saisis un lieu manuellement.')); return;
        }
        // POSITION_UNAVAILABLE (2) ou autre — tentative de fallback IP
        try {
          const r = await fetch('https://ipapi.co/json/');
          const d = await r.json();
          if (d.latitude && d.longitude) { showToast('Position estimée via IP.'); resolve({ lat: d.latitude, lng: d.longitude }); }
          else throw 0;
        } catch { reject(new Error('Position non disponible. Saisis un lieu ou une ville.')); }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}
 
async function geolocate(ctx = 'main') {
  setStatus('GPS…', 'loading');
  try {
    const c = await getUserLocation();
    state.userCoords = c;
    const map = ctx === 'mobile' ? state.mMap : state.map;
    const startId = ctx === 'mobile' ? 'm-input-start' : 'input-start';
    const inp = document.getElementById(startId);
    if (inp) { inp.value = ''; inp.placeholder = '📍 GPS (' + c.lat.toFixed(4) + ', ' + c.lng.toFixed(4) + ')'; }
    if (map) {
      map.setView([c.lat, c.lng], 13);
      if (state.markerStart) { try { map.removeLayer(state.markerStart); } catch {} }
      state.markerStart = placeMarker(c, '📍 Vous', '#67D4FF', map);
    }
    setStatus('Position OK', 'ready');
  } catch (e) {
    setStatus(e.message, 'error');
    showToast('⚠ ' + e.message, true);
  }
}
 
async function geocode(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(q) + '&format=json&limit=1', { headers: { 'Accept-Language': 'fr' } });
  const d = await r.json();
  if (!d || !d.length) throw new Error('Lieu introuvable : "' + q + '"');
  return { lat: parseFloat(d[0].lat), lng: parseFloat(d[0].lon) };
}
 
/* ══════════════════════════════════════════════════
   TERRAIN + MODE
   ══════════════════════════════════════════════════ */
function setTerrain(t, cardEl) {
  state.terrain = t;
  // Desktop cards (gen page)
  document.querySelectorAll('.terrain-card').forEach(c => c.classList.remove('selected'));
  if (cardEl) cardEl.classList.add('selected');
  // Trail info pill
  const info = document.getElementById('trail-info');
  if (info) info.style.display = t === 'trail' ? 'block' : 'none';
}
 
function mSetTerrain(t, el) {
  state.terrain = t;
  document.querySelectorAll('#sheet-body .terrain-card').forEach(c => c.classList.remove('selected'));
  if (el) el.classList.add('selected');
}
 
function setMode(m) {
  state.mode = m;
  document.getElementById('panel-distance').style.display = m === 'distance' ? 'block' : 'none';
  document.getElementById('panel-pace').style.display     = m === 'pace'     ? 'block' : 'none';
  document.getElementById('mode-dist').classList.toggle('active', m === 'distance');
  document.getElementById('mode-pace').classList.toggle('active', m === 'pace');
  if (m === 'pace') calcDistance();
}
 
function calcDistance() {
  const pace = parseFloat(document.getElementById('input-pace')?.value);
  const raw  = (document.getElementById('input-duration')?.value || '').trim();
  if (!raw) return;
  let total;
  if (raw.includes(':')) {
    const parts = raw.split(':');
    total = (parseInt(parts[0]) || 0) * 60 + (parseInt(parts[1]) || 0);
  } else {
    total = parseInt(raw) || 0; // accepte "90" comme 90 minutes
  }
  if (isNaN(pace) || pace <= 0 || total <= 0) return;
  const d = (total / pace).toFixed(1);
  const el = document.getElementById('calc-dist-display');
  if (el) el.textContent = 'Distance calculée : ' + d + ' km';
  return parseFloat(d);
}
 
function mSetMode(m) {
  state.mode = m;
  document.getElementById('m-panel-distance').style.display = m === 'distance' ? 'block' : 'none';
  document.getElementById('m-panel-pace').style.display     = m === 'pace'     ? 'block' : 'none';
  document.getElementById('m-mode-dist').classList.toggle('active', m === 'distance');
  document.getElementById('m-mode-pace').classList.toggle('active', m === 'pace');
  if (m === 'pace') mCalcDistance();
}

function mCalcDistance() {
  const pace = parseFloat(document.getElementById('m-input-pace')?.value);
  const raw  = (document.getElementById('m-input-duration')?.value || '').trim();
  if (!raw) return;
  let total;
  if (raw.includes(':')) {
    const parts = raw.split(':');
    total = (parseInt(parts[0]) || 0) * 60 + (parseInt(parts[1]) || 0);
  } else {
    total = parseInt(raw) || 0;
  }
  if (isNaN(pace) || pace <= 0 || total <= 0) return;
  const d = (total / pace).toFixed(1);
  const el = document.getElementById('m-calc-dist-display');
  if (el) el.textContent = 'Distance calcul\xe9e : ' + d + ' km';
  return parseFloat(d);
}

function getTargetDistance() {
  if (isMobile()) {
    if (state.mode === 'pace') return mCalcDistance() || 15;
    return parseFloat(document.getElementById('m-input-distance')?.value) || 15;
  }
  if (state.mode === 'pace') return calcDistance() || 15;
  return parseFloat(document.getElementById('input-distance')?.value) || 15;
}

function getTargetElevation() {
  if (isMobile()) {
    const id = state.mode === 'pace' ? 'm-slider-elev-pace' : 'm-slider-elev';
    return parseInt(document.getElementById(id)?.value) || 150;
  }
  return parseInt(document.getElementById('slider-elev')?.value) || 150;
}
 
/* ══════════════════════════════════════════════════
   BROUTER
   ══════════════════════════════════════════════════ */
function getBRouterProfile(t) {
  return { road: 'fastbike', mixed: 'trekking', trail: 'hiking-mountain', any: 'trekking' }[t] || 'trekking';
}
 
async function fetchBRouterMultiPoint(points, profile) {
  const ll = points.map(p => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join('|');
  const r  = await fetch('https://brouter.de/brouter?lonlats=' + ll + '&profile=' + profile + '&alternativeidx=0&format=geojson');
  if (!r.ok) throw new Error('BROUTER_HTTP_' + r.status);
  const d = await r.json();
  if (!d.features || !d.features.length) throw new Error('Aucun tracé trouvé dans cette zone');
  return d.features[0];
}

function formatBRouterError(err) {
  const m = err?.message || '';
  if (m.startsWith('BROUTER_HTTP_')) {
    const code = m.replace('BROUTER_HTTP_', '');
    if (code === '429') return 'Trop de requêtes — réessaie dans quelques secondes.';
    if (code === '500' || code === '503') return 'Le serveur de calcul est temporairement indisponible.';
    if (code === '400') return 'La zone choisie n\'est pas couverte par BRouter.';
    return 'Erreur de calcul (' + code + ') — réessaie ou change le point de départ.';
  }
  if (m.includes('fetch') || m.includes('network') || m.toLowerCase().includes('failed')) {
    return 'Connexion impossible — vérifie ta connexion internet.';
  }
  return m || 'Erreur inconnue lors du calcul.';
}
 
function analyzeTrailPurity(feat) {
  try {
    const msgs = feat.properties?.messages;
    if (!msgs || msgs.length < 2) return { pct: 0, label: 'N/A', cssClass: 'good' };
    const h = msgs[0], di = h.indexOf('Distance'), si = h.indexOf('WayTags');
    if (di < 0) return { pct: 0, label: 'N/A', cssClass: 'good' };
    let tot = 0, as = 0;
    for (let i = 1; i < msgs.length; i++) {
      const d = parseFloat(msgs[i][di]) || 0; tot += d;
      if (/surface=(asphalt|paved|concrete|paving_stones|sett|cobblestone)/.test((msgs[i][si] || '').toLowerCase())) as += d;
    }
    const pct = tot > 0 ? Math.round((as / tot) * 100) : 0;
    return { pct, label: pct + '% bitume', cssClass: pct <= 30 ? 'good' : pct <= 50 ? 'warn' : 'bad' };
  } catch { return { pct: 0, label: 'N/A', cssClass: 'good' }; }
}
 
/* ══════════════════════════════════════════════════
   GÉOMÉTRIE + ÉLÉVATION + GPX
   ══════════════════════════════════════════════════ */
function destPoint(o, km, b) {
  const R = 6371, br = (b * Math.PI) / 180,
    la1 = (o.lat * Math.PI) / 180, lo1 = (o.lng * Math.PI) / 180,
    la2 = Math.asin(Math.sin(la1) * Math.cos(km / R) + Math.cos(la1) * Math.sin(km / R) * Math.cos(br)),
    lo2 = lo1 + Math.atan2(Math.sin(br) * Math.sin(km / R) * Math.cos(la1), Math.cos(km / R) - Math.sin(la1) * Math.sin(la2));
  return { lat: (la2 * 180) / Math.PI, lng: (lo2 * 180) / Math.PI };
}
function loopWpts(o, km, a, s = 1) {
  const sl = (km / 3) * s;
  const p1 = destPoint(o, sl, a - 35);
  const p2 = destPoint(p1, sl * .95, a + 70);
  const p3 = destPoint(p2, sl * 0.7, a + 160);
  return [o, p1, p2, p3, o];
}

function routesSimilar(r1, r2) {
  if (Math.abs(r1.distKm - r2.distKm) / Math.max(r1.distKm, 0.1) > 0.10) return false;
  const mid1 = r1.coords[Math.floor(r1.coords.length / 2)];
  const mid2 = r2.coords[Math.floor(r2.coords.length / 2)];
  const q1   = r1.coords[Math.floor(r1.coords.length / 4)];
  const q2   = r2.coords[Math.floor(r2.coords.length / 4)];
  const midD = haversine(mid1[1], mid1[0], mid2[1], mid2[0]);
  const qD   = haversine(q1[1], q1[0], q2[1], q2[0]);
  return midD < 0.4 && qD < 0.4; // < 400m de séparation aux deux points → même tracé
}
function calcDist(coords) {
  let d = 0;
  for (let i = 1; i < coords.length; i++) d += haversine(coords[i-1][1], coords[i-1][0], coords[i][1], coords[i][0]);
  return d;
}
function haversine(la1, lo1, la2, lo2) {
  const R = 6371, dL = (la2-la1)*Math.PI/180, dl = (lo2-lo1)*Math.PI/180,
    a = Math.sin(dL/2)**2 + Math.cos(la1*Math.PI/180) * Math.cos(la2*Math.PI/180) * Math.sin(dl/2)**2;
  return R * 2 * Math.asin(Math.sqrt(a));
}
function analyzeElevation(coords) {
  const elev = coords.map(c => c[2] || 0);
  let up = 0, dn = 0;
  for (let i = 1; i < elev.length; i++) {
    const d = elev[i] - elev[i-1];
    if (d > 0) up += d; else dn += Math.abs(d);
  }
  return { elevations: elev, totalAscent: Math.round(up), totalDescent: Math.round(dn), maxEle: Math.round(Math.max(...elev)), minEle: Math.round(Math.min(...elev)) };
}
 
function generateGPX(route) {
  const now = new Date().toISOString();
  const pts = route.coords.map(c => '    <trkpt lat="' + c[1].toFixed(7) + '" lon="' + c[0].toFixed(7) + '"><ele>' + (c[2]||0).toFixed(1) + '</ele></trkpt>').join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Running Line V3" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>' + route.name + '</name><time>' + now + '</time></metadata>\n  <trk><name>' + route.name + '</name><trkseg>\n' + pts + '\n  </trkseg></trk>\n</gpx>';
}
function downloadGPX(route) {
  if (!route) return;
  const blob = new Blob([generateGPX(route)], { type: 'application/gpx+xml' });
  const url  = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = route.name.replace(/\s+/g, '_') + '.gpx';
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
}

async function shareRoute(route) {
  if (!route) return;
  const text = `${route.name} — ${route.distKm?.toFixed(1) ?? '?'} km · D+ ${route.elevation?.totalAscent ?? 0}m`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Running Line', text, url: location.href });
    } catch (e) {
      if (e.name !== 'AbortError') showToast('Partage annulé', true);
    }
  } else {
    await navigator.clipboard.writeText(text + '\n' + location.href).catch(() => {});
    showToast('Lien copié dans le presse-papiers');
  }
}
function sendToGarminMobile(route) {
  downloadGPX(route);
  document.getElementById('garmin-filename').textContent = route.name.replace(/\s+/g, '_') + '.gpx';
  document.getElementById('garmin-modal').classList.add('show');
}

function buildGarminCourse(route) {
  return {
    courseName: route.name,
    description: 'Créé avec Running Line',
    distance: Math.round((route.distKm || 0) * 1000),
    elevationGain: route.elevation?.totalAscent || 0,
    elevationLoss: route.elevation?.totalDescent || 0,
    geoPoints: route.coords.map(c => ({ latitude: c[1], longitude: c[0], elevation: c[2] || 0 })),
    activityType: route.terrain === 'trail' ? 'TRAIL_RUNNING' : 'RUNNING',
    coordinateSystem: 'WGS84'
  };
}

/* Attend le résultat du flow OAuth Garmin ouvert dans un popup. Le popup peut
   signaler via postMessage (window.opener) OU via localStorage — postMessage
   ne marche pas toujours car les pages de login Garmin coupent souvent la
   référence window.opener pour des raisons de sécurité (Cross-Origin-Opener-
   Policy), localStorage+'storage' event est donc le chemin fiable. `false` si
   l'utilisateur ferme le popup avant d'aller au bout. */
function waitForGarminPopup(popup) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (success) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
      clearInterval(poll);
      resolve(success);
    };
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'garmin-oauth-result') return;
      finish(!!e.data.success);
    };
    const onStorage = (e) => {
      if (e.key !== 'rl_garmin_oauth_result' || !e.newValue) return;
      try { finish(!!JSON.parse(e.newValue).success); } catch (err) {}
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('storage', onStorage);
    const poll = setInterval(() => {
      if (popup.closed && !settled) {
        clearInterval(poll);
        // Petite marge : un 'storage' event tout juste émis par le popup au
        // moment de sa fermeture peut arriver un instant après ce poll.
        setTimeout(() => finish(false), 300);
      }
    }, 500);
  });
}

/* Envoie le parcours vers Garmin Connect. Si le compte n'est pas encore lié,
   ouvre d'abord la connexion Garmin dans un popup et, une fois connecté,
   enchaîne directement sur l'envoi du parcours. */
async function sendToGarmin(route) {
  if (!route) return;
  if (!currentUser) { showToast('Connecte-toi pour envoyer vers Garmin', true); return; }

  // Ouvert tout de suite (dans le geste utilisateur du clic) pour ne pas être
  // bloqué comme pop-up : on le referme ou on le redirige selon le cas ensuite.
  const popup = window.open('', 'garmin-connect', 'width=480,height=720');

  const { data: conn } = await sb.from('garmin_connections').select('garmin_user_id').eq('user_id', currentUser.id).maybeSingle();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { popup?.close(); sendToGarminMobile(route); return; }

  if (!conn) {
    if (!popup) { showToast('Autorise les pop-ups pour connecter ton compte Garmin', true); return; }
    showToast('Connecte d\'abord ton compte Garmin…');
    popup.location.href = '/api/garmin/start?popup=1&access_token=' + encodeURIComponent(session.access_token);
    const connected = await waitForGarminPopup(popup);
    if (!connected) { showToast('Connexion Garmin annulée ou échouée', true); return; }
    refreshGarminStatus();
  } else {
    popup?.close();
  }

  showToast('Envoi vers Garmin…');
  try {
    const res = await fetch('/api/garmin/push-course', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildGarminCourse(route))
    });
    if (res.ok) {
      showToast('✓ Parcours envoyé vers Garmin Connect !');
    } else if (res.status === 401) {
      showToast('Connexion Garmin expirée, reconnecte-toi depuis ton compte', true);
    } else if (res.status === 412) {
      showToast('Permission Garmin manquante pour importer des parcours', true);
    } else {
      showToast('Échec de l\'envoi vers Garmin', true);
    }
  } catch (e) {
    showToast('Échec de l\'envoi vers Garmin', true);
  }
}

/* ══════════════════════════════════════════════════
   GARMIN — connexion du compte (OAuth2 PKCE côté Worker)
   ══════════════════════════════════════════════════ */
async function garminConnect() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { showToast('Connecte-toi pour lier ton compte Garmin', true); return; }
  location.href = '/api/garmin/start?access_token=' + encodeURIComponent(session.access_token);
}

async function garminDisconnect() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const btn = document.getElementById('garmin-disconnect-btn');
  if (btn) btn.disabled = true;
  try {
    await fetch('/api/garmin/disconnect', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + session.access_token }
    });
  } catch (e) {}
  if (btn) btn.disabled = false;
  await refreshGarminStatus();
  showToast('Compte Garmin déconnecté');
}

async function refreshGarminStatus() {
  if (!currentUser) return;
  const { data } = await sb.from('garmin_connections').select('garmin_user_id').eq('user_id', currentUser.id).maybeSingle();
  const connected = !!data;
  const connectedRow    = document.getElementById('garmin-connected-row');
  const disconnectedRow = document.getElementById('garmin-disconnected-row');
  if (connectedRow)    connectedRow.style.display    = connected ? 'flex' : 'none';
  if (disconnectedRow) disconnectedRow.style.display = connected ? 'none' : 'flex';
}

/* ══════════════════════════════════════════════════
   ÉLÉVATION CHART
   ══════════════════════════════════════════════════ */
function drawElev(id, elevs, color) {
  const canvas = document.getElementById(id); if (!canvas) return;
  const ctx = canvas.getContext('2d'), dpr = window.devicePixelRatio || 1;
  const W = canvas.width  = (canvas.offsetWidth  || 260) * dpr;
  const H = canvas.height = 32 * dpr;
  ctx.clearRect(0, 0, W, H);
  if (!elevs || elevs.length < 2) return;
  const mn = Math.min(...elevs), mx = Math.max(...elevs), rng = mx - mn || 1;
  const pts = elevs.map((e, i) => ({ x: (i / (elevs.length - 1)) * W, y: H - ((e - mn) / rng) * (H * .85) - H * .05 }));
  ctx.beginPath(); ctx.moveTo(0, H);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(W, H); ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, color + '55'); g.addColorStop(1, color + '08');
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = color; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
}
 
/* ══════════════════════════════════════════════════
   DISPLAY ROUTES
   ══════════════════════════════════════════════════ */
function clearRoutes() {
  state.routeLayers.forEach(l => { try { if (state.map) state.map.removeLayer(l); } catch {} });
  state.mRouteLayers.forEach(l => { try { if (state.mMap) state.mMap.removeLayer(l); } catch {} });
  state.routeLayers = []; state.mRouteLayers = []; state.routes = [];
 
  ['markerUser','markerStart','markerEnd'].forEach(k => {
    if (state[k]) { try { getMap().removeLayer(state[k]); } catch {} state[k] = null; }
  });
 
  const rs  = document.getElementById('results-section');
  const mrs = document.getElementById('mobile-results-section');
  if (rs)  rs.innerHTML  = '';
  if (mrs) mrs.innerHTML = '';
 
  const strip = document.getElementById('results-strip');
  if (strip) strip.classList.remove('visible');
 
  hidePills();
  state.activeOsmTrailId = null;
  document.querySelectorAll('.trail-card').forEach(e => e.classList.remove('active-trail'));
 
  // Hide map stat pills
  ['map-stat-dist','map-stat-elev'].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.display = 'none';
  });
}
 
function displayRoute(route, idx) {
  route.color = route.color || ROUTE_COLORS[idx % ROUTE_COLORS.length];
  const latLngs = route.coords.map(c => [c[1], c[0]]);
  const opts = { color: route.color, weight: 4, opacity: .88, smoothFactor: 1.5 };
 
  if (state.map) {
    const line = L.polyline(latLngs, opts).addTo(state.map);
    line.on('click', () => selectRoute(idx));
    state.routeLayers.push(line);
  }
  if (state.mMap) {
    const mline = L.polyline(latLngs, opts).addTo(state.mMap);
    mline.on('click', () => selectRoute(idx));
    state.mRouteLayers.push(mline);
  }
 
  renderResultCard(route, idx);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const sub = route.elevation.elevations.filter((_, i) => i % Math.max(1, Math.floor(route.elevation.elevations.length / 80)) === 0);
    drawElev('elev-canvas-' + idx, sub, route.color);
    drawElev('elev-canvas-m-' + idx, sub, route.color);
  }));
}
 
function renderResultCard(route, idx) {
  const terrainLabel = { trail: 'Trail pur', road: 'Route', mixed: 'Mixte', any: 'Mixte' }[state.terrain] || 'Mixte';
  const cardHTML = `
  <div class="result-card" id="route-card-${idx}" style="--rc-color:${route.color}" onclick="selectRoute(${idx})">
    <div class="result-header">
      <div class="route-color-dot" style="background:${route.color}"></div>
      <div class="result-name">${escapeHtml(route.name)}</div>
    </div>
    <div class="result-badges">
      <span class="badge">${terrainLabel}</span>
      ${route.purity ? `<span class="badge ${route.purity.cssClass}">🛣 ${route.purity.label}</span>` : ''}
    </div>
    <div class="stats-row" style="margin-top:8px">
      <div class="stat-box"><div class="stat-val">${route.distKm.toFixed(1)}</div><div class="stat-label">km</div></div>
      <div class="stat-box"><div class="stat-val">+${route.elevation.totalAscent}</div><div class="stat-label">D+ m</div></div>
      <div class="stat-box"><div class="stat-val">${route.elevation.maxEle}</div><div class="stat-label">Alt max</div></div>
      <div class="stat-box"><div class="stat-val">${route.elevation.minEle}</div><div class="stat-label">Alt min</div></div>
    </div>
    <div class="elevation-bar"><canvas id="elev-canvas-${idx}" style="width:100%;height:32px"></canvas></div>
    <div class="result-actions">
      <button class="action-btn" onclick="event.stopPropagation();zoomRoute(${idx})">🔍 Centrer</button>
      <button class="action-btn primary" onclick="event.stopPropagation();openSaveModal(${idx})">💾 Sauvegarder</button>
      <button class="action-btn primary" onclick="event.stopPropagation();downloadGPX(state.routes[${idx}])">⬇ GPX</button>
    </div>
    <button class="action-btn garmin" style="width:100%;margin-top:4px;display:flex;align-items:center;justify-content:center;gap:6px" onclick="event.stopPropagation();sendToGarmin(state.routes[${idx}])"><img src="assets/icons/garmin-logo-tight.png" alt="" class="garmin-icon" width="20" height="20">Envoyer vers Garmin</button>
  </div>`;
 
  // Desktop results strip
  const rs = document.getElementById('results-section');
  if (rs) {
    const tmp = document.createElement('div'); tmp.innerHTML = cardHTML;
    rs.appendChild(tmp.firstElementChild);
  }
 
  // Mobile results (in sheet)
  const mrs = document.getElementById('mobile-results-section');
  if (mrs) {
    const cardM = cardHTML
      .replace(/id="route-card-(\d+)"/g, 'id="route-card-m-$1"')
      .replace(/id="elev-canvas-(\d+)"/g, 'id="elev-canvas-m-$1"');
    const tmp2 = document.createElement('div'); tmp2.innerHTML = cardM;
    mrs.appendChild(tmp2.firstElementChild);
  }
}
 
function renderPills(routes) {
  const c = document.getElementById('mobile-route-pills');
  if (!c) return;
  c.innerHTML = '';
  routes.forEach((r, i) => {
    const p = document.createElement('button');
    p.className = 'route-pill';
    p.style.setProperty('--pill-color', r.color);
    p.innerHTML = `<span class="pill-dot" style="background:${r.color}"></span>${escapeHtml(r.name.split(' ').slice(-1)[0])}`;
    p.onclick = () => selectRoute(i);
    c.appendChild(p);
  });
  c.classList.add('visible');
}
function hidePills() {
  const c = document.getElementById('mobile-route-pills');
  if (c) { c.classList.remove('visible'); c.innerHTML = ''; }
}
 
function selectRoute(idx) {
  state.selectedRoute = idx;
  document.querySelectorAll('.result-card').forEach((c, i) => c.classList.toggle('selected', i === idx));
  document.querySelectorAll('.route-pill').forEach((p, i) => p.classList.toggle('active', i === idx));
  state.routeLayers.forEach((l, i)  => l.setStyle({ weight: i === idx ? 6 : 3, opacity: i === idx ? 1 : .4 }));
  state.mRouteLayers.forEach((l, i) => l.setStyle({ weight: i === idx ? 6 : 3, opacity: i === idx ? 1 : .4 }));
  zoomRoute(idx);
 
  // Update map stat pills
  const r = state.routes[idx];
  if (r) {
    const d = document.getElementById('map-stat-dist'); if (d) { d.textContent = r.distKm.toFixed(1) + ' km'; d.style.display = 'block'; }
    const e = document.getElementById('map-stat-elev'); if (e) { e.textContent = 'D+ ' + r.elevation.totalAscent + 'm'; e.style.display = 'block'; }
  }
}
function zoomRoute(idx) {
  const map    = isMobile() ? state.mMap : state.map;
  const layers = isMobile() ? state.mRouteLayers : state.routeLayers;
  const l = layers[idx]; if (l && map) map.fitBounds(l.getBounds(), { padding: [30, 30] });
}
 
function placeMarker(coords, label, color = '#BEA3FE', map = null) {
  const m = map || getMap();
  if (!m) return null;
  const icon = L.divIcon({
    className: '',
    html: `<div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:4px 9px;border-radius:8px;font-family:'Roboto Mono',monospace;white-space:nowrap;box-shadow:0 2px 12px rgba(0,0,0,.5)">${label}</div>`,
    iconAnchor: [20, 30]
  });
  return L.marker([coords.lat, coords.lng], { icon }).addTo(m);
}
 
/* ══════════════════════════════════════════════════
   GENERATE ROUTES — MAIN FUNCTION
   ══════════════════════════════════════════════════ */
function generateRoutesMobile() { generateRoutes(); }
 
/* ══════════════════════════════════════════════════
   OSM TRAILS
   ══════════════════════════════════════════════════ */
async function loadExistingTrails() {
  const center = state.userCoords || { lat: 46.5, lng: 2.5 };
  setStatus('Recherche sentiers OSM…', 'loading');

  const containers = [
    document.getElementById('existing-trails-list'),
    document.getElementById('mobile-trails-list')
  ].filter(Boolean);

  const filterUI = `<div class="filter-tabs" style="margin-bottom:10px;flex-wrap:wrap">
    <button class="filter-tab active" onclick="renderTrailsList('all',this)">Tous</button>
    <button class="filter-tab" onclick="renderTrailsList('foot',this)">🥾 Pédestre</button>
    <button class="filter-tab" onclick="renderTrailsList('bike',this)">🚴 Vélo</button>
    <button class="filter-tab" onclick="renderTrailsList('mtb',this)">⛰️ VTT</button>
  </div>
  <div class="trail-results-inner"><div style="text-align:center;padding:20px;font-family:'Roboto Mono',monospace;font-size:11px;color:var(--text3)">⏳ Chargement…</div></div>`;
  containers.forEach(c => c.innerHTML = filterUI);

  try {
    const q = `[out:json][timeout:25];
(
  relation["route"="hiking"](around:25000,${center.lat},${center.lng});
  relation["route"="foot"](around:25000,${center.lat},${center.lng});
  relation["route"="bicycle"]["network"~"^(rcn|ncn|icn|lcn)$"](around:25000,${center.lat},${center.lng});
  relation["route"="mtb"](around:25000,${center.lat},${center.lng});
);
out tags 30;`;
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: q });
    const d = await r.json();

    _allTrails = (d.elements || []).filter(e => e.tags?.name).slice(0, 25).map(t => {
      const route = t.tags.route;
      let type, badge;
      if (route === 'mtb')     { type = 'mtb';     badge = '⛰️'; }
      else if (route === 'bicycle') { type = 'bicycle'; badge = '🚴'; }
      else                     { type = 'foot';    badge = '🥾'; }
      return { ...t, _type: type, _badge: badge };
    });

    if (!_allTrails.length) {
      const msg = `<div style="text-align:center;padding:20px;font-size:13px;color:var(--text3)">Aucun sentier trouvé.<br>Localisez-vous d'abord 📍</div>`;
      document.querySelectorAll('.trail-results-inner').forEach(el => el.innerHTML = msg);
      setStatus('Prêt', 'ready'); return;
    }

    renderTrailsList('all');
    setStatus(_allTrails.length + ' sentiers trouvés', 'ready');
  } catch (e) {
    const msg = `<div style="color:var(--danger);padding:14px;font-size:12px">Erreur : ${e.message}</div>`;
    document.querySelectorAll('.trail-results-inner').forEach(el => el.innerHTML = msg);
    setStatus('Erreur', 'error');
  }
}

function renderTrailsList(filter, btnEl) {
  if (btnEl) {
    btnEl.closest('.filter-tabs')?.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  let trails = _allTrails;
  if (filter === 'foot') trails = trails.filter(t => t._type === 'foot');
  if (filter === 'bike') trails = trails.filter(t => t._type === 'bicycle');
  if (filter === 'mtb')  trails = trails.filter(t => t._type === 'mtb');

  const html = trails.length
    ? trails.map(t => `<div class="trail-card" id="trail-${t.id}" onclick="loadOSMTrail(${t.id},'${(t.tags.name||'').replace(/'/g,"\\'")}',this)">
        <div class="trail-card-icon">${t._badge}</div>
        <div class="trail-card-info">
          <div class="trail-card-name">${t.tags.name}</div>
          <div class="trail-card-meta">${t.tags.distance || t.tags['length'] || '?'} km · ${t.tags.network || t._type}</div>
        </div>
        <div class="trail-card-arrow">›</div>
      </div>`).join('')
    : `<div style="text-align:center;padding:14px;font-size:12px;color:var(--text3)">Aucun sentier dans cette catégorie.</div>`;

  document.querySelectorAll('.trail-results-inner').forEach(el => el.innerHTML = html);
}
 
async function loadOSMTrail(id, name, itemEl) {
  if (state.activeOsmTrailId === id) {
    const map    = isMobile() ? state.mMap : (state.explorerMap || state.map);
    const layers = isMobile() ? state.mRouteLayers : state.routeLayers;
    if (layers[0] && map) map.fitBounds(layers[0].getBounds(), { padding: [30, 30] }); return;
  }
  document.querySelectorAll('.trail-card').forEach(el => el.classList.remove('active-trail'));
  if (itemEl) itemEl.classList.add('active-trail');
  document.querySelectorAll('#trail-' + id).forEach(el => el.classList.add('active-trail'));
  state.activeOsmTrailId = id;
  setStatus('Chargement : ' + name + '…', 'loading');
  clearRoutes();
 
  try {
    const q = '[out:json][timeout:30];relation(' + id + ');(._;>;);out geom;';
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: q });
    const d = await r.json();
    const ways = d.elements.filter(e => e.type === 'way' && e.geometry);
    if (!ways.length) throw new Error('Pas de géométrie disponible');
    const allPts = [].concat(...ways.map(w => w.geometry.map(g => [g.lon, g.lat, 0])));
    const elevation = analyzeElevation(allPts);
    const route = { coords: allPts, elevation, distKm: calcDist(allPts), name, color: ROUTE_COLORS[0] };
    state.routes = [route];
    displayRoute(route, 0);
    selectRoute(0);
    if (isMobile()) { renderPills([route]); mobileNav('map'); }
    setStatus(name + ' — ' + route.distKm.toFixed(1) + ' km', 'ready');
  } catch (e) {
    setStatus('Erreur', 'error');
    showToast('⚠ ' + e.message, true);
    state.activeOsmTrailId = null;
    document.querySelectorAll('#trail-' + id).forEach(el => el.classList.remove('active-trail'));
  }
}
 
/* ══════════════════════════════════════════════════
   DRAW MODE
   ══════════════════════════════════════════════════ */
function startDrawMode() {
  if (drawState.active) return;
  drawState.active = true;
  // Utilise drawMap si sur la page draw, sinon map principale
  const map = state.drawMap || getMap();
  if (!map) { showToast('Carte non initialisée', true); return; }
  document.getElementById('draw-toolbar').classList.add('visible');
  document.getElementById('draw-info-pill').classList.add('visible');
  document.getElementById('m-generate-sheet')?.classList.add('sheet-hidden');
  // S'assurer que le listener est bien sur la bonne carte
  if (state.drawMap) state.drawMap.on('click', onMapClick);
  else map.on('click', onMapClick);
  map.getContainer().style.cursor = 'crosshair';
  showToast('✏️ Mode création actif — clique sur la carte', false, 3000);
}
 
function startDrawModeMobile() { startDrawMode(); mobileNav('map'); }
 
function stopDrawMode() {
  drawState.active = false;
  const maps = [state.map, state.mMap, state.drawMap].filter(Boolean);
  maps.forEach(m => { m.off('click', onMapClick); m.getContainer().style.cursor = ''; });
  document.getElementById('draw-toolbar').classList.remove('visible');
  document.getElementById('draw-info-pill').classList.remove('visible');
  document.getElementById('m-generate-sheet')?.classList.remove('sheet-hidden');
}
 
function setDrawTool(t) {
  document.querySelectorAll('.draw-tool-btn').forEach(b => b.classList.remove('active-tool'));
  document.getElementById('draw-btn-' + t)?.classList.add('active-tool');
}
 
function updateDrawStats() {
  const dist = drawState.allCoords.length > 0 ? calcDist(drawState.allCoords) : 0;
  const elev = drawState.allCoords.length > 0 ? analyzeElevation(drawState.allCoords) : null;
  const pts  = drawState.points.length;
 
  // Desktop draw page
  const dd = document.getElementById('dsb-dist');  if (dd) dd.textContent = dist > 0 ? dist.toFixed(1) + ' km' : '—';
  const de = document.getElementById('dsb-elev');  if (de) de.textContent = elev ? elev.totalAscent + 'm' : '—';
  const dp = document.getElementById('dsb-pts');   if (dp) dp.textContent = pts;
  // Mobile draw page
  const md = document.getElementById('m-dsb-dist'); if (md) md.textContent = dist > 0 ? dist.toFixed(1) + ' km' : '—';
  const me = document.getElementById('m-dsb-elev'); if (me) me.textContent = elev ? elev.totalAscent + 'm' : '—';
  // Generate page draw overlay
  const od = document.getElementById('dmo-dist'); if (od) od.textContent = dist > 0 ? dist.toFixed(1) : '—';
  const oe = document.getElementById('dmo-elev'); if (oe) oe.textContent = elev ? elev.totalAscent + '' : '—';
  const op = document.getElementById('dmo-pts');  if (op) op.textContent = pts;
  const oh = document.getElementById('dmo-hint');
  if (oh) oh.textContent = pts > 0 ? `${pts} point(s) · ${dist.toFixed(1)} km` : 'Clique sur la carte pour commencer';
  // Info pill (draw page toolbar)
  const pill = document.getElementById('draw-info-pill');
  if (pill) pill.textContent = pts > 0 ? `✓ ${pts} point(s) — ${dist.toFixed(1)} km` : 'Clique sur la carte pour ajouter un point';
}
 
/* Invariant maintenu par toutes les fonctions ci-dessous :
   drawState.layers.length === drawState.points.length - 1,
   layers[k] = { coords, type } relie points[k] à points[k+1].
   type 'routed' = segment calculé par BRouter (clic manuel).
   type 'raw'    = segment issu d'un import GPX ou d'une édition locale (pas de re-routage réseau). */

function rebuildDrawGeometry() {
  const map = state.drawMap || getMap();
  drawState.allCoords = drawState.layers.flatMap(l => l.coords);
  if (drawState.routeLine) { try { map && map.removeLayer(drawState.routeLine); } catch {} drawState.routeLine = null; }
  if (map && drawState.allCoords.length) {
    drawState.routeLine = L.polyline(drawState.allCoords.map(c => [c[1], c[0]]), { color: '#BEA3FE', weight: 4, opacity: .95 }).addTo(map);
  }
  updateDrawStats();
}

function renderDrawMarkers() {
  const map = state.drawMap || getMap();
  if (!map) return;
  drawState.snapMarkers.forEach(m => { try { map.removeLayer(m); } catch {} });
  drawState.snapMarkers = drawState.points.map((pt, idx) => {
    const icon = L.divIcon({
      className: '',
      html: '<div style="width:14px;height:14px;border-radius:50%;background:#BEA3FE;border:3px solid #000000;box-shadow:0 2px 8px rgba(0,0,0,.5);cursor:grab"></div>',
      iconSize: [14, 14], iconAnchor: [7, 7]
    });
    const marker = L.marker([pt.lat, pt.lng], { icon, draggable: true }).addTo(map);
    marker.on('click', e2 => { e2.originalEvent.stopPropagation(); deleteDrawPoint(idx); });
    marker.on('dragend', () => { const ll = marker.getLatLng(); moveDrawPoint(idx, ll.lat, ll.lng); });
    return marker;
  });
}

async function rerouteDrawSegment(k) {
  const a = drawState.points[k], b = drawState.points[k + 1];
  if (!a || !b) return;
  const terrainEl = document.getElementById('draw-terrain') || document.getElementById('m-draw-terrain') || document.getElementById('draw2-terrain');
  const profile = getBRouterProfile(terrainEl?.value || 'mixed');
  try {
    const feat = await fetchBRouterMultiPoint([a, b], profile);
    drawState.layers[k] = { coords: feat.geometry.coordinates, type: 'routed' };
  } catch {
    showToast('⚠ Impossible de re-router ce segment — ligne droite utilisée', true);
    drawState.layers[k] = { coords: [[a.lng, a.lat, 0], [b.lng, b.lat, 0]], type: 'raw' };
  }
  rebuildDrawGeometry();
}

function moveDrawPoint(idx, lat, lng) {
  drawState.points[idx] = { lat, lng };
  // Un point déplacé fait toujours recalculer son (ses) segment(s) via BRouter,
  // même sur un tracé importé — l'utilisateur veut que ça suive les routes/sentiers.
  if (idx > 0) rerouteDrawSegment(idx - 1);
  if (idx < drawState.layers.length) rerouteDrawSegment(idx);
  rebuildDrawGeometry();
}

function deleteDrawPoint(idx) {
  const n = drawState.points.length;
  if (idx === n - 1) { drawRemoveLastPoint(); return; }
  if (idx === 0) {
    drawState.points.splice(0, 1);
    drawState.layers.splice(0, 1);
    rebuildDrawGeometry();
    renderDrawMarkers();
    return;
  }
  if (n <= 2) { showToast('Trace au moins 2 points', true); return; }
  const a = drawState.points[idx - 1], b = drawState.points[idx + 1];
  drawState.points.splice(idx, 1);
  drawState.layers.splice(idx - 1, 2, { coords: [[a.lng, a.lat, 0], [b.lng, b.lat, 0]], type: 'raw' });
  rebuildDrawGeometry();
  renderDrawMarkers();
  rerouteDrawSegment(idx - 1);
}

async function onMapClick(e) {
  if (!drawState.active) return;
  const pt = { lat: e.latlng.lat, lng: e.latlng.lng };
  const prevIdx = drawState.points.length - 1;
  drawState.points.push(pt);

  if (prevIdx >= 0) {
    const terrainEl = document.getElementById('draw-terrain') || document.getElementById('m-draw-terrain') || document.getElementById('draw2-terrain');
    const profile   = getBRouterProfile(terrainEl?.value || 'mixed');
    const prev = drawState.points[prevIdx];
    try {
      const feat = await fetchBRouterMultiPoint([prev, pt], profile);
      drawState.layers.push({ coords: feat.geometry.coordinates, type: 'routed' });
    } catch {
      showToast('⚠ Impossible de router ce segment — ligne droite utilisée', true);
      drawState.layers.push({ coords: [[prev.lng, prev.lat, 0], [pt.lng, pt.lat, 0]], type: 'raw' });
    }
  }
  rebuildDrawGeometry();
  renderDrawMarkers();
}

function drawRemoveLastPoint() {
  if (!drawState.points.length) return;
  drawState.points.pop();
  if (drawState.layers.length) drawState.layers.pop();
  rebuildDrawGeometry();
  renderDrawMarkers();
}

function drawUndo() { drawRemoveLastPoint(); }

/* ══════════════════════════════════════════════════
   IMPORT GPX (dans le mode dessin, tracé modifiable)
   ══════════════════════════════════════════════════ */
function decimateIndices(n, maxHandles) {
  if (n <= maxHandles) return Array.from({ length: n }, (_, i) => i);
  const idxs = [];
  const step = (n - 1) / (maxHandles - 1);
  for (let i = 0; i < maxHandles; i++) idxs.push(Math.round(i * step));
  return [...new Set(idxs)];
}

function parseGPXCoords(xmlText) {
  const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Fichier GPX illisible');
  let els = xml.querySelectorAll('trkpt');
  if (!els.length) els = xml.querySelectorAll('rtept');
  if (!els.length) els = xml.querySelectorAll('wpt');
  if (!els.length) throw new Error('Aucun point de tracé dans ce fichier GPX');
  const coords = [];
  els.forEach(p => {
    const lat = parseFloat(p.getAttribute('lat'));
    const lon = parseFloat(p.getAttribute('lon'));
    if (!isFinite(lat) || !isFinite(lon)) return;
    const eleNode = p.querySelector('ele');
    const ele = eleNode ? parseFloat(eleNode.textContent) : NaN;
    coords.push([lon, lat, isFinite(ele) ? ele : 0]);
  });
  return coords;
}

function triggerGPXImport(mobile) {
  document.getElementById(mobile ? 'gpx-import-input-m' : 'gpx-import-input-d')?.click();
}

async function handleGPXImportFile(evt, mobile) {
  const file = evt.target.files && evt.target.files[0];
  evt.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const coords = parseGPXCoords(text);
    if (coords.length < 2) throw new Error('Trace GPX trop courte (2 points min.)');
    importGPXTrack(coords, file.name.replace(/\.gpx$/i, ''), mobile);
  } catch (err) {
    showToast('⚠ ' + (err.message || 'Import GPX impossible'), true);
  }
}

function importGPXTrack(coords, suggestedName, mobile) {
  if (mobile) startDrawModeMobile();
  else switchGenPageMode('draw');

  drawClear();

  const idxs = decimateIndices(coords.length, 40);
  drawState.points = idxs.map(i => ({ lat: coords[i][1], lng: coords[i][0] }));
  drawState.layers = idxs.slice(0, -1).map((startI, k) => ({
    coords: coords.slice(startI, idxs[k + 1] + 1),
    type: 'raw'
  }));

  rebuildDrawGeometry();
  renderDrawMarkers();

  const map = state.drawMap || getMap();
  if (map && drawState.allCoords.length) {
    map.fitBounds(L.latLngBounds(drawState.allCoords.map(c => [c[1], c[0]])), { padding: [40, 40] });
  }

  const nameEl = mobile ? document.getElementById('m-draw-route-name') : document.getElementById('draw2-name');
  if (nameEl && suggestedName) nameEl.value = suggestedName;

  showToast('✓ GPX importé (' + coords.length + ' pts) — glisse ou tape un point pour le modifier', false, 4500);
}
 
function drawClear() {
  const map = state.drawMap || getMap();
  drawState.points = []; drawState.layers = []; drawState.allCoords = [];
  drawState.snapMarkers.forEach(m => { try { map.removeLayer(m); } catch {} });
  drawState.snapMarkers = [];
  if (drawState.routeLine) { try { map.removeLayer(drawState.routeLine); } catch {} drawState.routeLine = null; }
  updateDrawStats();
  ['draw-result-section', 'm-draw-result', 'draw2-result'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
}
 
function drawFinish(mobile = false) {
  if (!drawState.allCoords || drawState.allCoords.length < 2) { showToast('Trace au moins 2 points', true); return; }
  stopDrawMode();
  const nameEl = mobile
    ? document.getElementById('m-draw-route-name')
    : (document.getElementById('draw2-name') || document.getElementById('draw-route-name'));
  const name = nameEl?.value || 'Mon parcours';
  const elevation = analyzeElevation(drawState.allCoords);
  const route = { coords: drawState.allCoords, distKm: calcDist(drawState.allCoords), elevation, name, color: '#BEA3FE' };
  state.routes = [route];

  const targets = [
    { containerId: 'draw2-result',        canvasId: 'elev-canvas-draw-d' },
    { containerId: 'draw-result-section', canvasId: 'elev-canvas-draw-d' },
    { containerId: 'm-draw-result',       canvasId: 'elev-canvas-draw-m' }
  ];
  targets.forEach(({ containerId, canvasId }) => {
    const rs = document.getElementById(containerId); if (!rs) return;
    rs.innerHTML = `<div class="result-card" style="--rc-color:#BEA3FE;margin-top:0">
      <div class="result-header"><div class="route-color-dot" style="background:#BEA3FE"></div><div class="result-name">${escapeHtml(route.name)}</div></div>
      <div class="stats-row" style="margin-top:8px">
        <div class="stat-box"><div class="stat-val">${route.distKm.toFixed(1)}</div><div class="stat-label">km</div></div>
        <div class="stat-box"><div class="stat-val">+${elevation.totalAscent}</div><div class="stat-label">D+ m</div></div>
        <div class="stat-box"><div class="stat-val">${elevation.maxEle}</div><div class="stat-label">Alt max</div></div>
      </div>
      <div class="elevation-bar"><canvas id="${canvasId}" style="width:100%;height:32px"></canvas></div>
      <div class="result-actions">
        <button class="action-btn primary" onclick="openSaveModal(0)">💾 Sauvegarder</button>
        <button class="action-btn primary" onclick="downloadGPX(state.routes[0])">⬇ GPX</button>
      </div>
      <button class="action-btn garmin" style="width:100%;margin-top:4px;display:flex;align-items:center;justify-content:center;gap:6px" onclick="sendToGarmin(state.routes[0])"><img src="assets/icons/garmin-logo-tight.png" alt="" class="garmin-icon" width="20" height="20">Envoyer vers Garmin</button>
    </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const sub = elevation.elevations.filter((_, i) => i % Math.max(1, Math.floor(elevation.elevations.length / 80)) === 0);
      drawElev(canvasId, sub, '#BEA3FE');
    }));
  });

  const map = state.drawMap || getMap();
  if (drawState.routeLine && map) map.fitBounds(drawState.routeLine.getBounds(), { padding: [30, 30] });
  if (mobile) mobileNav('map');
  showToast('✓ Parcours créé — ' + route.distKm.toFixed(1) + ' km · D+ ' + elevation.totalAscent + 'm', false, 4000);
}
 
function drawFinishMobile() { drawFinish(true); }
 
/* ══════════════════════════════════════════════════
   UI HELPERS
   ══════════════════════════════════════════════════ */
function setStatus(msg, type = 'idle') {
  const txt = document.getElementById('status-text'); if (txt) txt.textContent = msg;
  const dot = document.getElementById('status-dot');  if (!dot) return;
  dot.className = 'status-dot';
  if (type === 'ready')   dot.classList.add('ready');
  if (type === 'loading') dot.classList.add('loading');
  if (type === 'error')   dot.classList.add('error');
}
 
function showToast(msg, isErr = false, ms = 3500) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = isErr ? 'err' : '';
  t.style.display = 'block';
  setTimeout(() => t.style.display = 'none', ms);
}
 
function closeModal(id) { document.getElementById(id).classList.remove('show'); }
 
document.querySelectorAll('.modal-backdrop').forEach(m =>
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('show'); })
);
/* ── SLIDE ANIMATIONS ── */
let resultsVisible = false;

function slideToResults() {
  const gen  = document.getElementById('tab-generate') || document.querySelector('.gen-panel');
  const rp   = document.getElementById('results-panel');
  const btnBack = document.getElementById('btn-show-results');
  if (rp) { rp.classList.add('slide-in'); }
  if (btnBack) btnBack.classList.remove('visible');
}

function slideBackToConfig() {
  const rp = document.getElementById('results-panel');
  const btnBack = document.getElementById('btn-show-results');
  if (rp) { rp.classList.remove('slide-in'); }
  // Afficher le bouton "Voir les parcours" si on a des routes
  if (state.routes && state.routes.length > 0) {
    if (btnBack) btnBack.classList.add('visible');
    renderRoutesMapOverlay(state.routes);
  }
}

function renderRoutesMapOverlay(routes) {
  const overlay = document.getElementById('routes-map-overlay');
  if (!overlay) return;
  overlay.innerHTML = '';
  if (!routes || !routes.length) { overlay.classList.remove('visible'); return; }
  routes.forEach((r, i) => {
    const pill = document.createElement('button');
    pill.className = 'rmo-pill' + (i === state.selectedRoute ? ' active' : '');
    pill.style.borderColor = i === state.selectedRoute ? r.color : '';
    pill.innerHTML = `<span class="rmo-dot" style="background:${r.color}"></span>${escapeHtml(r.name)}
      <span style="font-family:'Roboto Mono',monospace;font-size:10px;color:var(--text3);margin-left:4px">${r.distKm.toFixed(1)}km</span>`;
    pill.onclick = () => {
      selectRoute(i);
      document.querySelectorAll('.rmo-pill').forEach((p,j) => {
        p.classList.toggle('active', j === i);
        p.style.borderColor = j === i ? routes[j].color : '';
      });
    };
    overlay.appendChild(pill);
  });
  overlay.classList.add('visible');
}

/* ── PARTAGE COMMUNAUTÉ ── */
async function shareRouteCommunity(id) {
  const r = savedRoutes.find(x => x.id === id);
  if (!r) return;
  if (r.isPublic) {
    if (!confirm(`Retirer "${r.name}" de la communauté ?`)) return;
  } else {
    if (!confirm(`Partager "${r.name}" avec la communauté ?`)) return;
  }
  const newVal = !r.isPublic;
  const { error } = await sb.from('routes').update({ is_public: newVal }).eq('id', id).eq('user_id', currentUser.id);
  if (error) { showToast('Erreur : ' + toFrenchError(error.message), true); return; }
  r.isPublic = newVal;
  showToast(newVal ? '🌍 Parcours partagé à la communauté !' : '🔒 Parcours retiré de la communauté');
  renderSavedList();
}

/* ── TOGGLE PUBLIC/PRIVÉ ── */
async function toggleRoutePublic(id) {
  const r = savedRoutes.find(x => x.id === id);
  if (!r) return;
  const newVal = !r.isPublic;

  const { error } = await sb
    .from('routes')
    .update({ is_public: newVal })
    .eq('id', id)
    .eq('user_id', currentUser.id);

  if (error) { showToast('Erreur : ' + toFrenchError(error.message), true); return; }

  r.isPublic = newVal;
  showToast(newVal ? 'Parcours partagé dans l\'explorateur' : 'Parcours rendu privé');
  renderSavedList();
}

/* ══════════════════════════════════════════════════
   GENERATE ROUTES
   ══════════════════════════════════════════════════ */
async function generateRoutes() {
  const isM = isMobile();
  const btnD  = document.getElementById('btn-generate');
  const btnM  = document.getElementById('btn-generate-m');

  if (!isM) {
    const prog = document.getElementById('gen-progress-panel');
    const body = document.getElementById('gen-body');
    if (prog) prog.classList.add('active');
    if (body) body.style.display = 'none';
  }

  [btnD, btnM].forEach(b => {
    if (!b) return;
    b.disabled = true; b.classList.add('loading');
    b.textContent = 'Calcul…';
  });

  clearRoutes();
  showMapOverlay();

  const updateProgress = (stepNum, msg) => {
    const gm = document.getElementById('gp-msg'); if (gm) gm.textContent = msg;
    const mm = document.getElementById('mlo-msg'); if (mm) mm.textContent = msg;
    for (let i = 1; i <= 5; i++) {
      const s = document.getElementById('gps-' + i); if (!s) continue;
      s.classList.remove('active', 'done');
      if (i < stepNum) s.classList.add('done');
      if (i === stepNum) s.classList.add('active');
    }
  };

  try {
    const targetKm = getTargetDistance();
    const targetDP = getTargetElevation();
    const profile  = getBRouterProfile(state.terrain);
    const isTrail  = state.terrain === 'trail';

    const startTxt = (document.getElementById(isM ? 'm-input-start' : 'input-start')?.value || '').trim();
    const endTxt   = (document.getElementById(isM ? 'm-input-end'   : 'input-end'  )?.value || '').trim();

    let center = state.userCoords;
    if (!startTxt && !center) {
      updateProgress(1, 'Géolocalisation…');
      setStatus('GPS…', 'loading');
      center = await getUserLocation();
      state.userCoords = center;
    }

    const map = isMobile() ? state.mMap : state.map;
    let startCoords;

    if (startTxt) {
      updateProgress(1, 'Géocodage du départ…');
      setStatus('Géocodage…', 'loading');
      startCoords = await geocode(startTxt);
      state.markerStart = placeMarker(startCoords, 'Départ', '#BEA3FE', map);
    } else {
      startCoords = destPoint(center, .5 + Math.random() * 2.5, Math.random() * 360);
      if (map) {
        state.markerUser  = placeMarker(center,      'Vous',   '#8FD3FF', map);
        state.markerStart = placeMarker(startCoords, 'Départ', '#BEA3FE', map);
      }
    }
    if (map) map.setView([startCoords.lat, startCoords.lng], 13);

    if (endTxt) {
      updateProgress(2, 'Géocodage de l\'arrivée…');
      setStatus('Géocodage arrivée…', 'loading');
      const endC = await geocode(endTxt);
      state.markerEnd = placeMarker(endC, 'Arrivée', '#FFB86B', map);
      updateProgress(3, 'Calcul BRouter…');
      setStatus('Calcul BRouter…', 'loading');
      const feat = await fetchBRouterMultiPoint([startCoords, endC], profile);
      const coords = feat.geometry.coordinates;
      const route = {
        coords, elevation: analyzeElevation(coords),
        distKm: calcDist(coords), name: 'Itinéraire Direct',
        purity: isTrail ? analyzeTrailPurity(feat) : null
      };
      state.routes = [route];
      displayRoute(route, 0);
      selectRoute(0);
      if (!isM) { slideToResults(); populateResultsPanel(state.routes); }
      if (isM)  { renderPills([route]); mobileNav('map'); }
      setStatus(route.distKm.toFixed(1) + ' km · D+ ' + route.elevation.totalAscent + 'm', 'ready');

    } else {
      updateProgress(2, 'Recherche des meilleurs segments…');
      const angles = [0, 72, 144, 216, 288].map(a => a + (Math.random() - .5) * 20);
      const valid = [], backup = [];

      updateProgress(3, 'Calcul des boucles…');
      setStatus('Calcul des boucles…', 'loading');

      // Chaque angle tourne dans sa propre chaîne, en parallèle des 4 autres
      // (gros gain de temps : le réseau domine le coût, pas le CPU). La
      // correction d'échelle passe à la méthode de la sécante dès qu'on a 2
      // mesures — elle estime directement l'échelle qui annule l'erreur de
      // distance au lieu d'une simple règle de trois — ce qui converge plus
      // vite et permet un seuil de précision plus serré sans essai de plus.
      async function tryAngle(heading) {
        let scale = .95, att = 0;
        let prevScale = null, prevDistKm = null;
        while (att < 4 && valid.length < 3) {
          try {
            const feat     = await fetchBRouterMultiPoint(loopWpts(startCoords, targetKm, heading, scale), profile);
            const coords    = feat.geometry.coordinates;
            const distKm    = calcDist(coords);
            const elevation = analyzeElevation(coords);
            const purity    = isTrail ? analyzeTrailPurity(feat) : null;
            const eErr = Math.abs(elevation.totalAscent - targetDP);
            const dErr = Math.abs(distKm - targetKm) / targetKm;
            const trailOk = !isTrail || (purity && purity.pct <= 30);
            const cand = { coords, elevation, distKm, purity };
            const isDup = valid.some(v => routesSimilar(v, cand));
            if (eErr <= 45 && dErr < .13 && trailOk && !isDup) { valid.push(cand); break; }
            backup.push({ ...cand, score: eErr + dErr * 100 + (isTrail && purity ? Math.max(0, purity.pct - 30) * 2 : 0) });

            let nextScale;
            if (prevScale !== null && distKm !== prevDistKm) {
              const slope = (scale - prevScale) / (distKm - prevDistKm);
              nextScale = scale + slope * (targetKm - distKm);
            } else {
              nextScale = scale * (targetKm / distKm);
            }
            prevScale = scale; prevDistKm = distKm;
            if (elevation.totalAscent < targetDP && isTrail) nextScale *= 1.1;
            if (isTrail && purity && purity.pct > 30) nextScale *= 1.12;
            scale = Math.max(.3, Math.min(3, nextScale));
            att++;
            if (att < 4 && valid.length < 3) await delay(80);
          } catch { scale *= .8; att++; }
        }
      }

      await Promise.all(angles.map(tryAngle));

      updateProgress(4, 'Calcul de l\'altim\xe9trie…');
      await delay(200);
      updateProgress(5, 'Construction des itin\xe9raires…');

      let sel = valid.length ? valid.slice(0, 3) : backup.sort((a, b) => a.score - b.score).slice(0, 3);
      if (!valid.length) {
        const dedup = [];
        for (const r of sel) { if (!dedup.some(d => routesSimilar(d, r))) dedup.push(r); }
        sel = dedup.slice(0, 3);
        showToast(isTrail ? 'Zone peu bois\xe9e — meilleurs sentiers affich\xe9s.' : 'D\xe9nivel\xe9 exact indisponible.', false, 5000);
      }

      sel.forEach((r, i) => r.name = ROUTE_NAMES[i % ROUTE_NAMES.length]);
      state.routes = sel;
      sel.forEach((r, i) => displayRoute(r, i));

      if (!sel.length) {
        const emptyMsg = isTrail
          ? 'Aucun sentier trouvé — essaie une autre zone ou réduis la distance.'
          : 'Aucun parcours généré — modifie les critères et réessaie.';
        showToast(emptyMsg, true, 6000);
        const empEl = `<div class="saved-empty" style="padding:24px 16px">
          <span class="empty-icon"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="3,17 8,9 12,13 16,6 21,11" stroke-dasharray="3 4"/></svg></span>
          <h3>Aucun parcours trouvé</h3>
          <p style="font-size:13px">${escapeHtml(emptyMsg)}</p>
          <button class="btn-secondary" style="margin-top:12px;font-size:12px" onclick="slideBackToConfig()">← Modifier les critères</button>
        </div>`;
        if (!isM) { slideToResults(); document.getElementById('rp-cards-list').innerHTML = empEl; }
      } else {
        selectRoute(0);
        if (!isM) {
          slideToResults();
          populateResultsPanel(sel);
        }
        if (isM) { renderPills(sel); mobileNav('map'); }
      }

      setStatus(sel.length ? sel.length + ' boucle(s) générée(s)' : 'Aucun résultat', sel.length ? 'ready' : 'error');
    }

  } catch (err) {
    const msg = formatBRouterError(err);
    setStatus(msg, 'error');
    showToast(msg, true);
  } finally {
    hideMapOverlay();
    [btnD, btnM].forEach(b => {
      if (!b) return;
      b.disabled = false; b.classList.remove('loading');
      b.textContent = 'Générer les parcours →';
    });
    const prog = document.getElementById('gen-progress-panel');
    if (prog) prog.classList.remove('active');
    const body = document.getElementById('gen-body');
    if (body) body.style.display = '';
  }
}

/* ── PEUPLER LE PANNEAU RÉSULTATS ── */
function populateResultsPanel(routes) {
  const list = document.getElementById('rp-cards-list');
  const sub  = document.getElementById('rp-subtitle');
  if (!list) return;
  if (sub) sub.textContent = routes.length + ' itinéraire(s) trouvé(s)';

  list.innerHTML = '';
  routes.forEach((route, idx) => {
    const terrainLabel = { trail: 'Trail pur', road: 'Route', mixed: 'Mixte', any: 'Mixte' }[state.terrain] || 'Mixte';
    const terrainBadgeClass = { trail: 'trail', road: 'road', mixed: 'mixed', any: 'mixed' }[state.terrain] || 'mixed';
    const card = document.createElement('div');
    card.className = 'rp-card' + (idx === 0 ? ' selected' : '');
    card.id = 'rp-card-' + idx;
    card.style.setProperty('--rc-color', route.color);
    card.onclick = () => {
      document.querySelectorAll('.rp-card').forEach((c,i) => c.classList.toggle('selected', i === idx));
      selectRoute(idx);
    };
    card.innerHTML = `
      <div class="rp-card-head">
        <div class="rp-card-dot" style="background:${route.color}"></div>
        <div class="rp-card-name">${escapeHtml(route.name)}</div>
        <span class="terrain-badge ${terrainBadgeClass}">${terrainLabel}</span>
      </div>
      <div class="rp-stats">
        <div class="rp-stat distance"><div class="rp-stat-val">${route.distKm.toFixed(1)}</div><div class="rp-stat-lbl">km</div></div>
        <div class="rp-stat elevation"><div class="rp-stat-val">+${route.elevation.totalAscent}</div><div class="rp-stat-lbl">D+ m</div></div>
        <div class="rp-stat"><div class="rp-stat-val">${route.elevation.maxEle}</div><div class="rp-stat-lbl">max</div></div>
        <div class="rp-stat"><div class="rp-stat-val">${route.elevation.minEle}</div><div class="rp-stat-lbl">min</div></div>
      </div>
      <div class="rp-elev"><canvas id="rp-elev-${idx}" style="width:100%;height:36px"></canvas></div>
      <div class="rp-actions">
        <button class="rp-btn" onclick="event.stopPropagation();zoomRoute(${idx})">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          Centrer
        </button>
        <button class="rp-btn save" onclick="event.stopPropagation();openSaveModal(${idx})">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          Sauvegarder
        </button>
        <button class="rp-btn" onclick="event.stopPropagation();downloadGPX(state.routes[${idx}])">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          GPX
        </button>
        <button class="rp-btn garmin" onclick="event.stopPropagation();sendToGarmin(state.routes[${idx}])">
          <img src="assets/icons/garmin-logo-tight.png" alt="" class="garmin-icon" width="16" height="16">
          Garmin
        </button>
      </div>`;
    list.appendChild(card);
    // Dessiner le profil altimétrique
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const sub2 = route.elevation.elevations.filter((_, i) => i % Math.max(1, Math.floor(route.elevation.elevations.length / 80)) === 0);
      drawElev('rp-elev-' + idx, sub2, route.color);
    }));
  });
  // Mettre à jour aussi l'overlay flottant
  renderRoutesMapOverlay(routes);
}

function updateGenUI() {
  const next = document.getElementById('btn-generate');
  if (next) { next.textContent = 'Générer les parcours →'; next.disabled = false; }
}

function handleGenNext() { generateRoutes(); }
function stepBack() {}
function resetGenSteps() { slideBackToConfig(); }

 
/* ══════════════════════════════════════════════════
   GENERATE PAGE — MODE SWITCHING
   ══════════════════════════════════════════════════ */
function switchGenPageMode(mode) {
  if (!mapInitialized) { initMap(); mapInitialized = true; }

  const configPanel = document.getElementById('gen-config-panel');
  const drawPanel   = document.getElementById('gen-draw-panel');

  if (mode === 'draw') {
    // Hide results panel if open
    const rp = document.getElementById('results-panel');
    if (rp) rp.classList.remove('slide-in');
    const bsr = document.getElementById('btn-show-results');
    if (bsr) bsr.classList.remove('visible');

    // Swap panels
    if (configPanel) configPanel.classList.add('hidden');
    if (drawPanel)   drawPanel.classList.add('active');

    // Show draw toolbar buttons
    const mftUndo  = document.getElementById('mft-undo');
    const mftClear = document.getElementById('mft-clear');
    if (mftUndo)  mftUndo.style.display  = '';
    if (mftClear) mftClear.style.display = '';

    // Reset and activate draw on main map
    drawClear();
    drawState.active = true;
    if (state.map) {
      state.map.on('click', onMapClick);
      state.map.getContainer().style.cursor = 'crosshair';
    }

    // Sync segmented buttons on config panel (for when we return)
    document.getElementById('gmt-gen')?.classList.remove('active');
    document.getElementById('gmt-draw')?.classList.add('active');

  } else {
    // Swap panels back
    if (configPanel) configPanel.classList.remove('hidden');
    if (drawPanel)   drawPanel.classList.remove('active');

    // Hide draw toolbar buttons
    const mftUndo  = document.getElementById('mft-undo');
    const mftClear = document.getElementById('mft-clear');
    if (mftUndo)  mftUndo.style.display  = 'none';
    if (mftClear) mftClear.style.display = 'none';

    // Deactivate draw
    drawState.active = false;
    if (state.map) {
      state.map.off('click', onMapClick);
      state.map.getContainer().style.cursor = '';
    }
    drawClear();

    document.getElementById('gmt-gen')?.classList.add('active');
    document.getElementById('gmt-draw')?.classList.remove('active');
  }
}

function exitMapDrawMode() {
  switchGenPageMode('generate');
}

function exitMapDrawFinish() {
  if (!drawState.allCoords || drawState.allCoords.length < 2) {
    showToast('Trace au moins 2 points', true); return;
  }
  const name = document.getElementById('draw2-name')?.value?.trim() || 'Mon tracé';
  const elevation = analyzeElevation(drawState.allCoords);
  const route = {
    coords: drawState.allCoords,
    distKm: calcDist(drawState.allCoords),
    elevation, name, color: '#BEA3FE'
  };
  state.routes = [route];

  // Stop drawing but keep the polyline visible
  drawState.active = false;
  if (state.map) {
    state.map.off('click', onMapClick);
    state.map.getContainer().style.cursor = '';
  }

  // Show result card in overlay
  const res = document.getElementById('draw2-result');
  if (res) {
    res.innerHTML = `<div style="background:var(--accent);border:1px solid rgba(0,0,0,.12);border-radius:var(--r-md);padding:12px;margin-top:2px">
      <div style="font-family:'Anton',sans-serif;font-weight:400;font-size:13px;margin-bottom:4px;color:var(--text);text-transform:uppercase;letter-spacing:.04em">${name}</div>
      <div style="font-family:'Roboto Mono',monospace;font-size:10px;color:var(--text3);margin-bottom:8px">${route.distKm.toFixed(1)} km · D+${elevation.totalAscent}m</div>
      <div style="display:flex;gap:5px">
        <button class="dmo-btn accent" style="flex:1" onclick="openSaveModal(0)">💾 Sauvegarder</button>
        <button class="dmo-btn" style="flex:1" onclick="downloadGPX(state.routes[0])">⬇ GPX</button>
      </div>
    </div>`;
  }

  if (state.map && drawState.routeLine) {
    state.map.fitBounds(drawState.routeLine.getBounds(), { padding: [40, 40] });
  }
  showToast('✓ ' + name + ' — ' + route.distKm.toFixed(1) + ' km · D+' + elevation.totalAscent + 'm', false, 4000);
}

/* ══════════════════════════════════════════════════
   TERRAIN + TILE PILL HELPERS
   ══════════════════════════════════════════════════ */
function setTerrainPill(t, el) {
  document.querySelectorAll('#terrain-pills-gen .terrain-pill').forEach(p => p.classList.remove('selected'));
  if (el) el.classList.add('selected');
  setTerrain(t, null);
  updateMobilePeekSummary();
}

function setTerrainPillDraw(t, el) {
  document.querySelectorAll('#terrain-pills-draw .terrain-pill').forEach(p => p.classList.remove('selected'));
  if (el) el.classList.add('selected');
  const sel = document.getElementById('draw2-terrain');
  if (sel) sel.value = t;
}

function setTilePill(n, el) {
  document.querySelectorAll('#map-style-pills-gen .msp-pill').forEach(p => p.classList.remove('selected'));
  if (el) el.classList.add('selected');
  setTileFromSelect(n);
}

function toggleElevPanel() {
  const panel = document.getElementById('elev-panel');
  const chevron = document.getElementById('elev-chevron');
  if (!panel) return;
  const isOpen = panel.classList.toggle('visible');
  if (chevron) chevron.style.transform = isOpen ? 'rotate(180deg)' : '';
}

function updateMobilePeekSummary() {
  const el = document.getElementById('peek-summary');
  if (!el) return;
  const dist  = document.getElementById('mc-dist-val')?.textContent || '—';
  const elev  = document.getElementById('mc-elev-val')?.textContent || '—';
  const pill  = document.querySelector('#terrain-pills-gen .terrain-pill.selected');
  const label = pill ? pill.textContent.replace(/[^a-zA-ZÀ-ÿ\s]/g,'').trim() : 'Mixte';
  el.textContent = dist + ' km · ' + label + ' · D+' + elev + 'm';
}

/* ── KEYBOARD SHORTCUTS ── */
document.addEventListener('keydown', e => {
  const active = document.activeElement;
  const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');
  const onGenPage = document.getElementById('page-generate')?.classList.contains('active');
  if (!onGenPage) return;

  if (e.ctrlKey && e.key === 'z') {
    e.preventDefault();
    if (drawState.active) drawUndo();
  } else if (e.ctrlKey && e.key === 'Enter') {
    e.preventDefault();
    const configPanel = document.getElementById('gen-config-panel');
    if (configPanel && !configPanel.classList.contains('hidden')) generateRoutes();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    if (drawState.active) switchGenPageMode('generate');
    else {
      const rp = document.getElementById('results-panel');
      if (rp && rp.classList.contains('slide-in')) slideBackToConfig();
    }
  } else if (!isInput && e.key.toLowerCase() === 'm') {
    e.preventDefault();
    const configPanel = document.getElementById('gen-config-panel');
    if (configPanel && !configPanel.classList.contains('hidden')) switchGenPageMode('draw');
    else switchGenPageMode('generate');
  }
});

/* ── SYNC SLIDERS → PEEK ROW ── */
document.addEventListener('input', e => {
  if (e.target.id === 'input-distance' || e.target.id === 'slider-elev') {
    updateMobilePeekSummary();
  }
});

/* ══════════════════════════════════════════════════
   LANCEMENT
   ══════════════════════════════════════════════════ */
/* ── MAP LOADING OVERLAY HELPERS ── */
const _MLO_MSGS = ['Analyse du terrain…','Recherche des sentiers…','Optimisation du dénivelé…','Construction des boucles…'];
let _mloInterval = null;

function showMapOverlay() {
  const el = document.getElementById('map-loading-overlay');
  if (!el) return;
  el.classList.add('visible');
  let i = 0;
  clearInterval(_mloInterval);
  _mloInterval = setInterval(() => {
    i = (i + 1) % _MLO_MSGS.length;
    const m = document.getElementById('mlo-msg');
    if (m) m.textContent = _MLO_MSGS[i];
  }, 1500);
}

function hideMapOverlay() {
  clearInterval(_mloInterval);
  const el = document.getElementById('map-loading-overlay');
  if (el) el.classList.remove('visible');
}

boot();

/* ── RESIZE / ORIENTATION ── */
let _resizeTimer = null;
function onGlobalResize() {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => {
    [state.map, state.mMap, state.drawMap, state.homeMap, state.explorerMap]
      .filter(Boolean).forEach(m => { try { m.invalidateSize(); } catch {} });
  }, 120);
}
window.addEventListener('resize', onGlobalResize);
window.addEventListener('orientationchange', onGlobalResize);

/* ── SERVICE WORKER ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
