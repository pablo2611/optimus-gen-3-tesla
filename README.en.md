<div align="center">

<a href="https://pablo2611.github.io/optimus-gen-3-tesla/?lang=en"><img src="docs/img/portada.jpg" alt="The robot waving in a glass showroom in Times Square while people photograph it with their phones" width="100%"></a>

# Optimus Gen 3 | Tesla

**Meet the humanoid, build it piece by piece, watch it run through Times Square and talk to it.**

A 153-part robot modeled in Blender. It answers with Grok, the AI from xAI. Narrated in English and Spanish, with a voice of its own for the robot.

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

- **The model:** what it is, how tall it is and how it got to Gen 3.
- **Chest:** where the battery goes, how it stays cool and why it sits in the middle.
- **Pelvis and legs:** motors that turn and screws that push. The rod slides in and out as the robot crouches.
- **Feet:** the toes bend and the sole feels the weight.
- **Arms and hands:** the motors live in the forearm and pull the fingers with cables. You can close the hand yourself.
- **Head:** cameras, computer and visor.
- **Showroom:** it waves, dances and talks in a glass pavilion on the plaza, surrounded by people filming it with their phones.
- **Times Square:** it runs at about 5 mph between buildings with their real shape and height, with taxis, buses and people walking.
- **What it can do:** run, dance, kung fu, lift boxes and wave.
- **Conversation:** ask it something or give it an order, typed or spoken.
- **Workshop:** pick a color, finish and visor light, pull it apart and tap any part to see what it is.

Press **Start with sound** to let the tour play by itself with narration.

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/img/modelo.jpg" alt="The robot next to a 1.73 meter ruler"><br><b>The model</b></td>
<td width="50%"><img src="docs/img/carrera.jpg" alt="The robot running down Seventh Avenue"><br><b>Times Square</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/caja.jpg" alt="The robot lifting a box"><br><b>What it can do</b></td>
<td width="50%"><img src="docs/img/habla.jpg" alt="The robot, painted red, talking in the showroom"><br><b>Conversation</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/img/mano.jpg" alt="Hand and forearm with exposed tendons"><br><b>Hand</b></td>
<td width="50%"><img src="docs/img/taller.jpg" alt="The yellow robot pulled apart"><br><b>Workshop</b></td>
</tr>
</table>

<div align="center">
<img src="docs/img/movil.jpg" alt="The experience on a phone" width="420">
</div>

## Data

Tesla has not published an official Gen 3 spec sheet. The page separates what was announced, reported and estimated, and links every source. The inside is an interpretation.

## Run it locally

Node.js 22.18 or later.

```sh
npm ci
npm run dev
```

To build and serve the final version:

```sh
npm run build
npm start
```

## Connect Grok

Without a key, the robot answers with saved lines and follows simple orders. To talk through Grok you need a key from the [xAI console](https://console.x.ai), which charges per use.

- **For all your visitors:** set `XAI_API_KEY` on the server and start it with `npm start`. The key never reaches the browser.
- **Just for you:** press **Connect Grok** on the page and type your key.

| Variable | What it does | If unset |
| --- | --- | --- |
| `XAI_API_KEY` | xAI key | Saved lines |
| `XAI_MODELO` | Grok model | `grok-4.7` |
| `XAI_TOPE_DIA` | Maximum requests per day | 500 |

GitHub Pages does not run servers, so only the second option works there.

## Change the robot

The model and the motion engine are already built. You only need these to change them:

| Command | What it does | Needs |
| --- | --- | --- |
| `npm run modelo` | Rebuilds and exports the robot | Blender running its MCP server on port 9876 |
| `npm run wasm` | Builds the motion engine | Rust with `wasm32-unknown-unknown` |
| `npm run calle` | Rebuilds the street furniture | Blender, as above |
| `npm run sala` | Rebuilds the showroom | Blender, as above |
| `npm run ciudad` | Downloads the Times Square buildings again | Internet |
| `npm test` | Checks model, copy, audio, engine and server | Node.js |
| `npm run test:rust` | Tests the motion engine | Rust with `wasm32-wasip1` |
| `npm run publicar` | Builds and pushes the page to `gh-pages` | Write access to the repo |

The cars, people and facades are public resources; [here are their authors (Spanish)](docs/FUENTES.md#times-square).

Made by Pablo Sánchez.
