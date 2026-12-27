// The words of the screen in Catalan, Spanish and English, and which language is chosen. Names of streets, squares and cars stay as they are.
// Elements with data-t="key" are filled in here; whoever writes text by hand uses t(key) and hears of a change through onLanguage.
const KEY = 'tarragona.language';
export const NAMES = { ca: 'Català', es: 'Español', en: 'English' };

const TEXTS = {
  ca: {
    menu: 'Menú', tab_missions: 'Missions', tab_bag: 'Inventari', tab_saves: 'Partides', tab_options: 'Opcions', tab_controls: 'Controls', goOn: 'Continua', leave: 'Surt', health: 'Salut', stamina: 'Energia', cash: 'Efectiu', day: 'Dia',
    story: 'Història: {done} de {all} missions', locked: 'Abans cal acabar: {names}', followed: 'La segueixes', follow: 'Segueix-la', again: 'Repeteix-la', empty: 'No portes res.', eat: 'Pren-t\'ho', neededNow: 'cal per a la missió', autosave: 'La partida es desa sola en aquest navegador. Aquí en pots guardar còpies.', slot: 'Partida', free: 'Buida', save: 'Desa',
    load: 'Carrega', newGame: 'Partida nova', sure: 'Segur?', savedGame: 'Partida desada', notSaved: 'No s\'ha pogut desar la partida', volume: 'Volum', picture: 'Qualitat de la imatge', low: 'Baixa', middle: 'Mitjana', best: 'Alta', fov: 'Camp de visió', lookSpeed: 'Velocitat de la mirada',
    invert: 'Inverteix l\'eix vertical', showHelp: 'Mostra l\'ajuda', balance: 'Al compte: {bank} · A sobre: {cash}', putIn: 'Ingressa', takeOut: 'Treu', everything: 'Tot', buy: 'Compra', treat: 'Cura\'t', healthy: 'Estàs bé de salut.', treated: 'Ja estàs curat', useBank: 'E · Caixer de {name}', useHospital: 'E · Urgències de {name}',
    fainted: 'T\'has desmaiat', bill: 'Factura de l\'hospital: {sum}', carState: 'Estat', carDead: 'El motor no va. Surt del cotxe amb la E.', layer_missions: 'Missions', layer_shops: 'Botigues', layer_banks: 'Caixers', layer_food: 'Menjar i beure', layer_care: 'Salut', layer_police: 'Policia', mark: 'Marca el destí', unmark: 'Treu la marca',
    travel: 'Ves-hi ara', arrived: 'Has arribat',
    bank: 'Banc', missionDone: 'Missió completada', restored: 'energia al màxim', skip: 'Retorn: saltar · Espai: frase següent', leaveShop: 'Retorn: sortir', noMoney: 'No tens prou diners', paidCash: 'pagat en efectiu', paidCard: 'pagat amb targeta', goIn: 'E · Entra a {name}', getOff: 'E · Baixa per entrar a {name}', tribute: 'Homenatge a Eduard Boada (1942-2024). Diàlegs de ficció. Veu generada amb IA (ElevenLabs); no és la seva.',
    atlasHelp: 'Toca per triar un lloc · Arrossega per moure · Roda o pessiga per fer zoom · Esc per sortir', centerMap: 'Centra', closeMap: 'Tanca',
    atlasBlocked: 'No hi pots anar. Tria un carrer proper.',
    language: 'Idioma', loading: 'Carregant…',
    help: 'W A S D / fletxes: moure\'s · Maj córrer · C càmera · R tornar al carrer\nArrossega per mirar · M mapa · V so\nF volar o aterrar (Espai pujar, Ctrl baixar)\nB cridar la bici · E pujar o baixar de la bici o d\'un cotxe (Espai fre de mà)\nG veure a Street View · N anotar un error\nP rendiment · X vista de malla\nEsc menú · I inventari · J missions',
    sound: 'Volum: {value} %. Clica per canviar-lo. V: silenciar o activar el so.',
    cathedral: 'Catedral', amphitheatre: 'Amfiteatre', beach: 'Platja', high: 'm d\'alçada',
    terrain: 'PNOA, MDT i LiDAR', vehicles: 'Parc de vehicles', population: 'Població',
    facadesOpen: 'Façanes: mesurades a les imatges 3D Carrers de l\'ICGC', facadesPhotos: 'Façanes: © ICGC, CC BY-NC-ND 4.0',
    failed: 'No s\'ha pogut carregar la ciutat',
    wrong: 'Què no quadra aquí?', map: 'Mapa', saved: 'Nota desada', unsaved: 'No s\'ha pogut desar la nota',
    mapTitle: 'GTArraco · què està fet', finished: 'Carrers acabats', find: 'Busca un carrer', play: 'Ves al joc', noData: 'Sense dades',
    done: '{km} km acabats: terra i cases dels dos costats', begun: '{km} km començats', not: '{km} km sense començar, de {all}', houses: '{n} cases aprovades',
    debugTriangles: 'triangles', debugDraws: 'crides', debugDrawing: 'dibuix', debugSight: 'visibilitat', debugShadows: 'ombres', debugMirrors: 'reflexos', debugRest: 'resta', debugMemory: 'Memòria', debugShapes: 'geometries', debugPictures: 'textures', debugInSight: 'objectes a la vista',
    debugHeavy: 'El més pesat a la imatge', debugHide: 'Clica per amagar-ho o tornar-ho a mostrar', debugMeasure: 'Mesura el cost a la GPU', debugMeasureHelp: 'Compara el temps de la GPU amb i sense cada grup. Dura uns 15 s, amb la imatge amagada.',
    view_normal: 'Normal', view_wire: 'Malla', view_xray: 'Raigs X', view_density: 'Densitat', view_overdraw: 'Sobredibuix',
    legend_wire: 'Triangles de cada grup amb el seu color. On la malla es torna massissa n\'hi ha massa.', legend_xray: 'Tot el que es dibuixa, també darrere les parets. Com més brillant, més triangles.', legend_density: 'Triangles per píxel, de pocs a més d\'un. En vermell: massa detall per a aquesta distància.', legend_overdraw: 'Com més clar, més vegades es pinta el mateix píxel.',
    kind_ground: 'Terreny', kind_houses: 'Cases', kind_fronts: 'Façanes', kind_landmarks: 'Monuments', kind_trees: 'Arbres', kind_furniture: 'Mobiliari', kind_people: 'Vianants', kind_cars: 'Cotxes', kind_rail: 'Tren i estació', kind_player: 'Jugador',
  },
  es: {
    menu: 'Menú', tab_missions: 'Misiones', tab_bag: 'Inventario', tab_saves: 'Partidas', tab_options: 'Opciones', tab_controls: 'Controles', goOn: 'Continuar', leave: 'Salir', health: 'Salud', stamina: 'Energía', cash: 'Efectivo', day: 'Día',
    story: 'Historia: {done} de {all} misiones', locked: 'Antes hay que acabar: {names}', followed: 'La sigues', follow: 'Seguir', again: 'Repetir', empty: 'No llevas nada.', eat: 'Tomar', neededNow: 'hace falta para la misión', autosave: 'La partida se guarda sola en este navegador. Aquí puedes guardar copias.', slot: 'Partida', free: 'Vacía', save: 'Guardar',
    load: 'Cargar', newGame: 'Partida nueva', sure: '¿Seguro?', savedGame: 'Partida guardada', notSaved: 'No se ha podido guardar la partida', volume: 'Volumen', picture: 'Calidad de la imagen', low: 'Baja', middle: 'Media', best: 'Alta', fov: 'Campo de visión', lookSpeed: 'Velocidad de la mirada',
    invert: 'Invertir el eje vertical', showHelp: 'Mostrar la ayuda', balance: 'En la cuenta: {bank} · Encima: {cash}', putIn: 'Ingresar', takeOut: 'Sacar', everything: 'Todo', buy: 'Comprar', treat: 'Curarse', healthy: 'Estás bien de salud.', treated: 'Ya estás curado', useBank: 'E · Cajero de {name}', useHospital: 'E · Urgencias de {name}',
    fainted: 'Te has desmayado', bill: 'Factura del hospital: {sum}', carState: 'Estado', carDead: 'El motor no va. Sal del coche con la E.', layer_missions: 'Misiones', layer_shops: 'Tiendas', layer_banks: 'Cajeros', layer_food: 'Comer y beber', layer_care: 'Salud', layer_police: 'Policía', mark: 'Marcar destino', unmark: 'Quitar la marca',
    travel: 'Ir ahora', arrived: 'Has llegado',
    bank: 'Banco', missionDone: 'Misión completada', restored: 'energía al máximo', skip: 'Intro: saltar · Espacio: frase siguiente', leaveShop: 'Intro: salir', noMoney: 'No tienes suficiente dinero', paidCash: 'pagado en efectivo', paidCard: 'pagado con tarjeta', goIn: 'E · Entrar en {name}', getOff: 'E · Baja para entrar en {name}', tribute: 'Homenaje a Eduard Boada (1942-2024). Diálogos de ficción. Voz generada con IA (ElevenLabs); no es la suya.',
    atlasHelp: 'Pulsa para elegir un lugar · Arrastra para mover · Rueda o pellizca para ampliar · Esc para salir', centerMap: 'Centrar', closeMap: 'Cerrar',
    atlasBlocked: 'No puedes llegar ahí. Elige una calle cercana.',
    language: 'Idioma', loading: 'Cargando…',
    help: 'W A S D / flechas: moverse · Mayús correr · C cámara · R volver a la calle\nArrastra para mirar · M mapa · V sonido\nF volar o aterrizar (Espacio subir, Ctrl bajar)\nB llamar a la bici · E subir o bajar de la bici o de un coche (Espacio freno de mano)\nG ver en Street View · N anotar un error\nP rendimiento · X vista de malla\nEsc menú · I inventario · J misiones',
    sound: 'Volumen: {value} %. Pulsa para cambiarlo. V: silenciar o activar el sonido.',
    cathedral: 'Catedral', amphitheatre: 'Anfiteatro', beach: 'Playa', high: 'm de altura',
    terrain: 'PNOA, MDT y LiDAR', vehicles: 'Parque de vehículos', population: 'Población',
    facadesOpen: 'Fachadas: medidas en las imágenes 3D Carrers del ICGC', facadesPhotos: 'Fachadas: © ICGC, CC BY-NC-ND 4.0',
    failed: 'No se ha podido cargar la ciudad',
    wrong: '¿Qué no cuadra aquí?', map: 'Mapa', saved: 'Nota guardada', unsaved: 'No se ha podido guardar la nota',
    mapTitle: 'GTArraco · qué está hecho', finished: 'Calles terminadas', find: 'Busca una calle', play: 'Ir al juego', noData: 'Sin datos',
    done: '{km} km terminados: suelo y casas de los dos lados', begun: '{km} km empezados', not: '{km} km sin empezar, de {all}', houses: '{n} casas aprobadas',
    debugTriangles: 'triángulos', debugDraws: 'llamadas', debugDrawing: 'dibujo', debugSight: 'visibilidad', debugShadows: 'sombras', debugMirrors: 'reflejos', debugRest: 'resto', debugMemory: 'Memoria', debugShapes: 'geometrías', debugPictures: 'texturas', debugInSight: 'objetos a la vista',
    debugHeavy: 'Lo más pesado en la imagen', debugHide: 'Pulsa para ocultarlo o volver a mostrarlo', debugMeasure: 'Medir el coste en la GPU', debugMeasureHelp: 'Compara el tiempo de la GPU con y sin cada grupo. Dura unos 15 s, con la imagen oculta.',
    view_normal: 'Normal', view_wire: 'Malla', view_xray: 'Rayos X', view_density: 'Densidad', view_overdraw: 'Sobredibujado',
    legend_wire: 'Triángulos de cada grupo con su color. Donde la malla se vuelve maciza hay demasiados.', legend_xray: 'Todo lo que se dibuja, también detrás de las paredes. Cuanto más brillante, más triángulos.', legend_density: 'Triángulos por píxel, de pocos a más de uno. En rojo: demasiado detalle para esa distancia.', legend_overdraw: 'Cuanto más claro, más veces se pinta el mismo píxel.',
    kind_ground: 'Terreno', kind_houses: 'Casas', kind_fronts: 'Fachadas', kind_landmarks: 'Monumentos', kind_trees: 'Árboles', kind_furniture: 'Mobiliario', kind_people: 'Peatones', kind_cars: 'Coches', kind_rail: 'Tren y estación', kind_player: 'Jugador',
  },
  en: {
    menu: 'Menu', tab_missions: 'Missions', tab_bag: 'Inventory', tab_saves: 'Saved games', tab_options: 'Options', tab_controls: 'Controls', goOn: 'Continue', leave: 'Leave', health: 'Health', stamina: 'Energy', cash: 'Cash', day: 'Day',
    story: 'Story: {done} of {all} missions', locked: 'Finish first: {names}', followed: 'Following', follow: 'Follow', again: 'Play again', empty: 'You carry nothing.', eat: 'Have it', neededNow: 'needed for the mission', autosave: 'The game saves itself in this browser. Here you can keep copies.', slot: 'Game', free: 'Empty', save: 'Save',
    load: 'Load', newGame: 'New game', sure: 'Sure?', savedGame: 'Game saved', notSaved: 'The game could not be saved', volume: 'Volume', picture: 'Picture quality', low: 'Low', middle: 'Medium', best: 'High', fov: 'Field of view', lookSpeed: 'Look speed',
    invert: 'Invert vertical axis', showHelp: 'Show the help', balance: 'In the account: {bank} · On you: {cash}', putIn: 'Pay in', takeOut: 'Withdraw', everything: 'All', buy: 'Buy', treat: 'Get treated', healthy: 'You are in good health.', treated: 'You are well again', useBank: 'E · Cash machine, {name}', useHospital: 'E · Emergency room, {name}',
    fainted: 'You passed out', bill: 'Hospital bill: {sum}', carState: 'Condition', carDead: 'The engine is dead. Press E to get out.', layer_missions: 'Missions', layer_shops: 'Shops', layer_banks: 'Cash machines', layer_food: 'Food and drink', layer_care: 'Health', layer_police: 'Police', mark: 'Set as destination', unmark: 'Remove mark',
    travel: 'Go there now', arrived: 'You have arrived',
    bank: 'Bank', missionDone: 'Mission complete', restored: 'energy full', skip: 'Enter: skip · Space: next line', leaveShop: 'Enter: leave', noMoney: 'Not enough money', paidCash: 'paid in cash', paidCard: 'paid by card', goIn: 'E · Enter {name}', getOff: 'E · Get off to enter {name}', tribute: 'A tribute to Eduard Boada (1942-2024). Fictional dialogue. AI-generated voice (ElevenLabs), not his own.',
    atlasHelp: 'Tap to choose a place · Drag to move · Scroll or pinch to zoom · Esc to exit', centerMap: 'Recenter', closeMap: 'Close',
    atlasBlocked: 'Cannot travel here. Choose a nearby street.',
    language: 'Language', loading: 'Loading…',
    help: 'W A S D / arrows: move · Shift run · C camera · R back to the street\nDrag to look around · M map · V sound\nF fly or land (Space up, Ctrl down)\nB call the bike · E get on or off the bike, or in or out of a car (Space hand brake)\nG open in Street View · N report a mistake\nP performance · X mesh view\nEsc menu · I inventory · J missions',
    sound: 'Volume: {value}%. Click to change. V: mute or unmute.',
    cathedral: 'Cathedral', amphitheatre: 'Amphitheatre', beach: 'Beach', high: 'm high',
    terrain: 'PNOA, MDT and LiDAR', vehicles: 'Vehicle fleet', population: 'Population',
    facadesOpen: 'Facades: measured in the 3D Carrers images by ICGC', facadesPhotos: 'Facades: © ICGC, CC BY-NC-ND 4.0',
    failed: 'The city could not be loaded',
    wrong: 'What is wrong here?', map: 'Map', saved: 'Note saved', unsaved: 'The note could not be saved',
    mapTitle: 'GTArraco · what is done', finished: 'Finished streets', find: 'Find a street', play: 'Go to the game', noData: 'No data',
    done: '{km} km finished: ground and houses on both sides', begun: '{km} km begun', not: '{km} km not begun, of {all}', houses: '{n} houses approved',
    debugTriangles: 'triangles', debugDraws: 'draws', debugDrawing: 'drawing', debugSight: 'visibility', debugShadows: 'shadows', debugMirrors: 'reflections', debugRest: 'rest', debugMemory: 'Memory', debugShapes: 'geometries', debugPictures: 'textures', debugInSight: 'objects in sight',
    debugHeavy: 'Heaviest in the picture', debugHide: 'Click to hide it or show it again', debugMeasure: 'Measure the cost on the GPU', debugMeasureHelp: 'Compares the time of the GPU with and without each group. Takes some 15 s, with the picture hidden.',
    view_normal: 'Normal', view_wire: 'Mesh', view_xray: 'X-ray', view_density: 'Density', view_overdraw: 'Overdraw',
    legend_wire: 'Triangles of each group in its colour. Where the mesh turns solid there are too many.', legend_xray: 'All that is drawn, also behind walls. The brighter, the more triangles.', legend_density: 'Triangles per pixel, from few to more than one. Red: too much detail for that distance.', legend_overdraw: 'The lighter, the more times the same pixel is painted.',
    kind_ground: 'Ground', kind_houses: 'Houses', kind_fronts: 'Fronts', kind_landmarks: 'Landmarks', kind_trees: 'Trees', kind_furniture: 'Furniture', kind_people: 'Pedestrians', kind_cars: 'Cars', kind_rail: 'Train and station', kind_player: 'Player',
  },
};

let chosen = 'ca';
try { const kept = localStorage.getItem(KEY); if (Object.hasOwn(TEXTS, kept)) chosen = kept; } catch { /* private window */ }
const listeners = [], box = document.querySelector('#language');

export const language = () => chosen;
export const t = (key, values = {}) => TEXTS[chosen][key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
export const onLanguage = (f) => { listeners.push(f); };

function translate() {
  document.documentElement.lang = chosen;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  box.setAttribute('aria-label', t('language'));
  for (const b of box.children) b.setAttribute('aria-pressed', b.lang === chosen);
  for (const f of listeners) f();
}

export function choose(code) {
  chosen = code;
  try { localStorage.setItem(KEY, code); } catch { /* private window */ }
  translate();
}

for (const [code, name] of Object.entries(NAMES)) {
  const b = document.createElement('button');
  b.type = 'button'; b.lang = code; b.title = name; b.textContent = code.toUpperCase();
  b.onclick = () => { choose(code); b.blur(); };
  box.append(b);
}
translate();
