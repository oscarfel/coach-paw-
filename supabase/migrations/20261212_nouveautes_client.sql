-- Cloche « Nouveautés » des clients. Sans risque à relancer.
-- Dernière fois que le client a ouvert sa cloche (partagé entre ses appareils)
alter table public.profils add column if not exists client_vu_le timestamptz;
-- Date d'envoi d'une recette (une recette préparée en brouillon peut être envoyée plus tard)
alter table public.recettes add column if not exists envoyee_le timestamptz;
