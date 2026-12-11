-- SÉCURITÉ STOCKAGE : photos de bilan et documents du coach.
-- Constat (audit du 11/12) : sans être connecté, avec la seule clé publique de l'app, on
-- pouvait lister ET télécharger les photos de bilan des clients et les documents du coach.
-- Ce script :
--   1. supprime les anciennes règles qui concernent ces deux dossiers (ou qui ouvrent tout) ;
--   2. recrée des règles strictes : uniquement pour un utilisateur connecté,
--      - photos-bilan : le client sur ses propres photos, son coach sur celles de ses clients ;
--      - documents-coach : le coach sur ses propres documents.
-- L'affichage dans l'app utilise des liens signés déjà enregistrés : il continue de marcher.
-- Sans risque à relancer.

-- 1. Nettoyage des anciennes règles (la liste supprimée s'affiche dans « Messages »)
do $$
declare r record;
begin
  for r in
    select policyname, cmd, roles, qual, with_check from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (
        coalesce(qual, '') ilike '%photos-bilan%' or coalesce(with_check, '') ilike '%photos-bilan%'
        or coalesce(qual, '') ilike '%documents-coach%' or coalesce(with_check, '') ilike '%documents-coach%'
        -- règle « tout le monde voit tout » (aucune condition)
        or (cmd in ('SELECT', 'ALL') and (qual is null or trim(qual) in ('true', '(true)')))
      )
  loop
    execute format('drop policy %I on storage.objects', r.policyname);
    raise notice 'Règle supprimée : % (% pour %) condition=%', r.policyname, r.cmd, r.roles, r.qual;
  end loop;
end $$;

-- Les deux dossiers ne doivent pas être publics
update storage.buckets set public = false where id in ('photos-bilan', 'documents-coach');

-- 2. Fonction : à qui appartient une photo ? (id de profil du client)
--    "<profilId>/face_123.jpg"          -> profilId
--    "profil/<profilId>_123_photo.jpg"  -> profilId (photo de profil)
create or replace function public.proprietaire_photo_bilan(chemin text)
returns text language sql immutable as $$
  select case
    when split_part(chemin, '/', 1) = 'profil' then split_part(split_part(chemin, '/', 2), '_', 1)
    else split_part(chemin, '/', 1)
  end
$$;

-- Fonction : ids de profil que l'utilisateur connecté a le droit de gérer (lui + ses clients)
create or replace function public.profils_geres()
returns setof text language sql stable security definer set search_path = public as $$
  select id::text from public.profils where auth_user_id = auth.uid()
  union
  select c.id::text from public.profils c
  join public.profils moi on moi.id = c.coach_id
  where moi.auth_user_id = auth.uid()
$$;
revoke all on function public.profils_geres() from public, anon;
grant execute on function public.profils_geres() to authenticated;

-- 3. photos-bilan
create policy "photos bilan : lecture client ou coach" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos-bilan' and public.proprietaire_photo_bilan(name) in (select public.profils_geres()));

create policy "photos bilan : envoi client ou coach" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos-bilan' and public.proprietaire_photo_bilan(name) in (select public.profils_geres()));

create policy "photos bilan : modification client ou coach" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos-bilan' and public.proprietaire_photo_bilan(name) in (select public.profils_geres()));

create policy "photos bilan : suppression client ou coach" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos-bilan' and public.proprietaire_photo_bilan(name) in (select public.profils_geres()));

-- 4. documents-coach (dossier = id de profil du coach)
create policy "documents coach : lecture par le coach" on storage.objects
  for select to authenticated
  using (bucket_id = 'documents-coach' and split_part(name, '/', 1) in (select id::text from public.profils where auth_user_id = auth.uid()));

create policy "documents coach : envoi par le coach" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents-coach' and split_part(name, '/', 1) in (select id::text from public.profils where auth_user_id = auth.uid()));

create policy "documents coach : suppression par le coach" on storage.objects
  for delete to authenticated
  using (bucket_id = 'documents-coach' and split_part(name, '/', 1) in (select id::text from public.profils where auth_user_id = auth.uid()));
