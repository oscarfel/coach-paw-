-- « Lu » du coach partagé entre ses appareils (téléphone / ordinateur). Sans risque à relancer.
alter table public.profils add column if not exists coach_vu_le timestamptz;
