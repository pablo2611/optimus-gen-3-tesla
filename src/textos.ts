export type Idioma = 'es' | 'en';
type Dato = [valor: string, nota: string];
export interface Capitulo {
  id: string; palabra: string; titulo: string; texto: string; datos?: Dato[];
  /** pieza del modelo → etiqueta */
  marcas?: [pieza: string, texto: string][];
}
export interface Textos {
  titulo: string; descripcion: string; capitulos: Capitulo[];
  ui: Record<'saltar' | 'sonidoSi' | 'sonidoNo' | 'reproducir' | 'pausar' | 'otroIdioma' | 'empezar' | 'empezarMudo' | 'cargando' | 'partes' | 'separar' | 'cerrar' | 'piel' | 'caminar' | 'agachar' | 'ayuda' | 'sin3d' | 'mano' | 'quitar', string>;
  nombres: Record<string, string>;
  fuentes: { titulo: string; intro: string; filas: [dato: string, estado: string, url: string, sitio: string][]; cierre: string; repo: string; aviso: string };
}

const W = 'https://en.wikipedia.org/wiki/Optimus_(robot)';
const H = 'https://optimusk.blog/blog/tesla-optimus-hardware-specs/';
const B = 'https://www.basenor.com/blogs/news/tesla-optimus-gen-3-hands-22-dof-50-actuators-explained';
const E = 'https://electrek.co/2024/04/10/tesla-reveals-humanoid-robot-technology-new-patents/';

export const IDS = ['inicio', 'pecho', 'pelvis', 'pierna', 'pie', 'brazo', 'mano', 'cabeza', 'piel', 'marcha', 'taller'] as const;

