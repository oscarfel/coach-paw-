-- Protège l'historique des séances : impossible de supprimer depuis l'app une séance
-- (ou ses séries) vieille de plus de 3 jours.
-- Pourquoi : à chaque séance validée, l'app ne gardait que les 2 dernières de chaque
-- programme et supprimait les autres. Réinitialiser une séance du jour marche toujours.
-- Ce script ne supprime rien. Sans risque à relancer.

drop policy if exists "historique des seances protege" on public.seances;
create policy "historique des seances protege" on public.seances
  as restrictive for delete
  using (date::date >= current_date - 3);

drop policy if exists "historique des series protege" on public.series;
create policy "historique des series protege" on public.series
  as restrictive for delete
  using (
    exists (
      select 1 from public.seances s
      where s.id = seance_id and s.date::date >= current_date - 3
    )
  );
