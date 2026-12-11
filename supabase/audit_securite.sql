-- AUDIT (lecture seule, ne modifie rien) : état de la sécurité de chaque table.
-- À lancer dans l'éditeur SQL, puis copier le résultat (bouton « Copy » > CSV ou Markdown).
select
  t.tablename as table_,
  case when c.relrowsecurity then 'oui' else 'NON' end as rls,
  coalesce(string_agg(
    p.cmd || ' [' || array_to_string(p.roles, ',') || '] '
    || coalesce('si: ' || p.qual, '') || coalesce(' / ecrit si: ' || p.with_check, ''),
    E'\n' order by p.cmd), '— aucune règle —') as regles
from pg_tables t
join pg_class c on c.relname = t.tablename
join pg_namespace n on n.oid = c.relnamespace and n.nspname = t.schemaname
left join pg_policies p on p.schemaname = t.schemaname and p.tablename = t.tablename
where t.schemaname = 'public'
group by t.tablename, c.relrowsecurity
order by (case when c.relrowsecurity then 1 else 0 end), t.tablename;
