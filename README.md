<div align="center">

<a href="https://pablo2611.github.io/optimus-gen-3-tesla/?lang=es"><img src="docs/img/portada.jpg" alt="Las 153 piezas del robot flotando sobre fondo rojo" width="100%"></a>

# Optimus Gen 3 | Tesla

**Arma un humanoide pieza por pieza con solo bajar la página.**

Un robot de 153 piezas modelado en Blender, que se monta desde la batería hasta que da su primer paso. Con narración en español e inglés.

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

- **Pecho:** dónde va la batería, cómo se enfría y por qué está en el centro.
- **Pelvis y piernas:** motores que giran y tornillos que empujan. El vástago entra y sale cuando el robot se agacha.
- **Pies:** la punta se dobla y la suela siente el peso.
- **Brazos y manos:** los motores viven en el antebrazo y tiran de los dedos con cables. Puedes cerrar la mano tú.
- **Cabeza:** cámaras, computadora y visor.
- **Primer paso:** el robot completo camina, con cada ángulo calculado en el momento.
- **Taller:** gíralo, sepáralo, quítale la carcasa, hazlo caminar y toca cualquier pieza para saber qué es.

Pulsa **Empezar con sonido** para que el recorrido avance solo con la narración.

## Capturas

<table>
<tr>
<td width="50%"><img src="docs/img/bateria.jpg" alt="La batería dentro del marco del pecho"><br><b>Pecho</b></td>
<td width="50%"><img src="docs/img/piernas.jpg" alt="Las piernas con sus actuadores a la vista"><br><b>Piernas</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/mano.jpg" alt="Mano y antebrazo con los tendones a la vista"><br><b>Mano</b></td>
<td width="50%"><img src="docs/img/cabeza.jpg" alt="Cámaras y computadora con el visor separado"><br><b>Cabeza</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/marcha.jpg" alt="El robot completo caminando"><br><b>Primer paso</b></td>
<td width="50%"><img src="docs/img/taller.jpg" alt="El robot de pie con los controles del taller"><br><b>Taller</b></td>
</tr>
</table>

<div align="center">
<img src="docs/img/movil.jpg" alt="La experiencia en un móvil" width="420">
</div>

## Datos

Tesla no ha publicado una ficha oficial del Gen 3. La página separa lo anunciado, lo reportado y lo estimado, y enlaza cada fuente. El interior es una interpretación.

## Ejecutar en local

Node.js 22 o superior.

```sh
npm ci
npm run dev
```

Para compilar y servir la versión final:

```sh
npm run build
npm start
```

## Modificar el robot

El modelo y el motor ya vienen compilados. Solo hace falta esto para cambiarlos:

| Comando | Qué hace | Necesita |
| --- | --- | --- |
| `npm run modelo` | Reconstruye el robot y lo exporta | Blender abierto con su servidor MCP en el puerto 9876 |
| `npm run wasm` | Compila el motor de movimiento | Rust con `wasm32-unknown-unknown` |
| `npm test` | Revisa modelo, textos, audios, motor y servidor | Node.js |
| `npm run test:rust` | Prueba el motor de movimiento | Rust con `wasm32-wasip1` |
| `npm run publicar` | Compila y sube la página a `gh-pages` | Permiso de escritura en el repo |

Hecho por Pablo Sánchez.
