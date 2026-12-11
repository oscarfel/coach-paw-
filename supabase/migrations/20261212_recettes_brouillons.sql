-- Recettes : un client ne doit voir que les recettes ENVOYÉES par son coach.
-- Audit du 11/12 : une deuxième règle de lecture (sans condition « envoyee ») laissait le
-- client lire aussi les recettes en brouillon de son coach. On supprime les règles de lecture
-- qui ne testent pas « envoyee ». Le coach garde tout via sa règle « coach gere ses recettes »
-- (ALL), le client garde « clients lisent les recettes envoyees ». Sans risque à relancer.
do $$
declare r record;
begin
  for r in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'recettes' and cmd = 'SELECT'
      and coalesce(qual, '') not ilike '%envoyee%'
  loop
    execute format('drop policy %I on public.recettes', r.policyname);
    raise notice 'Règle supprimée : %', r.policyname;
  end loop;
end $$;
