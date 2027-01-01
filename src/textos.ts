export type Idioma = 'es' | 'en';
type Dato = [valor: string, nota: string];
export interface Capitulo {
  id: string; palabra: string; titulo: string; texto: string; datos?: Dato[];
  /** pieza del modelo → etiqueta */
  marcas?: [pieza: string, texto: string][];
}
/** Cosas que el robot hace en la calle, con lo que Tesla ha mostrado de verdad. */
export interface Hazana { id: 'correr' | 'bailar' | 'kungfu' | 'cargar' | 'saludar'; nombre: string; texto: string }
export interface Textos {
  titulo: string; descripcion: string; capitulos: Capitulo[];
  ui: Record<'saltar' | 'sonidoSi' | 'sonidoNo' | 'reproducir' | 'pausar' | 'otroIdioma' | 'empezar' | 'empezarMudo' | 'autor' | 'cargando' | 'partes' | 'separar' | 'cerrar' | 'piel' | 'ayuda' | 'sin3d' | 'mano' | 'quitar' | 'color' | 'otroColor' | 'acabado' | 'brillo' | 'mate' | 'metal' | 'visor' | 'haz' | 'calle' | 'estudio' | 'escribe' | 'enviar' | 'microfono' | 'oyendo' | 'guardadas' | 'conGrok' | 'conectar' | 'clave' | 'claveNota' | 'guardar' | 'pensando' | 'falla' | 'claveMala' | 'velocidad' | 'pasos' | 'cerrarPanel', string>;
  nombres: Record<string, string>; linea: [cuando: string, que: string][]; hazanas: Hazana[]; colores: [nombre: string, hex: string][]; luces: [nombre: string, hex: string][];
  charla: { saludo: string; ideas: string[]; respuestas: Record<'hola' | 'quien' | 'hacer' | 'bateria' | 'manos' | 'precio' | 'seguro' | 'historia' | 'donde' | 'chiste' | 'accion' | 'nose', string> };
  fuentes: { titulo: string; intro: string; filas: [dato: string, estado: string, url: string, sitio: string][]; cierre: string; repo: string; aviso: string };
}

const W = 'https://en.wikipedia.org/wiki/Optimus_(robot)';
const H = 'https://optimusk.blog/blog/tesla-optimus-hardware-specs/';
const B = 'https://www.basenor.com/blogs/news/tesla-optimus-gen-3-hands-22-dof-50-actuators-explained';
const E = 'https://electrek.co/2024/04/10/tesla-reveals-humanoid-robot-technology-new-patents/';

export const IDS = ['inicio', 'modelo', 'pecho', 'pelvis', 'pierna', 'pie', 'brazo', 'mano', 'cabeza', 'piel', 'calle', 'hace', 'habla', 'taller'] as const;
export type Id = (typeof IDS)[number];
const V = 'https://www.theverge.com/2021/8/19/22633514/tesla-robot-humanoid-elon-musk-ai-day';
const K = 'https://insideevs.com/news/527781/tesla-bot-prototype-confirmed-2022/';
const R = 'https://www.eweek.com/news/tesla-running-robot/';
const O = 'https://www.openstreetmap.org/copyright';
const N = 'https://data.cityofnewyork.us/';
const X = 'https://docs.x.ai/docs/overview';
const S = 'https://sketchfab.com/3d-models/';
const G = 'https://github.com/microsoft/Microsoft-Rocketbox';
const A = 'https://polyhaven.com/textures';
const P = 'https://polyhaven.com/hdris';