const es: Textos = {
  titulo: 'Optimus Gen 3 | Tesla, pieza por pieza',
  descripcion: 'Un robot humanoide modelado en Blender que se arma mientras bajas. Batería, motores, manos y cámaras, explicados con palabras normales.',
  capitulos: [
    { id: 'inicio', palabra: 'Optimus', titulo: 'Optimus Gen 3, pieza por pieza', texto: 'Son 153 piezas en el aire. Baja y las vamos encajando, desde la batería hasta que camina.' },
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
    { id: 'marcha', palabra: 'Camina', titulo: 'El primer paso', texto: 'El peso pasa a una pierna y la otra se suelta. El talón sube, el brazo contrario acompaña y la cadera compensa. Tu navegador está calculando cada ángulo en este momento.',
      datos: [['49 juntas', 'se calculan en cada cuadro con un motor escrito en Rust']] },
    { id: 'taller', palabra: 'Tuyo', titulo: 'Ahora te toca a ti', texto: 'Arrastra para girarlo y toca cualquier pieza para saber qué es.' },
  ],
  ui: { saltar: 'Saltar al contenido', sonidoSi: 'Activar sonido', sonidoNo: 'Silenciar', reproducir: 'Reproducir solo', pausar: 'Pausar', otroIdioma: 'English', empezar: 'Empezar con sonido', empezarMudo: 'o baja en silencio', cargando: 'Trayendo las piezas', partes: 'Partes del robot', separar: 'Separar las piezas', cerrar: 'Cerrar las manos', piel: 'Carcasa', caminar: 'Caminar', agachar: 'Agacharse', ayuda: 'Elige una pieza', sin3d: 'Tu navegador no pudo abrir el 3D. Puedes leer la historia completa aquí abajo.', mano: 'Cierra la mano', quitar: 'Soltar la pieza' },
  nombres: {
    bastidor: 'Bastidor del torso', bandeja: 'Bandeja de la batería', modulo: 'Módulo de 12 celdas', placa: 'Placa fría de la batería', control: 'Control de carga', cables: 'Cables de potencia', barra: 'Barra de los hombros', motor_cintura: 'Motor de la cintura', rodamiento: 'Anillo de rodillos', pelvis: 'Pelvis', motor_cadera_lado: 'Motor de cadera, al lado', motor_cadera: 'Motor de cadera, adelante', motor_giro: 'Motor de giro de la pierna', horquilla: 'Horquilla de la cadera', femur: 'Fémur', motor_rodilla: 'Eje de la rodilla', husillo: 'Actuador de husillo', vastago: 'Vástago del actuador', tibia: 'Tibia', soporte: 'Soporte de la pantorrilla', tobillo: 'Tobillo de dos ejes', base: 'Base del pie', sensores: 'Sensores de peso', suela: 'Suela', punta: 'Punta del pie', motor_hombro: 'Motor del hombro', hombro: 'Soporte del hombro', motor_abrir: 'Motor que separa el brazo', motor_girar: 'Motor que gira el brazo', humero: 'Húmero', motor_codo: 'Motor del codo', antebrazo_: 'Carcasa del antebrazo', antebrazo: 'Antebrazo', musculos: '25 motores de la mano', muneca: 'Muñeca', palma: 'Palma', tendones: 'Tendones', dorso: 'Dorso de la mano', indice: 'Dedo índice', medio: 'Dedo medio', anular: 'Dedo anular', menique: 'Meñique', pulgar: 'Pulgar', motor_cuello: 'Motor del cuello', cuello_ropa: 'Cubierta del cuello', cuello: 'Cuello', craneo: 'Estructura de la cabeza', computadora: 'Computadora', disipador: 'Disipador de calor', camaras: 'Cámaras', visor: 'Visor', luz: 'Luz del visor', casco: 'Casco', pecho: 'Panel del pecho', espalda: 'Panel de la espalda', columna: 'Cubierta de la columna', costado: 'Panel del costado', abdomen: 'Abdomen flexible', deltoides: 'Carcasa del hombro', brazo: 'Carcasa del brazo', codera: 'Codera flexible', cadera: 'Tapa de la cadera', muslo: 'Carcasa del muslo', rodillera: 'Rodillera', espinilla: 'Espinillera', gemelo: 'Cubierta de la pantorrilla', zapato: 'Cubierta del pie', maceta: 'Una planta recién nacida',
  },
  fuentes: {
    titulo: 'Qué se sabe y qué no',
    intro: 'Tesla no ha publicado una ficha técnica oficial del Gen 3. Estos son los datos que usamos y de dónde salen.',
    filas: [['1,73 m y 57 kg', 'Medidas que Tesla anunció como objetivo', W, 'Wikipedia'], ['28 motores en el cuerpo', 'Reportado a partir de AI Day', H, 'optimusk.blog'], ['22 movimientos por mano y 25 motores por antebrazo', 'Reportado, sin confirmar por Tesla', B, 'Basenor'], ['2,3 kWh', 'Generación 2; la del Gen 3 es una estimación', H, 'optimusk.blog'], ['8 cámaras', 'Recopilado de fichas públicas', H, 'optimusk.blog'], ['Dedos movidos con cables y dónde va cada actuador', 'Patentes de Tesla de 2024', E, 'Electrek']],
    cierre: 'El interior es una interpretación: está modelado a mano en Blender con referencias públicas y no reproduce planos de Tesla.',
    repo: 'Ver el código en GitHub',
    aviso: 'Proyecto personal de Pablo Sánchez, sin relación con Tesla, Inc. Tesla y Optimus son marcas de sus dueños. Voces y música generadas con Artlist.',
  },
};

