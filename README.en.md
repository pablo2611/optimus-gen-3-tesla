<div align="center">

<a href="https://pablo2611.github.io/optimus-gen-3-tesla/?lang=en"><img src="docs/img/portada.jpg" alt="The 153 parts of the robot floating on a red background" width="100%"></a>

# Optimus Gen 3 | Tesla

**Build a humanoid piece by piece, just by scrolling.**

A 153-part robot modeled in Blender that comes together from the battery to its first step. Narrated in English and Spanish.

**[Open the experience ↗](https://pablo2611.github.io/optimus-gen-3-tesla/?lang=en)**

![Three.js](https://img.shields.io/badge/Three.js-3D-161616?logo=threedotjs)
![Rust](https://img.shields.io/badge/Rust-WebAssembly-b7410e?logo=rust)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-3c873a?logo=nodedotjs&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-modeled-e87d0d?logo=blender&logoColor=white)

[Español](README.md) · [Architecture (Spanish)](docs/ARQUITECTURA.md) · [Sources and credits (Spanish)](docs/FUENTES.md)

</div>

> A personal, independent project, not affiliated with Tesla, Inc. Tesla and Optimus are trademarks of their owners.

## What you can explore

- **Chest:** where the battery goes, how it stays cool and why it sits in the middle.
- **Pelvis and legs:** motors that turn and screws that push. The rod slides in and out as the robot crouches.
- **Feet:** the toes bend and the sole feels the weight.
- **Arms and hands:** the motors live in the forearm and pull the fingers with cables. You can close the hand yourself.
- **Head:** cameras, computer and visor.
- **First step:** the finished robot walks, with every angle computed live.
- **Workshop:** turn it, pull it apart, take off the shell, make it walk and tap any part to see what it is.

Press **Start with sound** to let the tour play by itself with narration.

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/img/bateria.jpg" alt="The battery inside the chest frame"><br><b>Chest</b></td>
<td width="50%"><img src="docs/img/piernas.jpg" alt="The legs with their actuators exposed"><br><b>Legs</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/mano.jpg" alt="Hand and forearm with exposed tendons"><br><b>Hand</b></td>
<td width="50%"><img src="docs/img/cabeza.jpg" alt="Cameras and computer with the visor pulled away"><br><b>Head</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/marcha.jpg" alt="The finished robot walking"><br><b>First step</b></td>
<td width="50%"><img src="docs/img/taller.jpg" alt="The robot standing next to the workshop controls"><br><b>Workshop</b></td>
</tr>
</table>

<div align="center">
<img src="docs/img/movil.jpg" alt="The experience on a phone" width="420">
</div>

## Data

Tesla has not published an official Gen 3 spec sheet. The page separates what was announced, reported and estimated, and links every source. The inside is an interpretation.

## Run it locally

Node.js 22 or later.

```sh
npm ci
npm run dev
```

To build and serve the final version:

```sh
npm run build
npm start
```

## Change the robot

The model and the motion engine are already built. You only need these to change them:

| Command | What it does | Needs |
| --- | --- | --- |
| `npm run modelo` | Rebuilds and exports the robot | Blender running its MCP server on port 9876 |
| `npm run wasm` | Builds the motion engine | Rust with `wasm32-unknown-unknown` |
| `npm test` | Checks model, copy, audio, engine and server | Node.js |
| `npm run test:rust` | Tests the motion engine | Rust with `wasm32-wasip1` |
| `npm run publicar` | Builds and pushes the page to `gh-pages` | Write access to the repo |

Made by Pablo Sánchez.
