# Tarragona taxi and SEM ambulance

`cars.html?cars=sem_sprinter,taxi_octavia&yaw=27&away=11&up=2.2` shows both. Add `&far` for the distant bodies. In `playground/garage.html?car=sem_sprinter` use the selector to change models. Run `node scripts/checks/working_cars.mjs` with the dev server running.

`src/street/working.js` attaches the roof geometry, paint and lettering to the descriptions in `working.json`. The roof parts share the body mesh. The city builds each new model on its first call. The taxi sign is static; emergency calls add flashing lights. The driving jobs still accept any car.

## Phone and dispatch

Mark a destination on the menu map (M). On foot, off duty, press H or tap the handset and choose Radio Taxi. The game quotes a fixed fare of €2.80 plus €1.60/km, minimum €4, rounded to cents. These are gameplay estimates. The route in `src/street/calls.js` counts the turns and the distance along each lane, with a penalty for walking when comparing stops. The pickup can be up to 55 m away and the drop up to 105 m from the mark. Clearance is estimated from nearby lanes and obstacles. The distance shown for the last walk is a straight line.

The phone can cancel a taxi until boarding. Press E or tap the prompt by the stopped car. Payment is automatic at the end, cash first or card for the entire amount. A saved game resumes at the pickup if still travelling. R cancels a stuck trip and returns to the pickup. A car held up out of sight for 20 seconds is replaced by another. A dispatch times out after four minutes; the taxi waits one minute. Congestion can cause a failed trip.

092 and 112 send a patrol or ambulance to a nearby stretch of road for 15 seconds. A reported pedestrian injury also calls the SEM. `src/play/calls.js` keeps one active vehicle per service. These cars respond with sirens, without joining a pursuit. Crews stay inside. Calls are simulated entirely in-game. The last 20 messages last until a game is loaded. If the browser offers a local voice for the selected language, it can read the operator and driver lines aloud. The text works independently of voice availability.

Checks: `node scripts/checks/calls_check.mjs` runs routes over the lane graph. `node scripts/checks/calls_city.mjs` uses the dev server and accelerates the driving part of the test while pedestrians are paused. `node scripts/checks/calls_rides.mjs` rides whole trips from three quarters with pedestrians, traffic and lights, some twenty times as fast as the game.

The Octavia III estate follows the taxi queue in [Diari Més, Cristina Aguilar](https://www.diarimes.com/es/tarragona/180226/coches-grises-uniforme-medidas-del-taxi-tarraconense-para-combatir-intrusismo-laboral_41625.html). The diagonal, small shield and roof display follow the views in [Diari Més](https://www.diarimes.com/es/tarragona/210810/els-taxistes-tarragonins-treballen-per-tenir-vehicles-set-vuit-places_103820.html) and [STAC](https://stac.cat/los-taxistas-de-tarragona-quieren-modificar-su-reglamento-para-poder-competir-con-mayor-igualdad/). The number 42 is illustrative.

The Sprinter uses the [June 2026 Camp de Tarragona markings](https://govern.cat/salapremsa/notes-premsa/832964/sistema-demergencies-mediques-desplega-119-ambulancies-noves-al-camp-tarragona-linici-del-nou-model-transport-sanitari). The side, front and roof lamps follow [SEM pictures in Servicios Emergencia](https://serviciosemergencia.es/noticia/4902-asi-sera-las-nueva-imagen-de-las-ambulancias-del-sistema-de-emergencias-de-cataluna/). The front lettering is reversed for a rear-view mirror. The rear layout, roof, trim and colours are estimates. Both vehicles use simplified badges, generic interiors and wheels; sizes, weights and engines are approximate. All drawings are procedural.
