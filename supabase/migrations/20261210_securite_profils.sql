-- Sécurité « profils » : depuis le navigateur, personne ne peut se donner le rôle coach,
-- changer de coach, ni se rattacher au compte de quelqu'un d'autre.
-- Les fonctions /api (clé service_role) et l'éditeur SQL restent libres.
create or replace function public.proteger_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') not in ('authenticated', 'anon') then
    return new; -- serveur (service_role) ou éditeur SQL
  end if;
  if tg_op = 'INSERT' then
    raise exception 'Création de profil réservée au serveur';
  end if;
  if new.role is distinct from old.role
     or new.coach_id is distinct from old.coach_id
     or new.auth_user_id is distinct from old.auth_user_id then
    raise exception 'Modification non autorisée (rôle, coach ou compte)';
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_profil on public.profils;
create trigger proteger_profil
  before insert or update on public.profils
  for each row execute function public.proteger_profil();

-- Contrôle : liste des règles d'accès actuelles (à lire, rien n'est modifié)
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, cmd;