const es: Textos = {
  titulo: 'Optimus Gen 3 | Tesla',
  descripcion: 'Conoce al robot humanoide de Tesla en 3D: míralo correr por Times Square, ábrelo pieza por pieza, píntalo y habla con él.',
  capitulos: [
    { id: 'inicio', palabra: 'Optimus', titulo: 'Optimus Gen 3', texto: '¡Hola! Soy el robot humanoide de Tesla. Pablo Sánchez me trajo a esta sala de exhibición en Times Square, y parece que todos quieren una foto. Baja conmigo: te enseño cómo estoy hecho.' },
    { id: 'modelo', palabra: 'Gen 3', titulo: 'Te lo presento', texto: 'Optimus es un robot de uso general: la misma máquina para doblar ropa, mover cajas o trabajar en una fábrica. Esta es su tercera generación. Tesla aún no publica su ficha oficial, así que las cifras son las anunciadas o reportadas.',
      datos: [['1,73 m', 'de alto, como una persona'], ['57 kg', 'de peso previsto'], ['22', 'movimientos en cada mano']] },
    { id: 'pecho', palabra: 'Pecho', titulo: 'La batería va en el pecho', texto: 'Es lo que más pesa, así que va en el centro. Si colgara de la espalda, el robot tendría que inclinarse todo el rato para no caerse.',
      datos: [['2,3 kWh', 'en la generación anterior; para la 3 se estima algo parecido'], ['72 celdas', 'en este modelo, en seis módulos']],
      marcas: [['modulo_12', 'Celdas'], ['placa_fria', 'Placa que las enfría'], ['control_bateria', 'Control de carga']] },
    { id: 'pelvis', palabra: 'Pelvis', titulo: 'Todo se apoya en la pelvis', texto: 'El torso descansa encima y las piernas cuelgan debajo. La cintura gira sobre un anillo de rodillos, y cada cadera lleva un motor para cada dirección en la que se mueve.',
      datos: [['3 motores', 'por cadera: adelante, al lado y giro']],
      marcas: [['motor_cintura', 'Motor de la cintura'], ['motor_cadera_L', 'Adelante y atrás'], ['motor_giro_L', 'Giro de la pierna']] },
    { id: 'pierna', palabra: 'Pierna', titulo: 'Sus músculos son tornillos', texto: 'Dentro de cada cilindro, un motor hace girar un tornillo entre rodillos. El giro se convierte en empuje y la rodilla se estira. Mira cómo entra y sale el vástago cuando se agacha.',
      datos: [['28 motores', 'en el cuerpo, sin contar las manos: 14 giran y 14 empujan']],
      marcas: [['husillo_muslo_R', 'Empuja la rodilla'], ['husillo_fuera_R', 'Mueve el tobillo'], ['motor_rodilla_R', 'Eje de la rodilla']] },
    { id: 'pie', palabra: 'Pie', titulo: 'El pie avisa antes de la caída', texto: 'Debajo de la planta hay sensores que miden cuánto peso cae en cada esquina. Si se carga hacia un lado, el tobillo corrige. La punta se dobla para empujar el paso.',
      datos: [['4 sensores', 'por pie en este modelo']],
      marcas: [['sensores_L', 'Sensor de peso'], ['tobillo_L', 'Tobillo de dos ejes'], ['punta_L', 'Punta flexible']] },
    { id: 'brazo', palabra: 'Brazo', titulo: 'Un motor por cada eje', texto: 'El hombro encadena tres motores y el codo suma otro. Por separado, cada uno solo gira. Juntos llevan la mano hasta la mesa, el estante o la mano de alguien.',
      datos: [['3 + 1', 'motores en el hombro y el codo']],
      marcas: [['motor_abrir_L', 'Separa el brazo'], ['motor_codo_L', 'Codo'], ['musculos_L', 'Motores de la mano']] },
    { id: 'mano', palabra: 'Mano', titulo: 'Los dedos se mueven con cables', texto: 'Los motores no caben en la mano. Van en el antebrazo y tiran de unos tendones de acero, como los tuyos. Por eso los dedos pueden ser finos y aun así apretar.',
      datos: [['22 movimientos', 'por mano, según lo publicado de la tercera generación'], ['25 motores', 'por antebrazo, según los mismos reportes']],
      marcas: [['tendones_L', 'Tendones'], ['indice_2_L', 'Yema con tacto']] },
    { id: 'cabeza', palabra: 'Cabeza', titulo: 'Ve con cámaras, sin láser', texto: 'Las imágenes entran a una computadora que decide dónde pisar y qué agarrar. Es la misma idea que Tesla usa en sus carros.',
      datos: [['8 cámaras', 'según recopilaciones públicas; aquí se ven las seis de la cabeza']],
      marcas: [['camaras', 'Cámaras'], ['computadora', 'Computadora'], ['disipador', 'Saca el calor']] },
    { id: 'piel', palabra: 'Piel', titulo: 'La carcasa cuida al robot y a ti', texto: 'Los paneles tapan los motores, protegen los cables y evitan que te pilles un dedo. También cambian cómo lo miras: hace un momento era una máquina abierta.',
      datos: [['1,73 m', 'de alto y 57 kg de peso previsto']] },
    { id: 'calle', palabra: 'Corre', titulo: 'Corre por la Séptima Avenida', texto: 'Sale de la sala, camina unos pasos y se suelta. En cada zancada hay un instante en que ningún pie toca el suelo. Tu navegador calcula sus 49 juntas en cada cuadro, y los edificios tienen su forma y su altura reales.' },
    { id: 'hace', palabra: 'Hace', titulo: 'Mira lo que sabe hacer', texto: '' },
    { id: 'habla', palabra: 'Habla', titulo: 'Habla con él', texto: '' },
    { id: 'taller', palabra: 'Tuyo', titulo: 'Ahora es tuyo', texto: 'Arrastra para girarlo. Toca cualquier pieza para saber qué es.' },
  ],
  ui: { saltar: 'Saltar al contenido', sonidoSi: 'Activar sonido', sonidoNo: 'Silenciar', reproducir: 'Reproducir solo', pausar: 'Pausar', otroIdioma: 'English', empezar: 'Empezar con sonido', empezarMudo: 'o baja en silencio', autor: 'Una página de', cargando: 'Trayendo las piezas', partes: 'Partes del robot', separar: 'Separar las piezas', cerrar: 'Cerrar las manos', piel: 'Carcasa', ayuda: 'Elige una pieza', sin3d: 'Tu navegador no pudo abrir el 3D. Puedes leer la historia completa aquí abajo.', mano: 'Cierra la mano', quitar: 'Soltar la pieza',
    color: 'Color', otroColor: 'Otro color', acabado: 'Acabado', brillo: 'Brillante', mate: 'Mate', metal: 'Metálico', visor: 'Luz del visor', haz: 'Pídele algo', calle: 'Times Square', estudio: 'Estudio', cerrarPanel: 'Cerrar los colores',
    escribe: 'Escríbele algo', enviar: 'Enviar', microfono: 'Hablar por el micrófono', oyendo: 'Te escucho', guardadas: 'Ahora contesta con frases guardadas.', conGrok: 'Conectado a Grok, la IA de xAI.', conectar: 'Conectar Grok', clave: 'Tu clave de xAI', claveNota: 'Se usa solo en esta pestaña y viaja directo a xAI. Al cerrarla se borra.', guardar: 'Conectar', pensando: 'Pensando', falla: 'Grok no respondió. Te contesto con lo que tengo guardado.', claveMala: 'xAI no aceptó esa clave. Revísala en console.x.ai.', velocidad: 'km/h', pasos: 'pasos por minuto' },
  linea: [['2021', 'Tesla lo anuncia. En el escenario baila una persona disfrazada.'], ['2022', 'El primer prototipo camina despacio y saluda.'], ['2023', 'La Gen 2 adelgaza, baila y cocina un huevo.'], ['2025', 'Corre, baila y practica kung fu en video.'], ['2026', 'Tesla prepara la Gen 3 y aplaza su presentación.']],
  hazanas: [{ id: 'correr', nombre: 'Correr', texto: 'Tesla mostró a Optimus corriendo en su laboratorio en diciembre de 2025.' }, { id: 'bailar', nombre: 'Bailar', texto: 'En mayo de 2025 bailó en video. Mantener el equilibrio así es más difícil que caminar.' }, { id: 'kungfu', nombre: 'Kung fu', texto: 'En octubre de 2025 practicó con una persona. Musk aseguró que lo movía la IA y no un operador.' }, { id: 'cargar', nombre: 'Cargar cajas', texto: 'Dobla las rodillas, baja con la espalda firme y abraza la caja. Es el trabajo para el que nació.' }, { id: 'saludar', nombre: 'Saludar', texto: 'Ya lo ha hecho ante el público. En 2024, en parte, con personas guiándolo a distancia.' }],
  colores: [['Blanco perla', '#ffffff'], ['Negro', '#15171a'], ['Rojo', '#b3121d'], ['Azul', '#173f9e'], ['Plata', '#9aa3a9'], ['Amarillo taxi', '#f2a900'], ['Verde', '#1d5a42'], ['Cobre', '#b8693a'], ['Rosa', '#e88fa6']],
  luces: [['Blanca', '#fff7eb'], ['Azul', '#3d8bff'], ['Roja', '#ff2a1a'], ['Verde', '#3dff8b']],
  charla: {
    saludo: '¡Hola! Soy Optimus. Qué bueno verte por aquí. Pregúntame algo, o pídeme que baile.', ideas: ['¿Quién eres?', 'Baila', '¿Cuánto cuestas?', 'Ponte rojo', '¿Eres peligroso?', 'Corre'],
    respuestas: { hola: '¡Hola! Soy Optimus. Qué bueno verte por aquí. Pregúntame algo, o pídeme que baile.', quien: 'Soy Optimus, el robot humanoide de Tesla. Bueno, una versión en tres dimensiones hecha por Pablo Sánchez. Tengo 153 piezas, y ya las viste todas.', hacer: 'Camino, corro, bailo, levanto cajas y cuido plantas. La idea es que haga lo aburrido, lo pesado y lo peligroso, para que no lo hagas tú.', bateria: 'Llevo la batería en el pecho. La generación anterior guardaba 2,3 kilovatios hora. La cifra de la mía todavía no es oficial.', manos: 'Mis dedos se mueven con cables, como tus tendones. Se habla de 22 movimientos por mano. Suficiente para sostener un huevo sin romperlo.', precio: 'Todavía no tengo precio oficial. Elon Musk ha hablado de entre 20.000 y 30.000 dólares, cuando me fabriquen por millones.', seguro: 'Me hicieron para trabajar cerca de la gente. Por eso llevo carcasa, sensores en los pies y una fuerza limitada. Aun así, nadie debería fiarse a ciegas de una máquina.', historia: 'Elon Musk me presentó en agosto de 2021. Ese día, en el escenario, bailó una persona disfrazada de robot. Yo llegué un año después.', donde: 'Estamos en Times Square, sobre la Séptima Avenida. Los edificios tienen su forma y su altura reales. Las pantallas las alquilé yo.', chiste: '¿Qué le dijo un robot a otro en Nueva York? Aquí nadie me mira raro.', accion: 'Claro. Mira esto.', nose: 'Eso no me lo enseñaron todavía. Conecta a Grok y podré contestarte cualquier cosa.' },
  },
  nombres: {
    bastidor: 'Bastidor del torso', bandeja: 'Bandeja de la batería', modulo: 'Módulo de 12 celdas', placa: 'Placa fría de la batería', control: 'Control de carga', cables: 'Cables de potencia', barra: 'Barra de los hombros', motor_cintura: 'Motor de la cintura', rodamiento: 'Anillo de rodillos', pelvis: 'Pelvis', motor_cadera_lado: 'Motor de cadera, al lado', motor_cadera: 'Motor de cadera, adelante', motor_giro: 'Motor de giro de la pierna', horquilla: 'Horquilla de la cadera', femur: 'Fémur', motor_rodilla: 'Eje de la rodilla', husillo: 'Actuador de husillo', vastago: 'Vástago del actuador', tibia: 'Tibia', soporte: 'Soporte de la pantorrilla', tobillo: 'Tobillo de dos ejes', base: 'Base del pie', sensores: 'Sensores de peso', suela: 'Suela', punta: 'Punta del pie', motor_hombro: 'Motor del hombro', hombro: 'Soporte del hombro', motor_abrir: 'Motor que separa el brazo', motor_girar: 'Motor que gira el brazo', humero: 'Húmero', motor_codo: 'Motor del codo', antebrazo_: 'Carcasa del antebrazo', antebrazo: 'Antebrazo', musculos: '25 motores de la mano', muneca: 'Muñeca', palma: 'Palma', tendones: 'Tendones', dorso: 'Dorso de la mano', indice: 'Dedo índice', medio: 'Dedo medio', anular: 'Dedo anular', menique: 'Meñique', pulgar: 'Pulgar', motor_cuello: 'Motor del cuello', cuello_ropa: 'Cubierta del cuello', cuello: 'Cuello', craneo: 'Estructura de la cabeza', computadora: 'Computadora', disipador: 'Disipador de calor', camaras: 'Cámaras', visor: 'Visor', luz: 'Luz del visor', casco: 'Casco', pecho: 'Panel del pecho', espalda: 'Panel de la espalda', columna: 'Cubierta de la columna', costado: 'Panel del costado', abdomen: 'Abdomen flexible', deltoides: 'Carcasa del hombro', brazo: 'Carcasa del brazo', codera: 'Codera flexible', cadera: 'Tapa de la cadera', muslo: 'Carcasa del muslo', rodillera: 'Rodillera', espinilla: 'Espinillera', gemelo: 'Cubierta de la pantorrilla', zapato: 'Cubierta del pie', maceta: 'Una planta recién nacida',
  },
  fuentes: {
    titulo: 'Qué se sabe y qué no',
    intro: 'Tesla no ha publicado una ficha técnica oficial del Gen 3. Estos son los datos que usamos y de dónde salen.',
    filas: [['1,73 m y 57 kg', 'Objetivo que Tesla anunció en 2021', V, 'The Verge'], ['Generaciones y fechas', 'La Gen 3 no tenía presentación oficial al publicar esta página', W, 'Wikipedia'], ['Carrera', 'Video de Tesla de diciembre de 2025', R, 'eWeek'], ['8 km/h', 'Velocidad máxima que Tesla puso como meta en 2021', K, 'InsideEVs'], ['28 motores en el cuerpo', 'Reportado a partir de AI Day', H, 'optimusk.blog'], ['22 movimientos por mano y 25 motores por antebrazo', 'Reportado, sin confirmar por Tesla', B, 'Basenor'], ['2,3 kWh', 'Generación 2; la del Gen 3 es una estimación', H, 'optimusk.blog'], ['8 cámaras', 'Recopilado de fichas públicas', H, 'optimusk.blog'], ['Dedos movidos con cables y dónde va cada actuador', 'Patentes de Tesla de 2024', E, 'Electrek'], ['Taxi', 'Modelo CC BY 4.0, adaptado en Blender', `${S}2429a825ff1646568e8e6e1453f9c501`, '8sianDude'], ['Patrulla', 'Modelo CC BY 4.0, adaptado en Blender', `${S}3163530e1c434fbeb23ad58db4cab882`, 'alban'], ['Sedán', 'Modelo CC BY 4.0, adaptado en Blender', `${S}7fd6e15785fa4aa9bfd6e31eb7c97ba6`, 'Daniel Zhabotinsky'], ['Camioneta', 'Modelo CC BY 4.0, adaptado en Blender', `${S}2866efdfa943484391ef8313768e074d`, 'Daniel Zhabotinsky'], ['Camión de reparto', 'Modelo CC BY 4.0, adaptado en Blender', `${S}cbc508a5ad424d79b2f2c8a3de7e1cd3`, 'Daniel Zhabotinsky'], ['Ambulancia', 'Modelo CC BY 4.0, adaptado en Blender', `${S}shvan-92-ambulance-low-poly-model-2856dd3c61f940909dced9a5c0379484`, 'Daniel Zhabotinsky'], ['Autobús', 'Modelo CC BY 4.0, adaptado en Blender', `${S}generic-town-bus-14fe03d792914d51b6c6250b393c44fd`, 'own.guest'], ['Furgón', 'Modelo CC BY 4.0, adaptado en Blender', `${S}f69de1315bb049c8946d57f6006acd73`, 'Max'], ['Personas de la sala y de la calle', 'Microsoft Rocketbox, licencia MIT', G, 'Microsoft'], ['Fachadas', 'Modeladas en Blender con materiales de dominio público (CC0)', A, 'Poly Haven'], ['Interior de las tiendas', 'Panorámicas de dominio público (CC0)', P, 'Poly Haven'], ['Edificios y calles de Times Square', '© colaboradores de OpenStreetMap, licencia ODbL', O, 'OpenStreetMap'], ['Altura de los edificios', 'Datos abiertos de la ciudad', N, 'NYC Open Data'], ['Conversación', 'Grok, de xAI, cuando hay una clave conectada', X, 'xAI']],
    cierre: 'El interior es una interpretación: está modelado a mano en Blender con referencias públicas y no reproduce planos de Tesla. En la calle, la forma y la altura de los edificios son reales. La sala de exhibición, las fachadas, las pantallas y los nombres de las tiendas son inventados.',
    repo: 'Ver el código en GitHub',
    aviso: 'Proyecto personal de Pablo Sánchez, sin relación con Tesla, Inc. ni con xAI. Tesla, Optimus y Grok son marcas de sus dueños. Voces y música generadas con Artlist.',
  },
};

