<?php
/* Copie ce fichier en config.php sur l'hébergement OVH (jamais commité, jamais dans GitHub)
   et remplis les vraies valeurs. config.php est ignoré par git (voir .gitignore). */

// Même URL que dans wrangler.toml (PUBLIC_BASE_URL côté Cloudflare)
define('SUPABASE_URL', 'https://zkabmvyiiexuxspywqyi.supabase.co');

// La clé service_role de Supabase (PAS la clé anon). Visible dans
// Supabase → Project Settings → API → service_role key.
// Cette clé bypass les policies RLS : elle ne doit JAMAIS être exposée
// côté navigateur, seulement utilisée ici, côté serveur PHP.
define('SUPABASE_SERVICE_ROLE_KEY', 'à remplir');

// Mot de passe pour accéder au dashboard. Génère le hash avec :
// php -r "echo password_hash('TON_MOT_DE_PASSE', PASSWORD_DEFAULT);"
define('DASHBOARD_PASSWORD_HASH', 'à remplir');