const en: Textos = {
  titulo: 'Optimus Gen 3 | Tesla, piece by piece',
  descripcion: 'A humanoid robot modeled in Blender that assembles itself as you scroll. Battery, motors, hands and cameras, explained in plain words.',
  capitulos: [
    { id: 'inicio', palabra: 'Optimus', titulo: 'Optimus Gen 3, piece by piece', texto: 'There are 153 parts in the air. Scroll down and we’ll fit them together, from the battery to the first step.' },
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
    { id: 'marcha', palabra: 'Walk', titulo: 'The first step', texto: 'Weight moves onto one leg and the other lets go. The heel lifts, the opposite arm follows and the hip balances it out. Your browser is working out every angle right now.',
      datos: [['49 joints', 'solved on every frame by an engine written in Rust']] },
    { id: 'taller', palabra: 'Yours', titulo: 'Now it’s your turn', texto: 'Drag to turn it, and tap any part to find out what it is.' },
  ],
  ui: { saltar: 'Skip to content', sonidoSi: 'Turn sound on', sonidoNo: 'Mute', reproducir: 'Play by itself', pausar: 'Pause', otroIdioma: 'Español', empezar: 'Start with sound', empezarMudo: 'or scroll in silence', cargando: 'Bringing in the parts', partes: 'Robot parts', separar: 'Pull the parts apart', cerrar: 'Close the hands', piel: 'Shell', caminar: 'Walk', agachar: 'Crouch', ayuda: 'Pick a part', sin3d: 'Your browser couldn’t open the 3D. You can read the whole story below.', mano: 'Close the hand', quitar: 'Put the part back' },
  nombres: {
    bastidor: 'Torso frame', bandeja: 'Battery tray', modulo: '12-cell module', placa: 'Battery cold plate', control: 'Charge control', cables: 'Power cables', barra: 'Shoulder bar', motor_cintura: 'Waist motor', rodamiento: 'Roller ring', pelvis: 'Pelvis', motor_cadera_lado: 'Hip motor, sideways', motor_cadera: 'Hip motor, forward', motor_giro: 'Leg twist motor', horquilla: 'Hip fork', femur: 'Femur', motor_rodilla: 'Knee joint', husillo: 'Screw actuator', vastago: 'Actuator rod', tibia: 'Tibia', soporte: 'Calf bracket', tobillo: 'Two-axis ankle', base: 'Foot base', sensores: 'Weight sensors', suela: 'Sole', punta: 'Toes', motor_hombro: 'Shoulder motor', hombro: 'Shoulder bracket', motor_abrir: 'Arm lift motor', motor_girar: 'Arm twist motor', humero: 'Humerus', motor_codo: 'Elbow motor', antebrazo_: 'Forearm shell', antebrazo: 'Forearm', musculos: '25 hand motors', muneca: 'Wrist', palma: 'Palm', tendones: 'Tendons', dorso: 'Back of the hand', indice: 'Index finger', medio: 'Middle finger', anular: 'Ring finger', menique: 'Little finger', pulgar: 'Thumb', motor_cuello: 'Neck motor', cuello_ropa: 'Neck cover', cuello: 'Neck', craneo: 'Head frame', computadora: 'Computer', disipador: 'Heat sink', camaras: 'Cameras', visor: 'Visor', luz: 'Visor light', casco: 'Helmet', pecho: 'Chest panel', espalda: 'Back panel', columna: 'Spine cover', costado: 'Side panel', abdomen: 'Flexible abdomen', deltoides: 'Shoulder shell', brazo: 'Arm shell', codera: 'Elbow sleeve', cadera: 'Hip cap', muslo: 'Thigh shell', rodillera: 'Knee cap', espinilla: 'Shin shell', gemelo: 'Calf cover', zapato: 'Foot cover', maceta: 'A newborn plant',
  },
  fuentes: {
    titulo: 'What’s known and what isn’t',
    intro: 'Tesla hasn’t published an official Gen 3 spec sheet. These are the numbers we used and where they come from.',
    filas: [['5 ft 8 in and 125 lb', 'Target size announced by Tesla', W, 'Wikipedia'], ['28 motors in the body', 'Reported from AI Day', H, 'optimusk.blog'], ['22 movements per hand and 25 motors per forearm', 'Reported, not confirmed by Tesla', B, 'Basenor'], ['2.3 kWh', 'Generation 2; the Gen 3 figure is an estimate', H, 'optimusk.blog'], ['8 cameras', 'Compiled from public spec trackers', H, 'optimusk.blog'], ['Cable-driven fingers and actuator placement', 'Tesla patents from 2024', E, 'Electrek']],
    cierre: 'The inside is an interpretation: it was modeled by hand in Blender from public references and doesn’t reproduce Tesla’s drawings.',
    repo: 'See the code on GitHub',
    aviso: 'A personal project by Pablo Sánchez, not affiliated with Tesla, Inc. Tesla and Optimus belong to their owners. Voices and music generated with Artlist.',
  },
};

export const TEXTOS: Record<Idioma, Textos> = { es, en };

/** Busca el nombre más específico: «motor_cadera_lado_L» gana a «motor_cadera» y a «cadera». */
export function nombrePieza(id: string, t: Textos): string {
  const n = Object.keys(t.nombres).filter((k) => id.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return n ? t.nombres[n]! : id;
}
