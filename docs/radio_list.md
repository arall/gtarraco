# Police radio: the list

Written by `python3 scripts/street/radio.py`; do not edit it by hand. How to help: [`radio.md`](radio.md).

| Recordings | |
|---|---|
| recorded, to be listened to | 56 |
| waits for its pieces | 22 |
| **all** | **78** |

## Avisos

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `steal_0` | One steals a car and somebody sees it | central | Atenció a totes les unitats, robatori de vehicle {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `steal_1` |  |  | Central a patrulles, s'acaben d'endur un cotxe {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `person_0` | One runs somebody over | central | Atenció, atropellament amb fugida {place}. Hi ha una persona ferida. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `person_1` |  |  | Central a patrulles, han atropellat un vianant {place}. L'ambulància ja hi va. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `crash_0` | One crashes, and that brings the first star | central | Central a patrulles, conductor perillós {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `crash_1` |  |  | Ens truquen per un cotxe que va donant cops {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `thing_0` | One knocks down a lamp or the like, and that brings the first star | central | Central a patrulles, danys a la via pública {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `police_0` | An agent is run over or a patrol car is rammed | patrol | Central, han envestit una patrulla! Necessitem ajuda! | [Marc](../public/radio/audio/police_0_marc.mp3): recorded, to be listened to |
| `police_1` |  |  | Agent ferit! Envieu una ambulància! | [Gabriel](../public/radio/audio/police_1_gabriel.mp3): recorded, to be listened to |
| `police_back_0` | Answer to `police` | central | Rebut, l'ambulància surt ara. Totes les unitats, doneu suport. | [Montserrat](../public/radio/audio/police_back_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/police_back_0_roger.mp3): recorded, to be listened to |

## Posición

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `where_0` | He is seen in another street than before; every 20 s at most | central | Última posició, {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `where_1` |  |  | Ara el tenim {place}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |

## Descripción

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `car_0` | He is seen in a car they did not know of | central | Condueix {car} {colour}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `changed_0` | He is seen in another car than before | central | Atenció, ha canviat de vehicle. Ara condueix {car} {colour}. | Montserrat: waits for its pieces<br>Roger: waits for its pieces |
| `cruiser_0` | He is seen in a police car | central | Atenció, s'ha endut un cotxe patrulla. Repeteixo, va amb un cotxe nostre. | [Montserrat](../public/radio/audio/cruiser_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/cruiser_0_roger.mp3): recorded, to be listened to |
| `foot_0` | He is seen on foot after having been in a car | patrol | Ha deixat el cotxe! Va a peu! | [Pol](../public/radio/audio/foot_0_pol.mp3): recorded, to be listened to |
| `foot_1` |  |  | Surt corrents! El seguim a peu! | [Marc](../public/radio/audio/foot_1_marc.mp3): recorded, to be listened to |
| `bike_0` | He is seen on the bike | patrol | Va en bicicleta, central. Sí, en bicicleta. | [Gabriel](../public/radio/audio/bike_0_gabriel.mp3): recorded, to be listened to |

## Patrullas

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `sent_0` | A patrol sets out | patrol | Rebut, central. Hi anem. | [Pol](../public/radio/audio/sent_0_pol.mp3): recorded, to be listened to |
| `sent_1` |  |  | Som a prop, ens n'encarreguem. | [Marc](../public/radio/audio/sent_1_marc.mp3): recorded, to be listened to |
| `sent_2` |  |  | Rebut, sortim cap allà. | [Gabriel](../public/radio/audio/sent_2_gabriel.mp3): recorded, to be listened to |
| `seen_0` | He is seen for the first time | patrol | El tenim davant, central. | [Pol](../public/radio/audio/seen_0_pol.mp3): recorded, to be listened to |
| `seen_1` |  |  | Ja el veig! Anem a per ell! | [Marc](../public/radio/audio/seen_1_marc.mp3): recorded, to be listened to |
| `again_0` | He is seen again after they lost him | patrol | El tornem a veure! | [Gabriel](../public/radio/audio/again_0_gabriel.mp3): recorded, to be listened to |
| `again_1` |  |  | Aquí el tens! Ja el tenim! | [Pol](../public/radio/audio/again_1_pol.mp3): recorded, to be listened to |
| `fast_0` | They follow him at more than 60 km/h | patrol | Va molt ràpid! Ens costa seguir-lo! | [Marc](../public/radio/audio/fast_0_marc.mp3): recorded, to be listened to |
| `fast_1` |  |  | Aquest es matarà! Compte als encreuaments! | [Gabriel](../public/radio/audio/fast_1_gabriel.mp3): recorded, to be listened to |
| `stuck_0` | A queue stops them and they go on on foot | patrol | Estem encallats al trànsit. Continuem a peu. | [Pol](../public/radio/audio/stuck_0_pol.mp3): recorded, to be listened to |
| `lost_0` | They do not see him any more | patrol | L'hem perdut, central. | [Marc](../public/radio/audio/lost_0_marc.mp3): recorded, to be listened to |
| `lost_1` |  |  | Ha girat i ja no el veiem. | [Gabriel](../public/radio/audio/lost_1_gabriel.mp3): recorded, to be listened to |
| `lost_back_0` | Answer to `lost` | central | Rebut. Continueu buscant per la zona. | [Montserrat](../public/radio/audio/lost_back_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/lost_back_0_roger.mp3): recorded, to be listened to |
| `lost_back_1` |  |  | Rebut. No pot ser gaire lluny. | [Montserrat](../public/radio/audio/lost_back_1_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/lost_back_1_roger.mp3): recorded, to be listened to |
| `search_0` | They have been searching for a while | patrol | Aquí no hi és. Mirem al carrer del costat. | [Pol](../public/radio/audio/search_0_pol.mp3): recorded, to be listened to |
| `search_1` |  |  | Res, central. Seguim buscant. | [Marc](../public/radio/audio/search_1_marc.mp3): recorded, to be listened to |

## Refuerzos

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `mossos_0` | Two stars: the Mossos come | central | Demanem suport als Mossos d'Esquadra. | [Montserrat](../public/radio/audio/mossos_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/mossos_0_roger.mp3): recorded, to be listened to |
| `block_0` | Three stars: a street is closed | patrol | Control muntat. L'esperem aquí. | [Gabriel](../public/radio/audio/block_0_gabriel.mp3): recorded, to be listened to |
| `block_1` |  |  | Carrer tallat, central. Que vingui. | [Pol](../public/radio/audio/block_1_pol.mp3): recorded, to be listened to |
| `through_0` | He gets past the closed street | patrol | S'ha saltat el control! Continua en marxa! | [Marc](../public/radio/audio/through_0_marc.mp3): recorded, to be listened to |
| `arro_0` | Four stars: the ARRO comes | central | Això se'ns escapa de les mans. L'ARRO va cap allà. | [Montserrat](../public/radio/audio/arro_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/arro_0_roger.mp3): recorded, to be listened to |
| `gei_0` | Five stars: the GEI comes | central | Activem el GEI. Demanem també l'helicòpter. | [Montserrat](../public/radio/audio/gei_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/gei_0_roger.mp3): recorded, to be listened to |

## Helicóptero

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `air_comes_0` | The helicopter comes | air | Central, helicòpter en vol. Arribem de seguida. | [Jordi](../public/radio/audio/air_comes_0_jordi.mp3): recorded, to be listened to |
| `air_seen_0` | The helicopter sees him | air | El tenim a la vista des de dalt. | [Jordi](../public/radio/audio/air_seen_0_jordi.mp3): recorded, to be listened to |
| `air_seen_1` |  |  | El veig perfectament. Us el vaig cantant. | [Jordi](../public/radio/audio/air_seen_1_jordi.mp3): recorded, to be listened to |
| `air_lost_0` | The helicopter loses him | air | Des d'aquí dalt no el veiem. S'ha posat a cobert. | [Jordi](../public/radio/audio/air_lost_0_jordi.mp3): recorded, to be listened to |

## Final

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `cool_0` | A star goes | central | Retirem unitats. La resta, continueu buscant. | [Montserrat](../public/radio/audio/cool_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/cool_0_roger.mp3): recorded, to be listened to |
| `clear_0` | All stars are gone | central | Finalitzem la recerca. Torneu tots a la patrulla. | [Montserrat](../public/radio/audio/clear_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/clear_0_roger.mp3): recorded, to be listened to |
| `caught_0` | He is caught | patrol | Central, detingut. Ja el tenim. | [Gabriel](../public/radio/audio/caught_0_gabriel.mp3): recorded, to be listened to |
| `caught_1` |  |  | El tenim emmanillat. Cap a comissaria. | [Pol](../public/radio/audio/caught_1_pol.mp3): recorded, to be listened to |
| `caught_back_0` | Answer to `caught` | central | Rebut. Bona feina a tots. | [Montserrat](../public/radio/audio/caught_back_0_montserrat.mp3): recorded, to be listened to<br>[Roger](../public/radio/audio/caught_back_0_roger.mp3): recorded, to be listened to |

## En la calle

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `halt_car_0` | A police car is close behind him | megaphone | Policia! Pari el vehicle! | [Joan Ferrer](../public/radio/audio/halt_car_0_joan.mp3): recorded, to be listened to |
| `halt_car_1` |  |  | Aturi's a la dreta! Ara mateix! | [Artur](../public/radio/audio/halt_car_1_artur.mp3): recorded, to be listened to |
| `halt_foot_0` | An agent runs after him | foot | Policia! Quiet! | [Artur](../public/radio/audio/halt_foot_0_artur.mp3): recorded, to be listened to |
| `halt_foot_1` |  |  | Atura't! No corris! | [Joan Ferrer](../public/radio/audio/halt_foot_1_joan.mp3): recorded, to be listened to |
| `halt_foot_2` |  |  | Para! No tens sortida! | [Àlex](../public/radio/audio/halt_foot_2_alex.mp3): recorded, to be listened to |
| `halt_foot_3` |  |  | Eh, tu! Atura't ara mateix! | [Artur](../public/radio/audio/halt_foot_3_artur.mp3): recorded, to be listened to |
| `halt_foot_4` |  |  | No et moguis! | [Joan Ferrer](../public/radio/audio/halt_foot_4_joan.mp3): recorded, to be listened to |
| `halt_foot_5` |  |  | A terra! Ensenya'm les mans! | [Àlex](../public/radio/audio/halt_foot_5_alex.mp3): recorded, to be listened to |

## Pieces

Named so far: 10 streets, 6 quarters for all others, 10 makes of cars, 3 kinds for all others, 8 colours.
Recorded as a trial: 54 pieces out of 13 whole sentences.
