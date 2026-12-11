-- Les clients (en particulier en autonomie, qui créent leurs séances) peuvent LIRE la
-- bibliothèque d'exercices de leur coach (noms + vidéos de démonstration).
-- Ils ne peuvent ni la modifier ni la supprimer : la règle existante (ALL, coach_id = soi)
-- reste la seule pour l'écriture ; leurs propres exercices vont dans leur bibliothèque.
-- Sans risque à relancer.
drop policy if exists "clients lisent la bibliotheque de leur coach" on public.exercices_bibliotheque;
create policy "clients lisent la bibliotheque de leur coach" on public.exercices_bibliotheque
  for select
  using (coach_id in (select coach_id from public.profils where auth_user_id = auth.uid()));
