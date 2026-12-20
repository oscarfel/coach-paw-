-- 31 aliments de plus (valeurs pour 100 g) dans les aliments PERSO du coach :
-- visibles par lui seul, à déplacer ensuite vers ses clients depuis « Mes aliments ».
-- Sans risque à relancer : un aliment du même nom déjà présent n'est pas recréé.
-- Source : table CIQUAL (Anses). Chocolats 85 % et 90 % : valeurs médianes des tablettes du
-- commerce (Open Food Facts), minéraux et vitamine D repris du 70 % (estimation).
-- Fromage blanc 2,8 % : CIQUAL 2-3 % MG. Crème 15 % : CIQUAL crème légère épaisse (14,4 % MG).
-- Minéraux et vitamine D saisis en mg / µg, enregistrés en grammes.
insert into public.aliments_scannes
  (profil_id, nom, kcal, prot, gluc, lip, fibres, sucres, sodium, potassium, calcium, magnesium, fer, vitamine_d)
select p.id, a.nom, a.kcal, a.prot, a.gluc, a.lip, a.fibres, a.sucres,
       a.sodium_mg / 1000, a.potassium_mg / 1000, a.calcium_mg / 1000, a.magnesium_mg / 1000, a.fer_mg / 1000, a.vitd_ug / 1000000
from public.profils p
cross join (values
  -- nom, kcal, prot, gluc, lip, fibres, sucres, sodium, potassium, calcium, magnésium, fer (mg), vit. D (µg)
  ('Haricots verts (crus)',                    32, 1.8, 4.1, 0.2, 2.7, 3.3, 6.0, 211.0, 37.0, 25.0, 1.0, 0.0),
  ('Poivron (cru)',                            23, 0.8, 3.5, 0.3, 1.5, 1.5, 8.4, 155.0, 7.7, 11.9, 0.4, 0.0),
  ('Oignon (cru)',                             39, 1.1, 6.3, 0.6, 1.7, 4.8, 39.0, 190.0, 25.0, 9.0, 0.2, 0.0),
  ('Patate douce (crue)',                      81, 1.6, 17.1, 0.1, 3.0, 4.2, 55.0, 337.0, 30.0, 25.0, 0.6, 0.0),
  ('Saumon (cru)',                             193, 20.5, 0.0, 12.4, 0.0, 0.0, 45.4, 358.0, 5.8, 27.4, 0.5, 4.9),
  ('Poisson blanc, cabillaud (cru)',           77, 18.1, 0.0, 0.6, 0.0, 0.0, 65.2, 357.0, 4.4, 25.6, 0.5, 0.9),
  ('Thon au naturel (égoutté)',                143, 26.8, 0.0, 3.9, 0.0, 0.0, 251.0, 207.0, 6.3, 24.0, 0.8, 5.1),
  ('Sardines à l''huile d''olive (égouttées)', 224, 23.3, 0.1, 14.5, 0.0, 0.0, 291.0, 412.0, 432.0, 44.0, 2.5, 10.3),
  ('Brocoli (cru)',                            32, 2.9, 2.2, 0.4, 2.6, 1.7, 30.0, 321.0, 47.5, 23.0, 0.8, 0.0),
  ('Courgette (crue)',                         17, 1.2, 1.8, 0.3, 1.0, 1.7, 8.0, 261.0, 16.0, 18.0, 0.4, 0.0),
  ('Chou-fleur (cru)',                         25, 1.8, 2.1, 0.7, 2.2, 1.7, 6.0, 270.0, 23.0, 9.8, 0.3, 0.0),
  ('Maïs doux (en boîte, égoutté)',            105, 2.7, 18.3, 1.7, 3.1, 2.4, 236.0, 224.0, 3.5, 26.9, 0.4, 0.0),
  ('Haricots rouges (en boîte, égouttés)',     108, 8.3, 13.0, 1.0, 7.0, 1.0, 269.0, 250.0, 58.0, 29.0, 1.5, 0.0),
  ('Lentilles (crues)',                        327, 25.1, 44.5, 1.8, 16.3, 1.1, 0.0, 937.0, 63.7, 96.8, 6.3, 0.0),
  ('Fraise',                                   35, 0.6, 6.0, 0.0, 3.8, 5.6, 0.0, 140.0, 18.0, 12.0, 0.2, 0.0),
  ('Framboise',                                48, 1.2, 5.8, 0.8, 4.3, 5.4, 0.0, 170.0, 16.0, 20.0, 0.4, 0.0),
  ('Kiwi',                                     61, 0.9, 11.0, 0.6, 2.4, 8.9, 0.0, 290.0, 29.0, 12.0, 0.2, 0.0),
  ('Clémentine',                               46, 0.8, 9.2, 0.0, 1.7, 8.6, 0.0, 140.0, 23.0, 9.3, 0.1, 0.0),
  ('Pastèque',                                 35, 0.7, 8.3, 0.0, 0.5, 7.9, 0.0, 100.0, 6.0, 11.0, 0.2, 0.0),
  ('Melon',                                    60, 1.1, 14.8, 0.0, 1.3, 10.6, 24.0, 380.0, 11.0, 16.0, 0.2, 0.0),
  ('Dattes sèches',                            287, 1.8, 64.7, 0.3, 7.3, 64.7, 39.0, 696.0, 44.9, 47.3, 0.9, 0.0),
  ('Chocolat noir 70 %',                       591, 10.4, 26.9, 46.3, 12.8, 17.9, 8.0, 750.0, 62.0, 200.0, 11.0, 2.2),
  ('Chocolat noir 85 %',                       597, 10.0, 20.5, 50.0, 13.0, 14.0, 8.0, 750.0, 62.0, 200.0, 11.0, 2.2),
  ('Chocolat noir 90 %',                       615, 11.0, 17.5, 52.0, 13.0, 10.0, 8.0, 750.0, 62.0, 200.0, 11.0, 2.2),
  ('Beurre de cacahuète',                      643, 22.2, 17.3, 51.4, 5.0, 10.5, 426.0, 558.0, 49.0, 168.0, 1.7, 0.0),
  ('Huile d''olive',                           899, 0.0, 0.0, 99.9, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
  ('Steak haché 5 % (cru)',                    130, 21.9, 0.3, 4.6, 0.0, 0.0, 37.8, 346.0, 9.0, 22.0, 2.7, 0.1),
  ('Steak haché 10 % (cru)',                   170, 20.0, 0.0, 10.0, 0.0, 0.0, 66.0, 321.0, 12.0, 20.0, 2.2, 0.1),
  ('Steak haché 15 % (cru)',                   215, 20.2, 0.5, 14.8, 0.0, 0.0, 41.7, 295.0, 15.0, 18.0, 2.6, 0.1),
  ('Crème légère 15 %',                        162, 2.7, 4.6, 14.4, 0.9, 2.9, 31.0, 124.0, 93.3, 8.8, 0.0, 0.0),
  ('Fromage blanc 2,8 %',                      76, 7.3, 3.9, 3.2, 0.0, 3.9, 35.0, 162.0, 131.0, 11.9, 0.0, 0.0)
) as a(nom, kcal, prot, gluc, lip, fibres, sucres, sodium_mg, potassium_mg, calcium_mg, magnesium_mg, fer_mg, vitd_ug)
where p.role = 'coach'
  and not exists (select 1 from public.aliments_scannes s where s.profil_id = p.id and lower(s.nom) = lower(a.nom))
  and not exists (select 1 from public.aliments_coach c where c.coach_id = p.id and lower(c.nom) = lower(a.nom));
