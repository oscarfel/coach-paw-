-- Permet de supprimer une séance FAITE (table seances) et ses séries.
-- Sans ces règles, la base refusait la suppression sans renvoyer d'erreur : le bouton
-- « Réinitialiser » d'une séance laissait un brouillon fantôme visible par le coach.
-- Droit : le client sur ses propres séances, le coach sur celles de ses clients.
-- Sans risque à relancer.

drop policy if exists "client ou coach supprime les seances" on public.seances;
create policy "client ou coach supprime les seances" on public.seances
  for delete
  using (
    profil_id in (select id from public.profils where auth_user_id = auth.uid())
    or profil_id in (
      select c.id from public.profils c
      join public.profils moi on moi.id = c.coach_id
      where moi.auth_user_id = auth.uid()
    )
  );

drop policy if exists "client ou coach supprime les series" on public.series;
create policy "client ou coach supprime les series" on public.series
  for delete
  using (
    seance_id in (
      select s.id from public.seances s
      join public.profils c on c.id = s.profil_id
      left join public.profils moi on moi.id = c.coach_id
      where c.auth_user_id = auth.uid() or moi.auth_user_id = auth.uid()
    )
  );
