-- Nouveautés : on repart de zéro pour tous les clients (l'historique ne s'affiche plus).
-- Sans risque à relancer.
update public.notifications set lu = true where lu = false and client_id is not null;
update public.profils set client_vu_le = now() where role = 'client';
