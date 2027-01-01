<?php
session_start();
require __DIR__ . '/config.php';

/* ── Authentification simple par mot de passe ── */
if (isset($_POST['password'])) {
    if (password_verify($_POST['password'], DASHBOARD_PASSWORD_HASH)) {
        $_SESSION['rl_dashboard_auth'] = true;
    } else {
        $loginError = 'Mot de passe incorrect.';
    }
}
if (isset($_GET['logout'])) {
    session_destroy();
    header('Location: index.php');
    exit;
}

if (empty($_SESSION['rl_dashboard_auth'])) {
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Running Line — Dashboard</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, sans-serif; background:#131218; color:#f2f2f2; display:flex; align-items:center; justify-content:center; height:100vh; margin:0; }
  form { background:#1D1B24; padding:32px; border-radius:12px; width:280px; }
  h1 { font-size:18px; margin:0 0 20px; }
  input { width:100%; box-sizing:border-box; padding:10px; border-radius:6px; border:1px solid #333; background:#131218; color:#fff; margin-bottom:12px; }
  button { width:100%; padding:10px; border-radius:6px; border:none; background:#F0FB6B; color:#000; font-weight:bold; cursor:pointer; }
  .error { color:#ff6b6b; font-size:13px; margin-bottom:12px; }
</style>
</head>
<body>
  <form method="post">
    <h1>Running Line — Dashboard</h1>
    <?php if (!empty($loginError)): ?><p class="error"><?= htmlspecialchars($loginError) ?></p><?php endif; ?>
    <input type="password" name="password" placeholder="Mot de passe" autofocus required>
    <button type="submit">Entrer</button>
  </form>
</body>
</html>
<?php
    exit;
}

/* ── Helpers Supabase ── */

function supabaseCount($table, $filter = '') {
    $url = SUPABASE_URL . '/rest/v1/' . $table . '?select=id' . ($filter ? '&' . $filter : '');
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => 'HEAD',
        CURLOPT_NOBODY => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER => true,
        CURLOPT_HTTPHEADER => [
            'apikey: ' . SUPABASE_SERVICE_ROLE_KEY,
            'Authorization: Bearer ' . SUPABASE_SERVICE_ROLE_KEY,
            'Prefer: count=exact',
        ],
    ]);
    $res = curl_exec($ch);
    curl_close($ch);
    if ($res && preg_match('#Content-Range:\s*\S+/(\d+)#i', $res, $m)) {
        return (int) $m[1];
    }
    return null;
}

$usersCount      = supabaseCount('profiles');
$routesCount     = supabaseCount('routes');
$publicRoutes    = supabaseCount('routes', 'is_public=eq.true');
$garminConnected = supabaseCount('garmin_connections');

function statVal($v) { return $v === null ? '—' : $v; }
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Running Line — Dashboard</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, sans-serif; background:#131218; color:#f2f2f2; margin:0; padding:24px; }
  .wrap { max-width:760px; margin:0 auto; }
  header { display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; }
  h1 { font-size:20px; margin:0; }
  a.logout { color:#BEA3FE; font-size:12px; text-decoration:none; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:14px; }
  .card { background:#1D1B24; border-radius:12px; padding:18px; }
  .card .label { font-size:11px; text-transform:uppercase; letter-spacing:.08em; color:#9a97a3; margin-bottom:8px; }
  .card .value { font-size:28px; font-weight:bold; color:#F0FB6B; }
  .note { font-size:12px; color:#9a97a3; margin-top:28px; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>Running Line — Dashboard</h1>
    <a class="logout" href="?logout=1">Se déconnecter</a>
  </header>
  <div class="grid">
    <div class="card"><div class="label">Utilisateurs</div><div class="value"><?= statVal($usersCount) ?></div></div>
    <div class="card"><div class="label">Parcours sauvegardés</div><div class="value"><?= statVal($routesCount) ?></div></div>
    <div class="card"><div class="label">Parcours publics</div><div class="value"><?= statVal($publicRoutes) ?></div></div>
    <div class="card"><div class="label">Comptes Garmin connectés</div><div class="value"><?= statVal($garminConnected) ?></div></div>
  </div>
  <p class="note">Données lues en direct depuis Supabase. Rafraîchis la page pour mettre à jour.</p>
</div>
</body>
</html>
