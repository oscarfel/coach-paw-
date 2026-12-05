-- Clients « en suivi » ou « en autonomie » (tableau de bord coach). Sans risque à relancer.
alter table public.profils add column if not exists suivi text not null default 'suivi';
