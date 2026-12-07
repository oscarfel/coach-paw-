-- « aliments perso » : permet à chacun de supprimer ses propres aliments (table aliments_scannes)
alter table public.aliments_scannes enable row level security;

drop policy if exists "aliments_scannes_suppression_proprietaire" on public.aliments_scannes;
create policy "aliments_scannes_suppression_proprietaire"
  on public.aliments_scannes
  for delete
  using (profil_id in (select id from public.profils where auth_user_id = auth.uid()));
