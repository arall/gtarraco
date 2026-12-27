// The words of the screen in Catalan, Spanish and English, and which language is chosen. Names of streets, squares and cars stay as they are.
// Elements with data-t="key" are filled in here; whoever writes text by hand uses t(key) and hears of a change through onLanguage.
const KEY = 'tarragona.language', NAMES = { ca: 'Català', es: 'Español', en: 'English' };

const TEXTS = {
  ca: {
    bank: 'Banc', missionDone: 'Missió completada', restored: 'energia al màxim', skip: 'Retorn: saltar · Espai: frase següent', leaveShop: 'Retorn: sortir', noMoney: 'No tens prou diners', paidCash: 'pagat en efectiu', paidCard: 'pagat amb targeta', goIn: 'E · Entra a {name}', getOff: 'E · Baixa per entrar a {name}', tribute: 'Homenatge a Eduard Boada (1942-2024). Diàlegs de ficció. Veu generada amb IA (ElevenLabs); no és la seva.',
    atlasHelp: 'Toca per anar-hi · Arrossega per moure · Roda o pessiga per fer zoom · Esc per sortir', centerMap: 'Centra', closeMap: 'Tanca',
    atlasBlocked: 'No hi pots anar. Tria un carrer proper.',
    language: 'Idioma', loading: 'Carregant…',
    help: 'W A S D / fletxes: moure\'s · Maj córrer · C càmera · R tornar al carrer\nArrossega per mirar · M mapa · V so\nF volar o aterrar (Espai pujar, Ctrl baixar)\nB cridar la bici · E pujar o baixar de la bici o d\'un cotxe (Espai fre de mà)\nG veure a Street View · N anotar un error\nP rendiment · X vista de malla',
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
    bank: 'Banco', missionDone: 'Misión completada', restored: 'energía al máximo', skip: 'Intro: saltar · Espacio: frase siguiente', leaveShop: 'Intro: salir', noMoney: 'No tienes suficiente dinero', paidCash: 'pagado en efectivo', paidCard: 'pagado con tarjeta', goIn: 'E · Entrar en {name}', getOff: 'E · Baja para entrar en {name}', tribute: 'Homenaje a Eduard Boada (1942-2024). Diálogos de ficción. Voz generada con IA (ElevenLabs); no es la suya.',
    atlasHelp: 'Pulsa para viajar · Arrastra para mover · Rueda o pellizca para ampliar · Esc para salir', centerMap: 'Centrar', closeMap: 'Cerrar',
    atlasBlocked: 'No puedes llegar ahí. Elige una calle cercana.',
    language: 'Idioma', loading: 'Cargando…',
    help: 'W A S D / flechas: moverse · Mayús correr · C cámara · R volver a la calle\nArrastra para mirar · M mapa · V sonido\nF volar o aterrizar (Espacio subir, Ctrl bajar)\nB llamar a la bici · E subir o bajar de la bici o de un coche (Espacio freno de mano)\nG ver en Street View · N anotar un error\nP rendimiento · X vista de malla',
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
    bank: 'Bank', missionDone: 'Mission complete', restored: 'energy full', skip: 'Enter: skip · Space: next line', leaveShop: 'Enter: leave', noMoney: 'Not enough money', paidCash: 'paid in cash', paidCard: 'paid by card', goIn: 'E · Enter {name}', getOff: 'E · Get off to enter {name}', tribute: 'A tribute to Eduard Boada (1942-2024). Fictional dialogue. AI-generated voice (ElevenLabs), not his own.',
    atlasHelp: 'Tap to travel · Drag to move · Scroll or pinch to zoom · Esc to exit', centerMap: 'Recenter', closeMap: 'Close',
    atlasBlocked: 'Cannot travel here. Choose a nearby street.',
    language: 'Language', loading: 'Loading…',
    help: 'W A S D / arrows: move · Shift run · C camera · R back to the street\nDrag to look around · M map · V sound\nF fly or land (Space up, Ctrl down)\nB call the bike · E get on or off the bike, or in or out of a car (Space hand brake)\nG open in Street View · N report a mistake\nP performance · X mesh view',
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

for (const [code, name] of Object.entries(NAMES)) {
  const b = document.createElement('button');
  b.type = 'button'; b.lang = code; b.title = name; b.textContent = code.toUpperCase();
  b.onclick = () => {
    chosen = code;
    try { localStorage.setItem(KEY, code); } catch { /* private window */ }
    translate(); b.blur();
  };
  box.append(b);
}
translate();
