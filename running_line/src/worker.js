/* ══════════════════════════════════════════════════
   Worker Running Line — routes API + assets statiques
   ══════════════════════════════════════════════════
   Toute la logique Garmin (OAuth2 PKCE) doit tourner ici, côté serveur :
   le client_secret ne doit jamais apparaître côté navigateur (voir
   OAuth2PKCE_2.0.pdf fourni par Garmin). Tout le reste (HTML/CSS/JS/assets)
   continue d'être servi tel quel via le binding ASSETS.

   Variables d'environnement attendues (wrangler.toml / wrangler secret) :
   - GARMIN_CLIENT_ID          (var, public)
   - GARMIN_CLIENT_SECRET      (secret)
   - SUPABASE_URL              (var)
   - SUPABASE_ANON_KEY         (var, public — sert à vérifier le JWT utilisateur)
   - SUPABASE_SERVICE_ROLE_KEY (secret — bypass RLS pour écrire les tokens Garmin)
   - PUBLIC_BASE_URL           (var, ex: https://running-line.fr)
   - DASHBOARD_PASSWORD        (secret — mot de passe du dashboard interne /dashboard)
*/

const GARMIN_AUTHORIZE_URL = 'https://connect.garmin.com/oauth2Confirm';
const GARMIN_TOKEN_URL     = 'https://diauth.garmin.com/di-oauth2-service/oauth/token';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    try {
      if (url.pathname === '/api/garmin/start' && request.method === 'GET') {
        return await handleStart(request, url, env);
      }
      if (url.pathname === '/api/garmin/callback' && request.method === 'GET') {
        return await handleCallback(url, env);
      }
      if (url.pathname === '/api/garmin/disconnect' && request.method === 'POST') {
        return await handleDisconnect(request, env);
      }
      if (url.pathname === '/api/garmin/push-course' && request.method === 'POST') {
        return await handlePushCourse(request, env);
      }
      if (url.pathname === '/dashboard' && request.method === 'GET') {
        return await handleDashboard(request, env);
      }
      if (url.pathname === '/api/garmin/webhook/deregistration' && request.method === 'POST') {
        return await handleDeregistration(request, env);
      }
      if (url.pathname === '/api/garmin/webhook/permissions' && request.method === 'POST') {
        return await handlePermissionsChange(request, env);
      }
    } catch (err) {
      console.error('garmin route error', err);
      return new Response('Internal error', { status: 500 });
    }

    /* Tout le reste = fichiers statiques (app.html, styles.css, app.js, index.html, etc.) */
    return env.ASSETS.fetch(request);
  }
};

/* ── Helpers PKCE ── */

function base64url(bytes) {
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomString(len) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return base64url(bytes).slice(0, len);
}

async function sha256Base64url(input) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return base64url(new Uint8Array(digest));
}

/* ── Auth : identifie l'utilisateur Running Line à partir de son JWT Supabase ── */

async function getSupabaseUser(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  const headerToken = authHeader.replace(/^Bearer\s+/i, '');
  // /api/garmin/start est ouvert par navigation plein écran (pas un fetch()),
  // donc impossible d'y joindre un header Authorization : on accepte aussi le
  // token en query string dans ce cas précis.
  const queryToken = new URL(request.url).searchParams.get('access_token') || '';
  const token = headerToken || queryToken;
  if (!token) return null;

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY }
  });
  if (!res.ok) return null;
  return res.json(); // { id, email, ... }
}

/* ── STEP 1 : démarre le flow OAuth2 PKCE ── */

async function handleStart(request, url, env) {
  const user = await getSupabaseUser(request, env);
  if (!user) return new Response('Unauthorized', { status: 401 });

  const codeVerifier = randomString(64);
  const codeChallenge = await sha256Base64url(codeVerifier);
  // Préfixe 'p_' = flow ouvert dans un popup (bouton "Envoyer vers Garmin") :
  // le callback doit le rediriger vers un hash dédié que boot() reconnaît
  // pour se refermer tout seul au lieu d'afficher l'app dans le popup.
  const isPopup = url.searchParams.get('popup') === '1';
  const state = (isPopup ? 'p_' : '') + randomString(32);

  const upsert = await fetch(`${env.SUPABASE_URL}/rest/v1/garmin_oauth_state`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({ state, user_id: user.id, code_verifier: codeVerifier })
  });
  if (!upsert.ok) {
    console.error('failed to store oauth state', await upsert.text());
    return new Response('Failed to start Garmin connection', { status: 502 });
  }

  const redirectUri = `${env.PUBLIC_BASE_URL}/api/garmin/callback`;
  const authorizeUrl = new URL(GARMIN_AUTHORIZE_URL);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('client_id', env.GARMIN_CLIENT_ID);
  authorizeUrl.searchParams.set('code_challenge', codeChallenge);
  authorizeUrl.searchParams.set('code_challenge_method', 'S256');
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('state', state);

  return Response.redirect(authorizeUrl.toString(), 302);
}

