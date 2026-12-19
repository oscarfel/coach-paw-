-- Remet dans le calendrier d'Oscar les jours de muscu effacés par erreur :
-- mardi, jeudi, vendredi et samedi, du 1er septembre au 4 décembre 2026.
-- Le nom de la séance est repris de la dernière séance du même jour en décembre.
-- Les charges et répétitions d'origine sont perdues : ces séances n'ont pas de séries.
-- N'efface rien, n'ajoute rien si le jour a déjà une séance. Sans risque à relancer.

do $$
declare
  moi public.profils.id%type;
  nb int;
begin
  select count(*) into nb from public.profils where role = 'coach';
  if nb <> 1 then
    raise exception 'Il y a % comptes coach : rien n''a été ajouté, préviens Claude.', nb;
  end if;
  select id into moi from public.profils where role = 'coach';

  insert into public.seances
    (profil_id, nom_programme, programme_id, duree_secondes, date, envoyee_au_coach, commentaire)
  select moi, m.nom_programme, m.programme_id, 0, j.jour::date, true, 'Jour remis à la main'
  from generate_series(timestamp '2026-09-01', timestamp '2026-12-04', interval '1 day') as j(jour)
  join (
    select distinct on (extract(isodow from s.date::date))
           extract(isodow from s.date::date) as jour_semaine, s.nom_programme, s.programme_id
    from public.seances s
    where s.profil_id = moi
      and s.type_seance = 'muscu'
      and s.date::date between date '2026-12-05' and date '2026-12-18'
      and extract(isodow from s.date::date) in (2, 4, 5, 6)
    order by extract(isodow from s.date::date), s.date desc
  ) m on m.jour_semaine = extract(isodow from j.jour)
  where not exists (
    select 1 from public.seances e
    where e.profil_id = moi and e.date::date = j.jour::date
  );
end $$;

-- Résultat : nombre de jours remis par mois
select to_char(date::date, 'YYYY-MM') as mois, count(*) as jours_remis
from public.seances
where commentaire = 'Jour remis à la main'
group by 1 order by 1;
