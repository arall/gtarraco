// The words of the screen in Catalan, Spanish and English, and which language is chosen. Names of streets, squares and cars stay as they are.
// Elements with data-t="key" are filled in here; whoever writes text by hand uses t(key) and hears of a change through onLanguage.
const KEY = 'tarragona.language';
export const NAMES = { ca: 'Català', es: 'Español', en: 'English' };

const TEXTS = {
  ca: {
    busHelp: 'Fer cua o demanar parada al 21. Torna a prémer per cancel·lar.', busMissed: 'No es pot baixar a {stop}. Propera parada: {next}.',
    busJoin: 'E · Agafa el 21 · {stop}', busCancel: 'E · Deixa la cua · {stop}', busBoard: '21 · Pujant al bus', busNext: 'E · Baixa a {stop}', busRequested: 'E · Cancel·la la baixada a {stop}', busLeave: '21 · Baixant a {stop}',
    slot_hat: 'Cap', slot_eyes: 'Ulleres', slot_top: 'Part de dalt', slot_low: 'Pantalons', slot_shoes: 'Calçat',
    item_bare: 'Sense barret', item_cap: 'Gorra', item_fedora: 'Barret', item_flat: 'Gorra plana', item_none: 'Sense ulleres', item_shades: 'De sol', item_glasses: 'Graduades',
    item_blue: 'Samarreta blava', item_black: 'Samarreta negra', item_red: 'Samarreta vermella', item_green: 'Samarreta verda', item_polo: 'Polo', item_long: 'Màniga llarga', item_knit: 'Jersei', item_jacket: 'Americana', item_stripes: 'Samarreta de ratlles',
    item_denim: 'Texans', item_dark: 'Texans foscos', item_wool: 'De llana', item_suit: 'De vestir', item_bermuda: 'Bermudes', item_shorts: 'Curts', item_cutoffs: 'Texans curts', item_trainers: 'Vambes blanques', item_leather: 'Sabates de pell', item_sport: 'Esportives',
    wardrobe: 'Roba', wearOutfit: 'Posa-t’ho', wearingOutfit: 'Ho portes posat', buyOutfit: 'Compra i posa-t’ho',
    tools: 'Eines per treballar en la ciutat',
    peek: 'Mostra-ho tot', touchPeek: 'L\'ull mostra la salut, els diners i la missió',
    key_shift: 'Maj', key_space: 'Espai', key_drag: 'Arrossega', on_foot: 'A peu', on_bike: 'En bici', on_car: 'En cotxe', on_fly: 'Volant', on_always: 'Sempre', on_tools: 'Eines', walk: 'Camina', run: 'Corre', lookRound: 'Mira al voltant',
    enterThing: 'Entra o puja', callBike: 'Crida la bici', pedal: 'Pedala', brake: 'Frena', steer: 'Gira', sprint: 'Esprinta', getDown: 'Baixa', gas: 'Accelera', brakeBack: 'Frena i marxa enrere', handBrake: 'Fre de mà', serveCar: 'Taller o garatge', flyOn: 'Avança',
    flyUp: 'Puja', flyDown: 'Baixa', landHere: 'Aterra', camera: 'Canvia la càmera', flyLand: 'Vola o aterra', toStreet: 'Torna al carrer', jump: 'Salta a un lloc', soundOnOff: 'So', openStreetView: 'Mira-ho a Street View', reportFault: 'Anota un error', performance: 'Rendiment', meshView: 'Vista de malla',
    getOnBike: 'E · Puja a la bici', getInCar: 'E · Condueix: {name}', skipTouch: 'Salta', touchStick: 'Mou el dit per la meitat esquerra per avançar', touchLook: 'Arrossega per la dreta per mirar', touchRun: 'Mantén la doble fletxa per córrer', touchBike: 'El botó de la bici la crida i hi puges', touchSteer: 'Mou el dit per la meitat esquerra per girar', touchPedals: 'Fletxes de la dreta: accelera i frena', touchHand: 'El cercle és el fre de mà', touchOff: 'La porta serveix per baixar, gairebé aturat', touchHeight: 'Fletxes de la dreta: puja i baixa',
    touchLand: 'La fletxa amb una línia aterra',
    tab_work: 'Feines', home: 'Casa', calling: 'Algú truca a la policia', heat_car: 'Saben quin cotxe portes', heat_bike: 'Saben que vas en bici', heat_person: 'Saben com ets', unknown_car: 'Ja no busquen aquest cotxe, però saben com ets', wanted: 'La policia et busca', caught: 'Detingut', fine: 'Multa: {sum}', force_mossos: 'Arriben els Mossos d’Esquadra', force_block: 'Control policial a prop', force_arro: 'Arriba l’ARRO dels Mossos', force_gei: 'Arriba el GEI, amb helicòpter', unknown: 'Ja no et reconeixen', notNow: 'Primer desfes-te de la policia.', work_delivery: 'Repartidor', work_taxi: 'Taxi', work_ambulance: 'Ambulància', delivery_help: 'Recull el menjar i porta\'l a casa del client, en bici o a peu', taxi_help: 'Porta passatgers amb qualsevol cotxe; sense cops paguen més',
    ambulance_help: 'Porta ferits a l\'hospital amb qualsevol cotxe', delivery_0: 'Recull la comanda a {name}', delivery_1: 'Porta-la a {name}', taxi_0: 'Recull el passatger a {name}', taxi_1: 'Porta\'l a {name}', ambulance_0: 'Recull el ferit a {name}', ambulance_1: 'Porta\'l a {name}', needCar: 'Et cal un cotxe', noCar: 'Deixa el cotxe: es reparteix en bici o a peu', goTo: 'Cap a {name}', tooLate: 'Has fet tard. N\'hi ha una altra.', noCheat: 'Feina cancel·lada: volant o saltant pel mapa no val.',
    noWork: 'Ara no hi ha feina per aquí.', workHelp: 'Un encàrrec darrere l\'altre: com més seguits, més paguen.', workDone: '{n} fets', startWork: 'Comença', stopWork: 'Plega', driveIn: 'Q · {name}', bringCar: 'Vine-hi amb un cotxe.', mend: 'Repara', sound_car: 'El cotxe està bé.', paint: 'Pinta', paint_white: 'Blanc', paint_grey: 'Gris',
    paint_black: 'Negre', paint_blue: 'Blau', paint_red: 'Vermell', paint_green: 'Verd', paint_beige: 'Beix', paint_yellow: 'Groc', bed: 'Llit', bedHelp: 'Descansar cura i desa la partida', nap: 'Descansa 4 h', night: 'Dorm fins demà', saved_night: 'Has descansat · Partida desada', keepCar: 'Guarda\'l',
    takeCar: 'Agafa\'l', garageRoom: 'Garatge: {n} de {most}', noRoom: 'No hi ha lloc al carrer per treure\'l.', skill_breath: 'Resistència', skill_legs: 'Cames', skill_wheel: 'Conducció', layer_garage: 'Tallers',
    startGame: 'Juga', back: 'Torna', mainMenu: 'Menú principal', tab_credits: 'Crèdits', newGameHelp: 'Es perdrà la partida actual; les còpies es queden.',
    menu: 'Menú', tab_missions: 'Missions', tab_bag: 'Inventari', tab_saves: 'Partides', tab_options: 'Opcions', tab_controls: 'Controls', goOn: 'Continua', leave: 'Surt', health: 'Salut', stamina: 'Energia', cash: 'Efectiu', day: 'Dia',
    story: 'Història: {done} de {all} missions', locked: 'Abans cal acabar: {names}', followed: 'La segueixes', follow: 'Segueix-la', again: 'Repeteix-la', empty: 'No portes res.', eat: 'Pren-t\'ho', neededNow: 'cal per a la missió', autosave: 'La partida es desa sola en aquest navegador. Aquí en pots guardar còpies.', slot: 'Partida', free: 'Buida', save: 'Desa',
    load: 'Carrega', newGame: 'Partida nova', sure: 'Segur?', savedGame: 'Partida desada', notSaved: 'No s\'ha pogut desar la partida', volume: 'Volum', picture: 'Qualitat de la imatge', low: 'Baixa', middle: 'Mitjana', best: 'Alta', fov: 'Camp de visió', lookSpeed: 'Velocitat de la mirada',
    invert: 'Inverteix l\'eix vertical', subtitles: 'Subtítols', voices: 'Veus del carrer i de la policia', says_walker: 'Vianant', says_driver: 'Conductor', says_central: 'Central', says_patrol: 'Patrulla {n}', says_air: 'Helicòpter', says_foot: 'Agent · {corps}', says_megaphone: 'Megàfon · {corps}', balance: 'Al compte: {bank} · A sobre: {cash}', putIn: 'Ingressa', takeOut: 'Treu', everything: 'Tot', buy: 'Compra', treat: 'Cura\'t', healthy: 'Estàs bé de salut.', treated: 'Ja estàs curat', useBank: 'E · Caixer de {name}', useHospital: 'E · Urgències de {name}',
    fainted: 'T\'has desmaiat', bill: 'Factura de l\'hospital: {sum}', carState: 'Estat', carDead: 'El motor no va. Surt del cotxe.', layer_missions: 'Missions', layer_shops: 'Botigues', layer_banks: 'Caixers', layer_food: 'Menjar i beure', layer_care: 'Salut', layer_police: 'Policia', mark: 'Marca el destí', unmark: 'Treu la marca',
    travel: 'Ves-hi ara', arrived: 'Has arribat',
    bank: 'Banc', missionDone: 'Missió completada', restored: 'energia al màxim', skip: 'Retorn: saltar · Espai: frase següent', leaveShop: 'Retorn: sortir', noMoney: 'No tens prou diners', paidCash: 'pagat en efectiu', paidCard: 'pagat amb targeta', goIn: 'E · Entra a {name}', getOff: 'E · Baixa per entrar a {name}',
    atlasHelp: 'Toca per triar un lloc · Arrossega per moure · Roda o pessiga per fer zoom · Esc per sortir', centerMap: 'Centra',
    atlasBlocked: 'No hi pots anar. Tria un carrer proper.',
    language: 'Idioma', loading: 'Carregant…',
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
    busHelp: 'Hacer cola o pedir parada en el 21. Vuelve a pulsar para cancelar.', busMissed: 'No se puede bajar en {stop}. Próxima parada: {next}.',
    busJoin: 'E · Coger el 21 · {stop}', busCancel: 'E · Salir de la cola · {stop}', busBoard: '21 · Subiendo al bus', busNext: 'E · Bajar en {stop}', busRequested: 'E · Cancelar bajada en {stop}', busLeave: '21 · Bajando en {stop}',
    slot_hat: 'Cabeza', slot_eyes: 'Gafas', slot_top: 'Parte de arriba', slot_low: 'Pantalones', slot_shoes: 'Calzado',
    item_bare: 'Sin sombrero', item_cap: 'Gorra', item_fedora: 'Sombrero', item_flat: 'Boina', item_none: 'Sin gafas', item_shades: 'De sol', item_glasses: 'Graduadas',
    item_blue: 'Camiseta azul', item_black: 'Camiseta negra', item_red: 'Camiseta roja', item_green: 'Camiseta verde', item_polo: 'Polo', item_long: 'Manga larga', item_knit: 'Jersey', item_jacket: 'Americana', item_stripes: 'Camiseta de rayas',
    item_denim: 'Vaqueros', item_dark: 'Vaqueros oscuros', item_wool: 'De lana', item_suit: 'De vestir', item_bermuda: 'Bermudas', item_shorts: 'Cortos', item_cutoffs: 'Vaqueros cortos', item_trainers: 'Zapatillas blancas', item_leather: 'Zapatos de piel', item_sport: 'Deportivas',
    wardrobe: 'Ropa', wearOutfit: 'Ponértelo', wearingOutfit: 'Lo llevas puesto', buyOutfit: 'Comprar y ponértelo',
    tools: 'Herramientas para trabajar en la ciudad',
    peek: 'Mostrar todo', touchPeek: 'El ojo muestra la salud, el dinero y la misión',
    key_shift: 'Mayús', key_space: 'Espacio', key_drag: 'Arrastra', on_foot: 'A pie', on_bike: 'En bici', on_car: 'En coche', on_fly: 'Volando', on_always: 'Siempre', on_tools: 'Herramientas', walk: 'Caminar', run: 'Correr', lookRound: 'Mirar alrededor',
    enterThing: 'Entrar o subir', callBike: 'Llamar a la bici', pedal: 'Pedalear', brake: 'Frenar', steer: 'Girar', sprint: 'Esprintar', getDown: 'Bajar', gas: 'Acelerar', brakeBack: 'Frenar y marcha atrás', handBrake: 'Freno de mano', serveCar: 'Taller o garaje', flyOn: 'Avanzar',
    flyUp: 'Subir', flyDown: 'Bajar', landHere: 'Aterrizar', camera: 'Cambiar la cámara', flyLand: 'Volar o aterrizar', toStreet: 'Volver a la calle', jump: 'Saltar a un lugar', soundOnOff: 'Sonido', openStreetView: 'Ver en Street View', reportFault: 'Anotar un error', performance: 'Rendimiento', meshView: 'Vista de malla',
    getOnBike: 'E · Subir a la bici', getInCar: 'E · Conducir: {name}', skipTouch: 'Saltar', touchStick: 'Mueve el dedo por la mitad izquierda para avanzar', touchLook: 'Arrastra por la derecha para mirar', touchRun: 'Mantén la doble flecha para correr', touchBike: 'El botón de la bici la llama y te subes', touchSteer: 'Mueve el dedo por la mitad izquierda para girar', touchPedals: 'Flechas de la derecha: acelerar y frenar', touchHand: 'El círculo es el freno de mano', touchOff: 'La puerta sirve para bajar, casi parado', touchHeight: 'Flechas de la derecha: subir y bajar',
    touchLand: 'La flecha con una línea aterriza',
    tab_work: 'Trabajos', home: 'Casa', calling: 'Alguien llama a la policía', heat_car: 'Saben qué coche llevas', heat_bike: 'Saben que vas en bici', heat_person: 'Saben cómo eres', unknown_car: 'Ya no buscan este coche, pero saben cómo eres', wanted: 'Te busca la policía', caught: 'Detenido', fine: 'Multa: {sum}', force_mossos: 'Llegan los Mossos d’Esquadra', force_block: 'Control policial cerca', force_arro: 'Llega el ARRO de los Mossos', force_gei: 'Llega el GEI, con helicóptero', unknown: 'Ya no te reconocen', notNow: 'Primero líbrate de la policía.', work_delivery: 'Repartidor', work_taxi: 'Taxi', work_ambulance: 'Ambulancia', delivery_help: 'Recoge la comida y llévala a casa del cliente, en bici o a pie', taxi_help: 'Lleva pasajeros con cualquier coche; sin golpes pagan más',
    ambulance_help: 'Lleva heridos al hospital con cualquier coche', delivery_0: 'Recoge el pedido en {name}', delivery_1: 'Llévalo a {name}', taxi_0: 'Recoge al pasajero en {name}', taxi_1: 'Llévalo a {name}', ambulance_0: 'Recoge al herido en {name}', ambulance_1: 'Llévalo a {name}', needCar: 'Necesitas un coche', noCar: 'Deja el coche: se reparte en bici o a pie', goTo: 'Hacia {name}', tooLate: 'Has llegado tarde. Hay otro encargo.', noCheat: 'Trabajo cancelado: volando o saltando por el mapa no vale.',
    noWork: 'Ahora no hay trabajo por aquí.', workHelp: 'Un encargo tras otro: cuantos más seguidos, más pagan.', workDone: '{n} hechos', startWork: 'Empezar', stopWork: 'Dejarlo', driveIn: 'Q · {name}', bringCar: 'Ven con un coche.', mend: 'Reparar', sound_car: 'El coche está bien.', paint: 'Pintar', paint_white: 'Blanco', paint_grey: 'Gris',
    paint_black: 'Negro', paint_blue: 'Azul', paint_red: 'Rojo', paint_green: 'Verde', paint_beige: 'Beige', paint_yellow: 'Amarillo', bed: 'Cama', bedHelp: 'Descansar cura y guarda la partida', nap: 'Descansar 4 h', night: 'Dormir hasta mañana', saved_night: 'Has descansado · Partida guardada', keepCar: 'Guardarlo',
    takeCar: 'Cogerlo', garageRoom: 'Garaje: {n} de {most}', noRoom: 'No hay sitio en la calle para sacarlo.', skill_breath: 'Resistencia', skill_legs: 'Piernas', skill_wheel: 'Conducción', layer_garage: 'Talleres',
    startGame: 'Jugar', back: 'Volver', mainMenu: 'Menú principal', tab_credits: 'Créditos', newGameHelp: 'Se perderá la partida actual; las copias se quedan.',
    menu: 'Menú', tab_missions: 'Misiones', tab_bag: 'Inventario', tab_saves: 'Partidas', tab_options: 'Opciones', tab_controls: 'Controles', goOn: 'Continuar', leave: 'Salir', health: 'Salud', stamina: 'Energía', cash: 'Efectivo', day: 'Día',
    story: 'Historia: {done} de {all} misiones', locked: 'Antes hay que acabar: {names}', followed: 'La sigues', follow: 'Seguir', again: 'Repetir', empty: 'No llevas nada.', eat: 'Tomar', neededNow: 'hace falta para la misión', autosave: 'La partida se guarda sola en este navegador. Aquí puedes guardar copias.', slot: 'Partida', free: 'Vacía', save: 'Guardar',
    load: 'Cargar', newGame: 'Partida nueva', sure: '¿Seguro?', savedGame: 'Partida guardada', notSaved: 'No se ha podido guardar la partida', volume: 'Volumen', picture: 'Calidad de la imagen', low: 'Baja', middle: 'Media', best: 'Alta', fov: 'Campo de visión', lookSpeed: 'Velocidad de la mirada',
    invert: 'Invertir el eje vertical', subtitles: 'Subtítulos', voices: 'Voces de la calle y de la policía', says_walker: 'Peatón', says_driver: 'Conductor', says_central: 'Central', says_patrol: 'Patrulla {n}', says_air: 'Helicóptero', says_foot: 'Agente · {corps}', says_megaphone: 'Megáfono · {corps}', balance: 'En la cuenta: {bank} · Encima: {cash}', putIn: 'Ingresar', takeOut: 'Sacar', everything: 'Todo', buy: 'Comprar', treat: 'Curarse', healthy: 'Estás bien de salud.', treated: 'Ya estás curado', useBank: 'E · Cajero de {name}', useHospital: 'E · Urgencias de {name}',
    fainted: 'Te has desmayado', bill: 'Factura del hospital: {sum}', carState: 'Estado', carDead: 'El motor no va. Sal del coche.', layer_missions: 'Misiones', layer_shops: 'Tiendas', layer_banks: 'Cajeros', layer_food: 'Comer y beber', layer_care: 'Salud', layer_police: 'Policía', mark: 'Marcar destino', unmark: 'Quitar la marca',
    travel: 'Ir ahora', arrived: 'Has llegado',
    bank: 'Banco', missionDone: 'Misión completada', restored: 'energía al máximo', skip: 'Intro: saltar · Espacio: frase siguiente', leaveShop: 'Intro: salir', noMoney: 'No tienes suficiente dinero', paidCash: 'pagado en efectivo', paidCard: 'pagado con tarjeta', goIn: 'E · Entrar en {name}', getOff: 'E · Baja para entrar en {name}',
    atlasHelp: 'Pulsa para elegir un lugar · Arrastra para mover · Rueda o pellizca para ampliar · Esc para salir', centerMap: 'Centrar',
    atlasBlocked: 'No puedes llegar ahí. Elige una calle cercana.',
    language: 'Idioma', loading: 'Cargando…',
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
    busHelp: 'Queue or request a stop on the 21. Press again to cancel.', busMissed: 'Unable to get off at {stop}. Next stop: {next}.',
    busJoin: 'E · Take the 21 · {stop}', busCancel: 'E · Leave the queue · {stop}', busBoard: '21 · Boarding', busNext: 'E · Get off at {stop}', busRequested: 'E · Cancel stop request for {stop}', busLeave: '21 · Getting off at {stop}',
    slot_hat: 'Headwear', slot_eyes: 'Eyewear', slot_top: 'Top', slot_low: 'Trousers', slot_shoes: 'Footwear',
    item_bare: 'Bareheaded', item_cap: 'Cap', item_fedora: 'Fedora', item_flat: 'Flat cap', item_none: 'No glasses', item_shades: 'Sunglasses', item_glasses: 'Glasses',
    item_blue: 'Blue T-shirt', item_black: 'Black T-shirt', item_red: 'Red T-shirt', item_green: 'Green T-shirt', item_polo: 'Polo', item_long: 'Long sleeves', item_knit: 'Sweater', item_jacket: 'Blazer', item_stripes: 'Striped T-shirt',
    item_denim: 'Jeans', item_dark: 'Dark jeans', item_wool: 'Wool trousers', item_suit: 'Suit trousers', item_bermuda: 'Bermuda shorts', item_shorts: 'Shorts', item_cutoffs: 'Cutoffs', item_trainers: 'White trainers', item_leather: 'Leather shoes', item_sport: 'Running shoes',
    wardrobe: 'Clothes', wearOutfit: 'Wear', wearingOutfit: 'Wearing', buyOutfit: 'Buy and wear',
    tools: 'Tools for working on the town',
    peek: 'Show everything', touchPeek: 'The eye shows health, money and the mission',
    key_shift: 'Shift', key_space: 'Space', key_drag: 'Drag', on_foot: 'On foot', on_bike: 'By bike', on_car: 'By car', on_fly: 'Flying', on_always: 'Always', on_tools: 'Tools', walk: 'Walk', run: 'Run', lookRound: 'Look around',
    enterThing: 'Enter or get on', callBike: 'Call the bike', pedal: 'Pedal', brake: 'Brake', steer: 'Steer', sprint: 'Sprint', getDown: 'Get off or out', gas: 'Accelerate', brakeBack: 'Brake and reverse', handBrake: 'Hand brake', serveCar: 'Workshop or garage', flyOn: 'Move',
    flyUp: 'Up', flyDown: 'Down', landHere: 'Land', camera: 'Change the camera', flyLand: 'Fly or land', toStreet: 'Back to the street', jump: 'Jump to a place', soundOnOff: 'Sound', openStreetView: 'See it in Street View', reportFault: 'Report a mistake', performance: 'Performance', meshView: 'Mesh view',
    getOnBike: 'E · Get on the bike', getInCar: 'E · Drive: {name}', skipTouch: 'Skip', touchStick: 'Move a finger on the left half to go', touchLook: 'Drag on the right to look', touchRun: 'Hold the double arrow to run', touchBike: 'The bike button calls it and gets you on', touchSteer: 'Move a finger on the left half to steer', touchPedals: 'Arrows on the right: accelerate and brake', touchHand: 'The circle is the hand brake', touchOff: 'The door gets you out, when almost still', touchHeight: 'Arrows on the right: up and down',
    touchLand: 'The arrow with a line lands',
    tab_work: 'Work', home: 'Home', calling: 'Somebody is calling the police', heat_car: 'They know your car', heat_bike: 'They know you are on a bike', heat_person: 'They know what you look like', unknown_car: 'They no longer look for this car, but they know what you look like', wanted: 'The police are after you', caught: 'Arrested', fine: 'Fine: {sum}', force_mossos: 'The Mossos d’Esquadra are coming', force_block: 'Police roadblock nearby', force_arro: 'The Mossos riot unit (ARRO) is coming', force_gei: 'The special unit (GEI) is coming, with a helicopter', unknown: 'They no longer recognise you', notNow: 'Get rid of the police first.', work_delivery: 'Delivery rider', work_taxi: 'Taxi', work_ambulance: 'Ambulance', delivery_help: 'Fetch the food and take it to the customer, by bike or on foot', taxi_help: 'Drive passengers in any car; they pay more without knocks',
    ambulance_help: 'Drive the injured to hospital in any car', delivery_0: 'Fetch the order at {name}', delivery_1: 'Take it to {name}', taxi_0: 'Pick up the passenger at {name}', taxi_1: 'Drive to {name}', ambulance_0: 'Pick up the injured at {name}', ambulance_1: 'Drive to {name}', needCar: 'You need a car', noCar: 'Leave the car: deliveries go by bike or on foot', goTo: 'To {name}', tooLate: 'Too late. There is another one.', noCheat: 'Work cancelled: no flying or jumping over the map.',
    noWork: 'No work around here now.', workHelp: 'One after another: the longer the run, the better the pay.', workDone: '{n} done', startWork: 'Start', stopWork: 'Stop', driveIn: 'Q · {name}', bringCar: 'Come here with a car.', mend: 'Repair', sound_car: 'The car is fine.', paint: 'Paint', paint_white: 'White', paint_grey: 'Grey',
    paint_black: 'Black', paint_blue: 'Blue', paint_red: 'Red', paint_green: 'Green', paint_beige: 'Beige', paint_yellow: 'Yellow', bed: 'Bed', bedHelp: 'Rest heals and saves the game', nap: 'Rest 4 h', night: 'Sleep until tomorrow', saved_night: 'Rested · Game saved', keepCar: 'Put it away',
    takeCar: 'Take it out', garageRoom: 'Garage: {n} of {most}', noRoom: 'No room in the street to take it out.', skill_breath: 'Endurance', skill_legs: 'Legs', skill_wheel: 'Driving', layer_garage: 'Workshops',
    startGame: 'Play', back: 'Back', mainMenu: 'Main menu', tab_credits: 'Credits', newGameHelp: 'The current game will be lost; the copies stay.',
    menu: 'Menu', tab_missions: 'Missions', tab_bag: 'Inventory', tab_saves: 'Saved games', tab_options: 'Options', tab_controls: 'Controls', goOn: 'Continue', leave: 'Leave', health: 'Health', stamina: 'Energy', cash: 'Cash', day: 'Day',
    story: 'Story: {done} of {all} missions', locked: 'Finish first: {names}', followed: 'Following', follow: 'Follow', again: 'Play again', empty: 'You carry nothing.', eat: 'Have it', neededNow: 'needed for the mission', autosave: 'The game saves itself in this browser. Here you can keep copies.', slot: 'Game', free: 'Empty', save: 'Save',
    load: 'Load', newGame: 'New game', sure: 'Sure?', savedGame: 'Game saved', notSaved: 'The game could not be saved', volume: 'Volume', picture: 'Picture quality', low: 'Low', middle: 'Medium', best: 'High', fov: 'Field of view', lookSpeed: 'Look speed',
    invert: 'Invert vertical axis', subtitles: 'Subtitles', voices: 'Voices of the street and the police', says_walker: 'Passer-by', says_driver: 'Driver', says_central: 'Control', says_patrol: 'Patrol {n}', says_air: 'Helicopter', says_foot: 'Officer · {corps}', says_megaphone: 'Loudspeaker · {corps}', balance: 'In the account: {bank} · On you: {cash}', putIn: 'Pay in', takeOut: 'Withdraw', everything: 'All', buy: 'Buy', treat: 'Get treated', healthy: 'You are in good health.', treated: 'You are well again', useBank: 'E · Cash machine, {name}', useHospital: 'E · Emergency room, {name}',
    fainted: 'You passed out', bill: 'Hospital bill: {sum}', carState: 'Condition', carDead: 'The engine is dead. Get out of the car.', layer_missions: 'Missions', layer_shops: 'Shops', layer_banks: 'Cash machines', layer_food: 'Food and drink', layer_care: 'Health', layer_police: 'Police', mark: 'Set as destination', unmark: 'Remove mark',
    travel: 'Go there now', arrived: 'You have arrived',
    bank: 'Bank', missionDone: 'Mission complete', restored: 'energy full', skip: 'Enter: skip · Space: next line', leaveShop: 'Enter: leave', noMoney: 'Not enough money', paidCash: 'paid in cash', paidCard: 'paid by card', goIn: 'E · Enter {name}', getOff: 'E · Get off to enter {name}',
    atlasHelp: 'Tap to choose a place · Drag to move · Scroll or pinch to zoom · Esc to exit', centerMap: 'Recenter',
    atlasBlocked: 'Cannot travel here. Choose a nearby street.',
    language: 'Language', loading: 'Loading…',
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
export const labelIn = (lang, key) => TEXTS[lang][key];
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