/* ── STEP 2 : callback Garmin -> échange code contre token ── */

async function handleCallback(url, env) {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return Response.redirect(`${env.PUBLIC_BASE_URL}/app#garmin-error`, 302);

  // Le préfixe 'p_' posé par handleStart indique que le flow vient du popup
  // "Envoyer vers Garmin" : le hash de retour doit le dire à boot().
  const suffix = state.startsWith('p_') ? '-popup' : '';

  const stateRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/garmin_oauth_state?state=eq.${encodeURIComponent(state)}&select=*`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
      }
    }
  );
  const rows = await stateRes.json();
  const stateRow = rows && rows[0];
  if (!stateRow) return Response.redirect(`${env.PUBLIC_BASE_URL}/app#garmin-error${suffix}`, 302);

  const redirectUri = `${env.PUBLIC_BASE_URL}/api/garmin/callback`;
  const basicAuth = btoa(`${env.GARMIN_CLIENT_ID}:${env.GARMIN_CLIENT_SECRET}`);

  const tokenRes = await fetch(GARMIN_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: env.GARMIN_CLIENT_ID,
      client_secret: env.GARMIN_CLIENT_SECRET,
      code,
      code_verifier: stateRow.code_verifier,
      redirect_uri: redirectUri
    })
  });

  if (!tokenRes.ok) {
    console.error('garmin token exchange failed', await tokenRes.text());
    return Response.redirect(`${env.PUBLIC_BASE_URL}/app#garmin-error${suffix}`, 302);
  }
  const token = await tokenRes.json();

  const idRes = await fetch('https://apis.garmin.com/partner-gateway/rest/user/id', {
    headers: { Authorization: `Bearer ${token.access_token}` }
  });
  const { userId: garminUserId } = await idRes.json();

  const now = Date.now();
  const expiresAt = new Date(now + token.expires_in * 1000).toISOString();
  const refreshExpiresAt = new Date(now + token.refresh_token_expires_in * 1000).toISOString();

  await fetch(`${env.SUPABASE_URL}/rest/v1/garmin_connections`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    },
    body: JSON.stringify({
      user_id: stateRow.user_id,
      garmin_user_id: garminUserId,
      access_token: token.access_token,
      refresh_token: token.refresh_token,
      scope: token.scope,
      expires_at: expiresAt,
      refresh_token_expires_at: refreshExpiresAt,
      updated_at: new Date(now).toISOString()
    })
  });

  await fetch(`${env.SUPABASE_URL}/rest/v1/garmin_oauth_state?state=eq.${encodeURIComponent(state)}`, {
    method: 'DELETE',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
    }
  });

  return Response.redirect(`${env.PUBLIC_BASE_URL}/app#garmin-connected${suffix}`, 302);
}

/* ── Déconnexion volontaire (bouton côté app) ── */

async function handleDisconnect(request, env) {
  const user = await getSupabaseUser(request, env);
  if (!user) return new Response('Unauthorized', { status: 401 });

  const connRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/garmin_connections?user_id=eq.${user.id}&select=access_token`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
      }
    }
  );
  const rows = await connRes.json();
  const accessToken = rows && rows[0] && rows[0].access_token;

  if (accessToken) {
    await fetch('https://apis.garmin.com/partner-gateway/rest/user/registration', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  }

  await fetch(`${env.SUPABASE_URL}/rest/v1/garmin_connections?user_id=eq.${user.id}`, {
    method: 'DELETE',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
    }
  });

  return new Response(null, { status: 204 });
}

/* ── Envoi d'un parcours comme "course" Garmin Connect (Courses API v1) ── */

const GARMIN_COURSES_URL = 'https://apis.garmin.com/training-api/courses/v1/course';

async function refreshGarminToken(conn, env) {
  const basicAuth = btoa(`${env.GARMIN_CLIENT_ID}:${env.GARMIN_CLIENT_SECRET}`);
  const res = await fetch(GARMIN_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: conn.refresh_token })
  });
  if (!res.ok) {
    console.error('garmin token refresh failed', await res.text());
    return null;
  }
  const token = await res.json();
  const now = Date.now();
  await fetch(`${env.SUPABASE_URL}/rest/v1/garmin_connections?user_id=eq.${conn.user_id}`, {
    method: 'PATCH',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({
      access_token: token.access_token,
      refresh_token: token.refresh_token,
      expires_at: new Date(now + token.expires_in * 1000).toISOString(),
      refresh_token_expires_at: new Date(now + token.refresh_token_expires_in * 1000).toISOString(),
      updated_at: new Date(now).toISOString()
    })
  });
  return token.access_token;
}

async function handlePushCourse(request, env) {
  const user = await getSupabaseUser(request, env);
  if (!user) return new Response('Unauthorized', { status: 401 });

  const connRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/garmin_connections?user_id=eq.${user.id}&select=*`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
      }
    }
  );
  const rows = await connRes.json();
  const conn = rows && rows[0];
  if (!conn) return new Response('Garmin not connected', { status: 404 });

  let accessToken = conn.access_token;
  if (new Date(conn.expires_at).getTime() < Date.now() + 60_000) {
    accessToken = await refreshGarminToken(conn, env);
    if (!accessToken) return new Response('Failed to refresh Garmin token', { status: 502 });
  }

  let course;
  try {
    course = await request.json();
  } catch {
    return new Response('Invalid JSON body', { status: 400 });
  }
  delete course.courseId;

  const res = await fetch(GARMIN_COURSES_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(course)
  });

  const text = await res.text();
  return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json' } });
}

