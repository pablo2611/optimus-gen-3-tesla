# Arquitectura

## De Blender a la pantalla

1. `blender/base.py` tiene las herramientas de modelado: perfiles de revolución, cajas biseladas, cables y paneles con grosor.
2. `blender/robot.py` construye el robot. Cada pieza declara su junta, el capítulo en que aparece y hacia dónde se separa.
3. `blender/exportar.py` guarda `blender/optimus.blend`, el modelo comprimido `public/modelo/optimus.glb` y el esqueleto `public/modelo/rig.json`.
4. `scripts/blender-mcp.mjs` manda esos tres archivos a Blender por su servidor MCP y espera el resultado.

El color y el acabado van en los vértices. Por eso el modelo no usa texturas y las 154 piezas se dibujan en una sola llamada, más la de sombras.

## Movimiento

`rust/src/lib.rs` se compila a WebAssembly sin dependencias. En cada cuadro calcula:

- el resorte que lleva cada pieza a su sitio;
- la marcha y la carrera: pelvis, caderas, rodillas y tobillos por cinemática inversa de dos huesos;
- el apoyo de cada pie en las acciones;
- el cierre de los dedos a partir de un solo tendón.

`src/esqueleto.ts` aplica esos números a las juntas. Los actuadores lineales se orientan entre sus dos anclajes, así que el vástago entra y sale de verdad cuando la rodilla se dobla.

`src/acciones.ts` describe el baile, el kung fu, la caja y el saludo. `src/cuerpo.ts` mezcla una acción con la siguiente para que no haya saltos. La caja sigue su propio recorrido y los brazos la alcanzan; `test/carga.test.mjs` mide que nada la atraviese y que los pies no patinen.

## Times Square

`scripts/ciudad.mjs` descarga la planta y la altura de los edificios de OpenStreetMap y NYC Open Data, y guarda `public/modelo/times-square.json`. `src/ciudad.ts` los levanta y añade fachadas modeladas en Blender, ventanas y tiendas con fondo, y pantallas.

`src/sala.ts` monta la sala de exhibición en la plaza entre la Séptima Avenida y Broadway: el pabellón de vidrio, la tarima con cinta de correr y ocho personas que fotografían al robot. Las pantallas de sus teléfonos muestran una imagen en vivo de la escena. `src/persona.ts` da a cada persona un esqueleto, parpadeo, respiración y un material que distingue piel, pelo, ropa y ojos. La malla completa solo se dibuja a menos de 2,5 m, y la ropa en alta resolución llega cuando la página ya está lista. Las piezas se preparan con `blender/sala.py`, `blender/influencers.py`, `blender/fachadas.py` y `blender/atlas_sala.py`.

`src/vida.ts` mueve 24 coches y hasta 132 personas. Cada modelo se dibuja una sola vez por instancias, y la forma de caminar va en una textura que lee la tarjeta gráfica. Los archivos se preparan en Blender con `blender/trafico.py`, `blender/gente.py` y `blender/atlas.py`.

El suelo pulido de la sala refleja una copia ligera del robot (`optimus-ligero.glb`), que también proyecta las sombras.

## Conversación

`scripts/grok.mjs` recibe el mensaje en `/api/hablar`, añade la clave y llama a xAI. Limita las peticiones por minuto y por día, y rechaza las que vienen de otra web. Grok puede pedir una acción o un color con marcas como `[accion:bailar]`, que `src/guion.ts` separa del texto y comprueba.

Si no hay clave, `src/charla.ts` reconoce las preguntas comunes y usa voces grabadas.

## Voz y movimiento

En el modo automático con sonido, cada capítulo dura lo que dura su grabación, y espera si la frase no ha terminado. Los gestos caen en el punto donde la voz los nombra. Solo la voz del robot mueve sus manos y la luz del visor. Si cambias una grabación, revisa `ANIOS` y los avances de cada gesto en `src/main.ts`.

## Página

| Archivo | Qué hace |
| --- | --- |
| `src/main.ts` | Traduce el scroll a capítulo y avance, y coordina todo |
| `src/escena.ts` | Cámara, luces, sombras y nitidez según el equipo |
| `src/rig.ts` | Carga del modelo y colocación de las piezas |
| `src/esqueleto.ts` | Juntas, postura y brazos que alcanzan una carga |
| `src/ciudad.ts` | Times Square: edificios, tiendas, pantallas y suelo |
| `src/vida.ts` | Coches y personas |
| `src/efectos.ts` | Chispas y ondas |
| `src/material.ts` | Color, acabado y radiografía |
| `src/charla.ts` | Conversación, micrófono y voz |
| `src/audio.ts` | Voz, música y golpe de cada encaje |
| `src/textos.ts` | Todo el texto en español e inglés |
| `src/plantilla.ts` | HTML de los capítulos, común a la compilación y al navegador |
| `scripts/servidor.mjs` | Servidor de producción en Node, sin dependencias |

Al abrir, `compilar` prepara todos los sombreadores a la vez; de uno en uno, la primera visita tardaba mucho más.

El español se escribe en el HTML al compilar. La página se puede leer aunque falle el 3D.

## Pruebas

- `npm test` revisa que el modelo, el esqueleto, los textos y los audios coincidan, y prueba el motor, las acciones, el servidor y el puente con Grok con una respuesta simulada.
- `npm run test:rust` corre las pruebas de Rust dentro de Node por WASI.

Con `?prueba` en la dirección, la consola expone `__o` para inspeccionar la escena.
