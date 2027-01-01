<div align="center">

<a href="https://pablo2611.github.io/optimus-gen-3-tesla/?lang=es"><img src="docs/img/portada.jpg" alt="El robot saluda en una sala de vidrio en Times Square mientras varias personas lo fotografían con el teléfono" width="100%"></a>

# Optimus Gen 3 | Tesla

**Conoce al humanoide, ármalo pieza por pieza, míralo correr por Times Square y habla con él.**

Un robot de 153 piezas modelado en Blender. Contesta con Grok, la IA de xAI. Con narración en español e inglés, y voz propia para el robot.

**[Abrir la experiencia ↗](https://pablo2611.github.io/optimus-gen-3-tesla/?lang=es)**

![Three.js](https://img.shields.io/badge/Three.js-3D-161616?logo=threedotjs)
![Rust](https://img.shields.io/badge/Rust-WebAssembly-b7410e?logo=rust)
![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-3c873a?logo=nodedotjs&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-modelado-e87d0d?logo=blender&logoColor=white)

[English](README.en.md) · [Arquitectura](docs/ARQUITECTURA.md) · [Fuentes y créditos](docs/FUENTES.md)

</div>

> Proyecto personal e independiente, sin relación con Tesla, Inc. Tesla y Optimus son marcas de sus propietarios.

## Qué puedes explorar

- **El modelo:** qué es, cuánto mide y cómo llegó hasta la Gen 3.
- **Pecho:** dónde va la batería, cómo se enfría y por qué está en el centro.
- **Pelvis y piernas:** motores que giran y tornillos que empujan. El vástago entra y sale cuando el robot se agacha.
- **Pies:** la punta se dobla y la suela siente el peso.
- **Brazos y manos:** los motores viven en el antebrazo y tiran de los dedos con cables. Puedes cerrar la mano tú.
- **Cabeza:** cámaras, computadora y visor.
- **Sala de exhibición:** saluda, baila y conversa en un pabellón de vidrio en plena plaza, rodeado de gente que lo graba con el teléfono.
- **Times Square:** corre a unos 8 km/h entre edificios con su forma y altura reales, con taxis, autobuses y gente caminando.
- **Lo que sabe hacer:** correr, bailar, kung fu, cargar cajas y saludar.
- **Conversación:** pregúntale algo o dale una orden, escrita o por voz.
- **Taller:** elige color, acabado y luz del visor, sepáralo y toca cualquier pieza para saber qué es.

Pulsa **Empezar con sonido** para que el recorrido avance solo con la narración.

## Capturas

<table>
<tr>
<td width="50%"><img src="docs/img/modelo.jpg" alt="El robot junto a una regla de 1,73 metros"><br><b>El modelo</b></td>
<td width="50%"><img src="docs/img/carrera.jpg" alt="El robot corre por la Séptima Avenida"><br><b>Times Square</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/caja.jpg" alt="El robot levanta una caja"><br><b>Lo que sabe hacer</b></td>
<td width="50%"><img src="docs/img/habla.jpg" alt="El robot, pintado de rojo, conversa en la sala"><br><b>Conversación</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/mano.jpg" alt="Mano y antebrazo con los tendones a la vista"><br><b>Mano</b></td>
<td width="50%"><img src="docs/img/taller.jpg" alt="El robot amarillo separado en piezas"><br><b>Taller</b></td>
</tr>
</table>

<div align="center">
<img src="docs/img/movil.jpg" alt="La experiencia en un móvil" width="420">
</div>

## Datos

Tesla no ha publicado una ficha oficial del Gen 3. La página separa lo anunciado, lo reportado y lo estimado, y enlaza cada fuente. El interior es una interpretación.

## Ejecutar en local

Node.js 22.18 o superior.

```sh
npm ci
npm run dev
```

Para compilar y servir la versión final:

```sh
npm run build
npm start
```

## Conectar Grok

Sin clave, el robot contesta con frases guardadas y cumple órdenes sencillas. Para que converse con Grok hace falta una clave de la [consola de xAI](https://console.x.ai), que cobra por uso.

- **Para todos tus visitantes:** define `XAI_API_KEY` en el servidor y arranca con `npm start`. La clave no llega al navegador.
- **Solo para ti:** pulsa **Conectar Grok** en la página y escribe tu clave.

| Variable | Para qué sirve | Si no la pones |
| --- | --- | --- |
| `XAI_API_KEY` | Clave de xAI | Frases guardadas |
| `XAI_MODELO` | Modelo de Grok | `grok-4.7` |
| `XAI_TOPE_DIA` | Máximo de peticiones al día | 500 |

GitHub Pages no ejecuta servidores, así que allí solo sirve la segunda opción.

## Modificar el robot

El modelo y el motor ya vienen compilados. Solo hace falta esto para cambiarlos:

| Comando | Qué hace | Necesita |
| --- | --- | --- |
| `npm run modelo` | Reconstruye el robot y lo exporta | Blender abierto con su servidor MCP en el puerto 9876 |
| `npm run wasm` | Compila el motor de movimiento | Rust con `wasm32-unknown-unknown` |
| `npm run calle` | Reconstruye el mobiliario de la calle | Blender, igual que arriba |
| `npm run sala` | Reconstruye la sala de exhibición | Blender, igual que arriba |
| `npm run ciudad` | Vuelve a descargar los edificios de Times Square | Internet |
| `npm test` | Revisa modelo, textos, audios, motor y servidor | Node.js |
| `npm run test:rust` | Prueba el motor de movimiento | Rust con `wasm32-wasip1` |
| `npm run publicar` | Compila y sube la página a `gh-pages` | Permiso de escritura en el repo |

Los coches, las personas y las fachadas son recursos públicos; [aquí están sus autores](docs/FUENTES.md#times-square).

Hecho por Pablo Sánchez.
