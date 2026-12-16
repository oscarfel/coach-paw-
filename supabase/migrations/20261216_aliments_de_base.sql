-- 11 aliments de base (valeurs pour 100 g) dans les aliments PERSO du coach :
-- visibles par lui seul, à déplacer ensuite vers ses clients depuis « Mes aliments ».
-- Sans risque à relancer : un aliment du même nom déjà présent n'est pas recréé.
-- Source : table CIQUAL (Anses). Skyr : moyenne de skyrs nature du commerce, minéraux estimés
-- d'après le fromage blanc 0 %. Riz basmati : minéraux du riz blanc (absents de CIQUAL).
-- Riz et pâtes : poids CRU. Minéraux et vitamine D saisis en mg / µg, enregistrés en grammes.
insert into public.aliments_scannes
  (profil_id, nom, kcal, prot, gluc, lip, fibres, sucres, sodium, potassium, calcium, magnesium, fer, vitamine_d)
select p.id, a.nom, a.kcal, a.prot, a.gluc, a.lip, a.fibres, a.sucres,
       a.sodium_mg / 1000, a.potassium_mg / 1000, a.calcium_mg / 1000, a.magnesium_mg / 1000, a.fer_mg / 1000, a.vitd_ug / 1000000
from public.profils p
cross join (values
  -- nom, kcal, prot, gluc, lip, fibres, sucres, sodium, potassium, calcium, magnésium, fer (mg), vit. D (µg)
  ('Flocons d''avoine',       369, 11.4, 57.7,  7.8, 11.2, 1.0,   4.0, 362.0,  52.0, 101.0, 3.8, 0.0),
  ('Skyr nature',              56,  9.5,  3.9,  0.3,  0.0, 3.6,  40.0, 168.0, 150.0,  12.7, 0.0, 0.0),
  ('Noix',                    709, 15.7,  6.9, 67.3,  6.7, 3.0,   0.0, 430.0,  75.0, 140.0, 2.2, 0.0),
  ('Amandes',                 615, 22.6,  9.5, 51.3, 12.5, 4.2,   0.0, 800.0, 260.0, 270.0, 3.4, 0.0),
  ('Riz blanc (cru)',         350,  7.4, 77.5,  0.8,  1.5, 0.1,   2.3,  92.3,  13.3,  27.7, 1.9, 0.0),
  ('Riz basmati (cru)',       351,  7.4, 78.4,  0.6,  1.1, 0.0,  14.2,  92.3,  13.3,  27.7, 1.9, 0.0),
  ('Riz complet (cru)',       350,  7.4, 71.4,  2.8,  5.0, 0.0,   4.1, 219.0,  11.1, 118.0, 0.5, 0.0),
  ('Pâtes (crues)',           364, 13.1, 72.7,  1.6,  2.9, 2.6,   6.2, 223.0,  21.0,  53.0, 1.3, 0.0),
  ('Pâtes complètes (crues)', 353, 12.6, 67.6,  2.2,  6.1, 1.8,   6.2, 378.0,  32.1,  82.2, 3.2, 0.0),
  ('Pain de mie complet',     257,  8.0, 41.8,  4.1,  7.3, 5.6, 425.0, 213.0,  42.3,  52.0, 1.5, 0.0),
  ('Lait entier',              65,  3.4,  4.8,  3.6,  0.0, 4.6,  37.0, 157.0, 119.0,  10.5, 0.0, 0.1)
) as a(nom, kcal, prot, gluc, lip, fibres, sucres, sodium_mg, potassium_mg, calcium_mg, magnesium_mg, fer_mg, vitd_ug)
where p.role = 'coach'
  and not exists (select 1 from public.aliments_scannes s where s.profil_id = p.id and lower(s.nom) = lower(a.nom))
  and not exists (select 1 from public.aliments_coach c where c.coach_id = p.id and lower(c.nom) = lower(a.nom));