/* ── Dashboard interne (stats Supabase), protégé par Basic Auth ── */

async function supabaseCount(env, table, filter = '') {
  const url = `${env.SUPABASE_URL}/rest/v1/${table}?select=id${filter ? '&' + filter : ''}`;
  const res = await fetch(url, {
    method: 'HEAD',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      Prefer: 'count=exact'
    }
  });
  const range = res.headers.get('content-range'); // ex: "0-24/137"
  const m = range && range.match(/\/(\d+)$/);
  return m ? parseInt(m[1], 10) : null;
}

function renderDashboard(stats) {
  const v = x => (x === null ? '—' : x);
  const card = (label, value) =>
    `<div class="card"><div class="label">${label}</div><div class="value">${v(value)}</div></div>`;
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>Running Line — Dashboard</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, sans-serif; background:#131218; color:#f2f2f2; margin:0; padding:24px; }
  .wrap { max-width:760px; margin:0 auto; }
  h1 { font-size:20px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:14px; }
  .card { background:#1D1B24; border-radius:12px; padding:18px; }
  .card .label { font-size:11px; text-transform:uppercase; letter-spacing:.08em; color:#9a97a3; margin-bottom:8px; }
  .card .value { font-size:28px; font-weight:bold; color:#F0FB6B; }
  .note { font-size:12px; color:#9a97a3; margin-top:28px; }
</style></head>
<body><div class="wrap">
  <h1>Running Line — Dashboard</h1>
  <div class="grid">
    ${card('Utilisateurs', stats.users)}
    ${card('Parcours sauvegardés', stats.routes)}
    ${card('Parcours publics', stats.publicRoutes)}
    ${card('Comptes Garmin connectés', stats.garminConnected)}
  </div>
  <p class="note">Données lues en direct depuis Supabase. Recharge la page pour mettre à jour.</p>
</div></body></html>`;
}

async function handleDashboard(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  const expected = 'Basic ' + btoa('admin:' + env.DASHBOARD_PASSWORD);
  if (authHeader !== expected) {
    return new Response('Authentication required', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="Running Line Dashboard"' }
    });
  }

  const [users, routes, publicRoutes, garminConnected] = await Promise.all([
    supabaseCount(env, 'profiles'),
    supabaseCount(env, 'routes'),
    supabaseCount(env, 'routes', 'is_public=eq.true'),
    supabaseCount(env, 'garmin_connections')
  ]);

  return new Response(renderDashboard({ users, routes, publicRoutes, garminConnected }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

/* ── Notifications PUSH Garmin : désinscription / changement de permissions ── */

async function handleDeregistration(request, env) {
  const body = await request.json();
  const ids = (body.deregistrations || []).map(d => d.userId);
  for (const garminUserId of ids) {
    await fetch(
      `${env.SUPABASE_URL}/rest/v1/garmin_connections?garmin_user_id=eq.${encodeURIComponent(garminUserId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
        }
      }
    );
  }
  return new Response(null, { status: 200 });
}

async function handlePermissionsChange(request, env) {
  const body = await request.json();
  const changes = body.userPermissionsChange || [];
  for (const change of changes) {
    await fetch(
      `${env.SUPABASE_URL}/rest/v1/garmin_connections?garmin_user_id=eq.${encodeURIComponent(change.userId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ scope: change.permissions.join(' '), updated_at: new Date().toISOString() })
      }
    );
  }
  return new Response(null, { status: 200 });
}
