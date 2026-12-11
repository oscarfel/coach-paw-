-- routines_mobilite : chacun voit ses routines, le coach celles de ses clients (avant : tout le monde voyait tout)
drop policy if exists "routines_mobilite_all" on public.routines_mobilite;
drop policy if exists "routines_mobilite_proprietaire_ou_coach" on public.routines_mobilite;
create policy "routines_mobilite_proprietaire_ou_coach"
  on public.routines_mobilite
  for all
  using (
    profil_id in (select id from public.profils where auth_user_id = auth.uid())
    or profil_id in (
      select c.id from public.profils c
      where c.coach_id in (select id from public.profils where auth_user_id = auth.uid())
    )
  )
  with check (
    profil_id in (select id from public.profils where auth_user_id = auth.uid())
    or profil_id in (
      select c.id from public.profils c
      where c.coach_id in (select id from public.profils where auth_user_id = auth.uid())
    )
  );

-- videos_bibliotheque : table non utilisée par l'app, on la ferme
alter table public.videos_bibliotheque enable row level security;
