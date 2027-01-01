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
- la marcha: pelvis, caderas, rodillas y tobillos por cinemática inversa de dos huesos;
- el cierre de los dedos a partir de un solo tendón.

`src/rig.ts` aplica esos números a las juntas. Los actuadores lineales se orientan entre sus dos anclajes, así que el vástago entra y sale de verdad cuando la rodilla se dobla.

## Página

| Archivo | Qué hace |
| --- | --- |
| `src/main.ts` | Traduce el scroll a capítulo y avance, y coordina todo |
| `src/escena.ts` | Cámara, luces, sombras y nitidez según el equipo |
| `src/rig.ts` | Carga del modelo y postura del cuerpo |
| `src/audio.ts` | Voz, música y golpe de cada encaje |
| `src/textos.ts` | Todo el texto en español e inglés |
| `src/plantilla.ts` | HTML de los capítulos, común a la compilación y al navegador |
| `scripts/servidor.mjs` | Servidor de producción en Node, sin dependencias |

El español se escribe en el HTML al compilar. La página se puede leer aunque falle el 3D.

## Pruebas

- `npm test` revisa que el modelo, el esqueleto, los textos y los audios coincidan, y prueba el motor y el servidor.
- `npm run test:rust` corre las pruebas de Rust dentro de Node por WASI.

Con `?prueba` en la dirección, la consola expone `__o` para inspeccionar la escena.
