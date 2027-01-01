-- À exécuter une fois dans le SQL Editor de Supabase (projet Running Line).
-- Intégration Garmin Connect (OAuth2 PKCE) : stockage des tokens par utilisateur
-- et des états temporaires PKCE le temps de l'échange authorization_code -> token.

create table if not exists public.garmin_connections (
  user_id                   uuid primary key references auth.users(id) on delete cascade,
  garmin_user_id            text not null,
  access_token              text not null,
  refresh_token             text not null,
  scope                     text not null,
  expires_at                timestamptz not null,
  refresh_token_expires_at  timestamptz not null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

alter table public.garmin_connections enable row level security;

-- Un utilisateur ne peut lire/supprimer que sa propre connexion Garmin.
-- Les écritures (insert/update) se font uniquement depuis le Worker avec la
-- clé service_role, qui bypass RLS — pas de policy insert/update pour les
-- utilisateurs eux-mêmes.
create policy "select own garmin connection"
  on public.garmin_connections for select
  using (auth.uid() = user_id);

create policy "delete own garmin connection"
  on public.garmin_connections for delete
  using (auth.uid() = user_id);

-- États PKCE temporaires : créés au lancement du flow OAuth (STEP 1),
-- consommés (et supprimés) à la réception du callback (STEP 2).
create table if not exists public.garmin_oauth_state (
  state         text primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  code_verifier text not null,
  created_at    timestamptz not null default now()
);

alter table public.garmin_oauth_state enable row level security;
-- Aucune policy : seul le Worker (service_role) lit/écrit cette table.

-- Ménage : les états PKCE non consommés après 10 minutes sont inutiles
-- (le flow OAuth complet dure quelques secondes à quelques minutes).
-- À lancer ponctuellement, ou via une Supabase Cron/Edge Function si besoin :
-- delete from public.garmin_oauth_state where created_at < now() - interval '10 minutes';