const en: Textos = {
  titulo: 'Optimus Gen 3 | Tesla',
  descripcion: 'Meet Tesla’s humanoid robot in 3D: watch it run through Times Square, open it piece by piece, paint it and talk to it.',
  capitulos: [
    { id: 'inicio', palabra: 'Optimus', titulo: 'Optimus Gen 3', texto: 'Hi! I’m Tesla’s humanoid robot. Pablo Sánchez brought me to this showroom in Times Square, and it looks like everyone wants a photo. Scroll down with me and I’ll show you how I’m made.' },
    { id: 'modelo', palabra: 'Gen 3', titulo: 'Meet the robot', texto: 'Optimus is a general-purpose robot: one machine to fold laundry, move boxes or work in a factory. This is its third generation. Tesla hasn’t published an official spec sheet, so these are announced or reported numbers.',
      datos: [['5 ft 8 in', 'tall, the size of a person'], ['125 lb', 'of planned weight'], ['22', 'movements in each hand']] },
    { id: 'pecho', palabra: 'Chest', titulo: 'The battery sits in the chest', texto: 'It’s the heaviest part, so it goes in the middle. If it hung off the back, the robot would have to lean forward all day to stay up.',
      datos: [['2.3 kWh', 'in the previous generation; Gen 3 is estimated to be close'], ['72 cells', 'in this model, in six modules']],
      marcas: [['modulo_12', 'Cells'], ['placa_fria', 'Cooling plate'], ['control_bateria', 'Charge control']] },
    { id: 'pelvis', palabra: 'Pelvis', titulo: 'Everything rests on the pelvis', texto: 'The torso sits on top and the legs hang below. The waist turns on a ring of rollers, and each hip has one motor for every direction it moves.',
      datos: [['3 motors', 'per hip: forward, sideways and twist']],
      marcas: [['motor_cintura', 'Waist motor'], ['motor_cadera_L', 'Forward and back'], ['motor_giro_L', 'Leg twist']] },
    { id: 'pierna', palabra: 'Leg', titulo: 'Its muscles are screws', texto: 'Inside each cylinder, a motor spins a screw between rollers. The spin becomes a push and the knee straightens. Watch the rod slide in and out as it crouches.',
      datos: [['28 motors', 'in the body, not counting the hands: 14 turn and 14 push']],
      marcas: [['husillo_muslo_R', 'Pushes the knee'], ['husillo_fuera_R', 'Moves the ankle'], ['motor_rodilla_R', 'Knee joint']] },
    { id: 'pie', palabra: 'Foot', titulo: 'The foot warns before a fall', texto: 'Sensors under the sole measure how much weight lands on each corner. If it leans to one side, the ankle corrects. The toes bend to push off.',
      datos: [['4 sensors', 'per foot in this model']],
      marcas: [['sensores_L', 'Weight sensor'], ['tobillo_L', 'Two-axis ankle'], ['punta_L', 'Bending toes']] },
    { id: 'brazo', palabra: 'Arm', titulo: 'One motor for every axis', texto: 'The shoulder chains three motors and the elbow adds one more. On its own, each can only turn. Together they bring the hand to the table, the shelf, or someone else’s hand.',
      datos: [['3 + 1', 'motors in the shoulder and elbow']],
      marcas: [['motor_abrir_L', 'Lifts the arm sideways'], ['motor_codo_L', 'Elbow'], ['musculos_L', 'Hand motors']] },
    { id: 'mano', palabra: 'Hand', titulo: 'Cables move the fingers', texto: 'The motors don’t fit in the hand. They live in the forearm and pull steel tendons, like yours do. That’s how the fingers stay slim and still grip hard.',
      datos: [['22 movements', 'per hand, according to what’s been published about Gen 3'], ['25 motors', 'per forearm, from the same reports']],
      marcas: [['tendones_L', 'Tendons'], ['indice_2_L', 'Fingertip that feels']] },
    { id: 'cabeza', palabra: 'Head', titulo: 'It sees with cameras, no laser', texto: 'The images go into a computer that decides where to step and what to pick up. It’s the same idea Tesla uses in its cars.',
      datos: [['8 cameras', 'according to public spec trackers; here you see the six in the head']],
      marcas: [['camaras', 'Cameras'], ['computadora', 'Computer'], ['disipador', 'Pulls heat away']] },
    { id: 'piel', palabra: 'Skin', titulo: 'The shell protects it, and you', texto: 'The panels cover the motors, shield the wiring and keep your fingers out of the joints. They also change how you see it: a moment ago it was an open machine.',
      datos: [['5 ft 8 in', 'tall, with a planned weight of 125 lb']] },
    { id: 'calle', palabra: 'Runs', titulo: 'It runs down Seventh Avenue', texto: 'It leaves the showroom, walks a few steps, then lets go. In every stride there’s an instant when neither foot touches the ground. Your browser solves its 49 joints on every frame, and the buildings have their real shape and height.' },
    { id: 'hace', palabra: 'Does', titulo: 'See what it can do', texto: '' },
    { id: 'habla', palabra: 'Talks', titulo: 'Talk to it', texto: '' },
    { id: 'taller', palabra: 'Yours', titulo: 'Now it’s yours', texto: 'Drag to turn it. Tap any part to find out what it is.' },
  ],
  ui: { saltar: 'Skip to content', sonidoSi: 'Turn sound on', sonidoNo: 'Mute', reproducir: 'Play by itself', pausar: 'Pause', otroIdioma: 'Español', empezar: 'Start with sound', empezarMudo: 'or scroll in silence', autor: 'A page by', cargando: 'Bringing in the parts', partes: 'Robot parts', separar: 'Pull the parts apart', cerrar: 'Close the hands', piel: 'Shell', ayuda: 'Pick a part', sin3d: 'Your browser couldn’t open the 3D. You can read the whole story below.', mano: 'Close the hand', quitar: 'Put the part back',
    color: 'Color', otroColor: 'Another color', acabado: 'Finish', brillo: 'Glossy', mate: 'Matte', metal: 'Metallic', visor: 'Visor light', haz: 'Ask it for something', calle: 'Times Square', estudio: 'Studio', cerrarPanel: 'Close colors',
    escribe: 'Write to it', enviar: 'Send', microfono: 'Talk with the microphone', oyendo: 'Listening', guardadas: 'It’s answering with saved lines for now.', conGrok: 'Connected to Grok, xAI’s AI.', conectar: 'Connect Grok', clave: 'Your xAI key', claveNota: 'It’s only used in this tab and goes straight to xAI. Closing the tab erases it.', guardar: 'Connect', pensando: 'Thinking', falla: 'Grok didn’t answer. Here’s what I have saved.', claveMala: 'xAI didn’t accept that key. Check it at console.x.ai.', velocidad: 'mph', pasos: 'steps per minute' },
  linea: [['2021', 'Tesla announces it. A person in a suit dances on stage.'], ['2022', 'The first prototype walks slowly and waves.'], ['2023', 'Gen 2 slims down, dances and cooks an egg.'], ['2025', 'It runs, dances and practices kung fu on video.'], ['2026', 'Tesla prepares Gen 3 and postpones its debut.']],
  hazanas: [{ id: 'correr', nombre: 'Run', texto: 'Tesla showed Optimus running in its lab in December 2025.' }, { id: 'bailar', nombre: 'Dance', texto: 'It danced on video in May 2025. Keeping balance like this is harder than walking.' }, { id: 'kungfu', nombre: 'Kung fu', texto: 'In October 2025 it sparred with a person. Musk said AI was moving it, not an operator.' }, { id: 'cargar', nombre: 'Lift boxes', texto: 'It bends its knees, keeps its back firm and hugs the box. This is the job it was born for.' }, { id: 'saludar', nombre: 'Wave', texto: 'It has done this in front of crowds. In 2024, partly with people guiding it remotely.' }],
  colores: [['Pearl white', '#ffffff'], ['Black', '#15171a'], ['Red', '#b3121d'], ['Blue', '#173f9e'], ['Silver', '#9aa3a9'], ['Taxi yellow', '#f2a900'], ['Green', '#1d5a42'], ['Copper', '#b8693a'], ['Pink', '#e88fa6']],
  luces: [['White', '#fff7eb'], ['Blue', '#3d8bff'], ['Red', '#ff2a1a'], ['Green', '#3dff8b']],
  charla: {
    saludo: 'Hi! I’m Optimus. Good to see you here. Ask me something, or ask me to dance.', ideas: ['Who are you?', 'Dance', 'How much do you cost?', 'Turn red', 'Are you dangerous?', 'Run'],
    respuestas: { hola: 'Hi! I’m Optimus. Good to see you here. Ask me something, or ask me to dance.', quien: 'I’m Optimus, Tesla’s humanoid robot. Well, a 3D version made by Pablo Sánchez. I have 153 parts, and you’ve already seen them all.', hacer: 'I walk, run, dance, lift boxes and look after plants. The idea is that I do the boring, heavy and dangerous work, so you don’t have to.', bateria: 'My battery is in my chest. The previous generation stored 2.3 kilowatt hours. The number for mine isn’t official yet.', manos: 'Cables move my fingers, like your tendons. People talk about 22 movements per hand. Enough to hold an egg without breaking it.', precio: 'I don’t have an official price yet. Elon Musk has talked about $20,000 to $30,000, once they build me by the million.', seguro: 'I was made to work near people. That’s why I have a shell, sensors in my feet and limited strength. Still, nobody should trust a machine blindly.', historia: 'Elon Musk introduced me in August 2021. That day, the one dancing on stage was a person in a robot suit. I showed up a year later.', donde: 'We’re in Times Square, on Seventh Avenue. The buildings have their real shape and height. The screens, I rented myself.', chiste: 'What did one robot say to the other in New York? Finally, a place where nobody stares.', accion: 'Sure. Watch this.', nose: 'Nobody has taught me that yet. Connect Grok, and I’ll be able to answer anything.' },
  },
  nombres: {
    bastidor: 'Torso frame', bandeja: 'Battery tray', modulo: '12-cell module', placa: 'Battery cold plate', control: 'Charge control', cables: 'Power cables', barra: 'Shoulder bar', motor_cintura: 'Waist motor', rodamiento: 'Roller ring', pelvis: 'Pelvis', motor_cadera_lado: 'Hip motor, sideways', motor_cadera: 'Hip motor, forward', motor_giro: 'Leg twist motor', horquilla: 'Hip fork', femur: 'Femur', motor_rodilla: 'Knee joint', husillo: 'Screw actuator', vastago: 'Actuator rod', tibia: 'Tibia', soporte: 'Calf bracket', tobillo: 'Two-axis ankle', base: 'Foot base', sensores: 'Weight sensors', suela: 'Sole', punta: 'Toes', motor_hombro: 'Shoulder motor', hombro: 'Shoulder bracket', motor_abrir: 'Arm lift motor', motor_girar: 'Arm twist motor', humero: 'Humerus', motor_codo: 'Elbow motor', antebrazo_: 'Forearm shell', antebrazo: 'Forearm', musculos: '25 hand motors', muneca: 'Wrist', palma: 'Palm', tendones: 'Tendons', dorso: 'Back of the hand', indice: 'Index finger', medio: 'Middle finger', anular: 'Ring finger', menique: 'Little finger', pulgar: 'Thumb', motor_cuello: 'Neck motor', cuello_ropa: 'Neck cover', cuello: 'Neck', craneo: 'Head frame', computadora: 'Computer', disipador: 'Heat sink', camaras: 'Cameras', visor: 'Visor', luz: 'Visor light', casco: 'Helmet', pecho: 'Chest panel', espalda: 'Back panel', columna: 'Spine cover', costado: 'Side panel', abdomen: 'Flexible abdomen', deltoides: 'Shoulder shell', brazo: 'Arm shell', codera: 'Elbow sleeve', cadera: 'Hip cap', muslo: 'Thigh shell', rodillera: 'Knee cap', espinilla: 'Shin shell', gemelo: 'Calf cover', zapato: 'Foot cover', maceta: 'A newborn plant',
  },
  fuentes: {
    titulo: 'What’s known and what isn’t',
    intro: 'Tesla hasn’t published an official Gen 3 spec sheet. These are the numbers we used and where they come from.',
    filas: [['5 ft 8 in and 125 lb', 'Target Tesla announced in 2021', V, 'The Verge'], ['Generations and dates', 'Gen 3 had no official debut when this page was published', W, 'Wikipedia'], ['Running', 'Tesla video from December 2025', R, 'eWeek'], ['5 mph', 'Top speed Tesla set as a target in 2021', K, 'InsideEVs'], ['28 motors in the body', 'Reported from AI Day', H, 'optimusk.blog'], ['22 movements per hand and 25 motors per forearm', 'Reported, not confirmed by Tesla', B, 'Basenor'], ['2.3 kWh', 'Generation 2; the Gen 3 figure is an estimate', H, 'optimusk.blog'], ['8 cameras', 'Compiled from public spec trackers', H, 'optimusk.blog'], ['Cable-driven fingers and actuator placement', 'Tesla patents from 2024', E, 'Electrek'], ['Taxi', 'CC BY 4.0 model, adapted in Blender', `${S}2429a825ff1646568e8e6e1453f9c501`, '8sianDude'], ['Police car', 'CC BY 4.0 model, adapted in Blender', `${S}3163530e1c434fbeb23ad58db4cab882`, 'alban'], ['Sedan', 'CC BY 4.0 model, adapted in Blender', `${S}7fd6e15785fa4aa9bfd6e31eb7c97ba6`, 'Daniel Zhabotinsky'], ['SUV', 'CC BY 4.0 model, adapted in Blender', `${S}2866efdfa943484391ef8313768e074d`, 'Daniel Zhabotinsky'], ['Box truck', 'CC BY 4.0 model, adapted in Blender', `${S}cbc508a5ad424d79b2f2c8a3de7e1cd3`, 'Daniel Zhabotinsky'], ['Ambulance', 'CC BY 4.0 model, adapted in Blender', `${S}shvan-92-ambulance-low-poly-model-2856dd3c61f940909dced9a5c0379484`, 'Daniel Zhabotinsky'], ['Bus', 'CC BY 4.0 model, adapted in Blender', `${S}generic-town-bus-14fe03d792914d51b6c6250b393c44fd`, 'own.guest'], ['Van', 'CC BY 4.0 model, adapted in Blender', `${S}f69de1315bb049c8946d57f6006acd73`, 'Max'], ['People in the showroom and on the street', 'Microsoft Rocketbox, MIT license', G, 'Microsoft'], ['Facades', 'Modeled in Blender with public-domain materials (CC0)', A, 'Poly Haven'], ['Shop interiors', 'Public-domain panoramas (CC0)', P, 'Poly Haven'], ['Times Square buildings and streets', '© OpenStreetMap contributors, ODbL license', O, 'OpenStreetMap'], ['Building heights', 'City open data', N, 'NYC Open Data'], ['Conversation', 'Grok, by xAI, when a key is connected', X, 'xAI']],
    cierre: 'The inside is an interpretation: it was modeled by hand in Blender from public references and doesn’t reproduce Tesla’s drawings. On the street, the shape and height of the buildings are real. The showroom, the facades, the screens and the shop names are invented.',
    repo: 'See the code on GitHub',
    aviso: 'A personal project by Pablo Sánchez, not affiliated with Tesla, Inc. or xAI. Tesla, Optimus and Grok belong to their owners. Voices and music generated with Artlist.',
  },
};

export const TEXTOS: Record<Idioma, Textos> = { es, en };

/** Busca el nombre más específico: «motor_cadera_lado_L» gana a «motor_cadera» y a «cadera». */
export function nombrePieza(id: string, t: Textos): string {
  const n = Object.keys(t.nombres).filter((k) => id.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return n ? t.nombres[n]! : id;
}
