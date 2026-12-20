-- 32 aliments de plus (valeurs pour 100 g) dans les aliments PERSO du coach :
-- visibles par lui seul, à déplacer ensuite vers ses clients depuis « Mes aliments ».
-- Sans risque à relancer : un aliment du même nom déjà présent n'est pas recréé.
-- Source : table CIQUAL (Anses). Whey et cottage cheese : valeurs typiques des produits du
-- commerce (Open Food Facts), minéraux estimés. Quinoa et chia : sucres absents de CIQUAL (0).
-- Minéraux et vitamine D saisis en mg / µg, enregistrés en grammes.
insert into public.aliments_scannes
  (profil_id, nom, kcal, prot, gluc, lip, fibres, sucres, sodium, potassium, calcium, magnesium, fer, vitamine_d)
select p.id, a.nom, a.kcal, a.prot, a.gluc, a.lip, a.fibres, a.sucres,
       a.sodium_mg / 1000, a.potassium_mg / 1000, a.calcium_mg / 1000, a.magnesium_mg / 1000, a.fer_mg / 1000, a.vitd_ug / 1000000
from public.profils p
cross join (values
  -- nom, kcal, prot, gluc, lip, fibres, sucres, sodium, potassium, calcium, magnésium, fer (mg), vit. D (µg)
  ('Blanc de poulet (cru)',                110, 23.4, 0.0, 1.5, 0.0, 0.0, 43.0, 390.0, 3.3, 32.0, 0.3, 0.0),
  ('Escalope de dinde (crue)',             108, 23.7, 0.0, 1.5, 0.0, 0.0, 113.0, 242.0, 11.0, 28.0, 0.7, 0.1),
  ('Jambon blanc (dégraissé)',             115, 20.3, 0.1, 3.7, 0.3, 0.1, 722.0, 313.0, 0.0, 22.6, 0.8, 0.7),
  ('Blanc d''œuf (cru)',                   48, 10.9, 0.7, 0.2, 0.0, 0.7, 166.0, 163.0, 7.0, 11.0, 0.1, 0.0),
  ('Crevettes (crues)',                    99, 19.7, 3.2, 0.8, 0.0, 0.0, 182.0, 278.0, 84.8, 49.8, 3.2, 0.0),
  ('Tofu nature',                          147, 13.4, 2.9, 8.5, 0.0, 0.6, 10.0, 140.0, 100.0, 100.0, 2.4, 0.0),
  ('Whey',                                 385, 76.0, 8.0, 5.5, 0.0, 5.5, 250.0, 500.0, 450.0, 60.0, 0.0, 0.0),
  ('Cottage cheese',                       95, 11.5, 3.0, 4.0, 0.0, 3.0, 310.0, 104.0, 83.0, 8.0, 0.1, 0.0),
  ('Quinoa (cru)',                         358, 13.2, 58.1, 6.1, 7.0, 0.0, 5.0, 563.0, 47.0, 197.0, 4.6, 0.0),
  ('Semoule de blé (crue)',                350, 11.8, 69.8, 1.3, 3.7, 1.0, 1.0, 186.0, 17.0, 47.0, 1.2, 0.0),
  ('Pois chiches (en boîte, égouttés)',    122, 6.7, 15.0, 2.7, 5.5, 0.5, 216.0, 135.0, 41.2, 27.5, 1.2, 0.0),
  ('Pain complet',                         234, 8.7, 41.2, 1.7, 7.3, 2.4, 470.0, 236.0, 83.2, 54.2, 2.0, 0.9),
  ('Galettes de riz complet',              381, 8.4, 77.9, 3.0, 3.4, 0.6, 88.0, 297.0, 13.2, 134.0, 1.2, 0.0),
  ('Miel',                                 331, 0.7, 82.1, 0.0, 0.0, 81.1, 4.1, 70.3, 7.9, 4.3, 0.2, 0.0),
  ('Avocat',                               203, 1.6, 0.0, 20.6, 3.6, 0.4, 6.0, 430.0, 9.4, 21.0, 0.3, 0.0),
  ('Noix de cajou (sans sel)',             618, 17.4, 21.3, 48.1, 8.4, 6.6, 6.0, 610.0, 39.0, 260.0, 5.4, 0.0),
  ('Graines de chia',                      454, 16.5, 7.7, 30.7, 34.4, 0.0, 16.0, 407.0, 631.0, 335.0, 7.7, 0.0),
  ('Beurre doux',                          753, 0.6, 0.7, 83.0, 0.0, 0.7, 14.0, 36.1, 19.8, 2.6, 0.0, 0.0),
  ('Mozzarella',                           227, 16.5, 0.7, 17.7, 0.0, 0.7, 240.0, 76.0, 598.0, 20.0, 0.4, 0.4),
  ('Emmental',                             373, 27.9, 0.0, 28.8, 0.0, 0.0, 245.0, 97.4, 978.0, 48.9, 0.2, 0.8),
  ('Tomate',                               19, 0.6, 3.7, 0.0, 1.0, 3.2, 0.0, 225.0, 6.8, 7.5, 0.2, 0.0),
  ('Carotte (crue)',                       30, 0.8, 5.2, 0.0, 2.9, 4.9, 49.0, 274.0, 36.2, 13.6, 0.0, 0.0),
  ('Épinards (crus)',                      33, 2.7, 3.1, 0.4, 2.6, 0.5, 79.5, 558.0, 99.0, 79.0, 2.7, 0.0),
  ('Champignons de Paris (crus)',          21, 2.1, 1.8, 0.4, 1.0, 1.6, 39.0, 364.0, 3.0, 10.4, 0.3, 0.3),
  ('Salade verte',                         14, 1.0, 1.5, 0.1, 1.3, 0.8, 18.3, 260.0, 35.3, 15.3, 0.6, 0.0),
  ('Asperges vertes (crues)',              25, 2.5, 2.0, 0.3, 2.2, 1.5, 3.9, 267.0, 22.4, 12.2, 1.0, 0.0),
  ('Orange',                               42, 0.8, 8.0, 0.0, 2.7, 7.6, 0.0, 180.0, 66.0, 15.0, 0.6, 0.0),
  ('Myrtilles',                            58, 0.9, 10.6, 0.3, 2.4, 10.0, 1.0, 77.0, 6.0, 6.0, 0.3, 0.0),
  ('Raisin',                               71, 0.7, 16.3, 0.3, 1.1, 15.4, 0.0, 193.0, 11.2, 7.4, 0.2, 0.0),
  ('Ananas',                               52, 0.3, 11.7, 0.0, 1.2, 10.5, 0.0, 140.0, 8.0, 15.0, 0.2, 0.0),
  ('Mangue',                               71, 0.6, 14.3, 0.0, 1.6, 12.9, 0.0, 150.0, 12.0, 11.0, 0.1, 0.0),
  ('Poire',                                57, 0.4, 12.3, 0.3, 2.9, 9.8, 1.8, 132.0, 6.5, 8.2, 0.1, 0.0)
) as a(nom, kcal, prot, gluc, lip, fibres, sucres, sodium_mg, potassium_mg, calcium_mg, magnesium_mg, fer_mg, vitd_ug)
where p.role = 'coach'
  and not exists (select 1 from public.aliments_scannes s where s.profil_id = p.id and lower(s.nom) = lower(a.nom))
  and not exists (select 1 from public.aliments_coach c where c.coach_id = p.id and lower(c.nom) = lower(a.nom));
