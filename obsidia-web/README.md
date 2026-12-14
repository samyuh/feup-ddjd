# Obsidia · The Shattered Isles

## Play the browser edition

Use Node.js 22.12+ and a desktop browser with WebGL 2, a keyboard and a mouse. Run these commands from the directory containing this README.

```sh
npm ci
npm start
```

The game opens at [localhost:5173](http://localhost:5173) by default. Keep the terminal running. On later visits only `npm start` is needed. The game loads its art, models, audio and fonts locally.

The browser edition uses the six original island FBX files, Galena’s animated mineral body and Agathe’s hovering crystal sphere. The title screen illustrates Isle 1. The game keeps the original island layouts and adds weathered masonry, modeled vegetation and directional shadows. This is a Three.js adaptation with a third-person camera. Unity physics, scripted events, puzzle rules, enemy AI and cinematics are not reproduced exactly. The Unity project in [../obsdia-unity](../obsdia-unity/) remains independent.

The game defaults to **4K** with a 3840-pixel long edge (3840 × 2160 at 16∶9). Smaller screens show a downsampled frame. **Settings → Render resolution → Native** matches the display pixel density and can help on slower GPUs. Both modes use the same maps. The HUD uses scalable text and icons.

Follow the gold diamond around the great crystal to find Agathe. Approach her to reunite, then step on all three floor switches. Jump up the stone ledges for the elevated switch. Press **E** near the portal when it opens.

| Action | Controls |
| --- | --- |
| Move and run | WASD, hold Shift |
| Look around | Click inside the game and move the mouse, or use arrow keys |
| Jump and dash | Space and V or left Ctrl |
| Interact, loot, use a portal or save | E |
| Heal | Q |
| Melee or push a puzzle stone | Left click with mouse captured |
| Aim and cast | Hold right click to aim and left click to fire. Wait for Focused shot for extra damage |
| Quick cast | F |
| Select spell | Hold Tab and hover, or use 1–3 |
| Inventory, pause | I, Esc |
| Reset puzzle stones | R |

Chain three melee attacks to finish with a heavy strike. Dodge just before a marked attack lands to recover mana and empower your next counterattack. Fire burns enemies over time, and Air interrupts attacks.

Entering an island, resting at a save hub, cleansing a crystal, and choosing **Save & return to title** update this edition’s browser save. Use the same host, port and browser profile to continue. Earlier prototype saves are stored separately.

## Environment models

`src/botany.js` generates solid stems, leaves, fronds, petals and seed heads for eight plant types. `src/wood.js` sweeps tapered sections along curved trunks, roots and limbs. `src/foliage.js` groups plants by location and switches between detailed and simpler meshes with distance. `src/landscape.js` builds individual grass blades from the original Unity grass positions and additional samples on the path edges.

[View the opening scene at 4K](screenshots/sky-realm.jpg)

## Build and verification

Only the optional Unity import scripts need the sibling Unity project. The browser build, game and test suite are self-contained.

- `npm run build` generates a static site in `dist/`. Serve it at the root of an HTTP server or use `npm run preview`.
- Run `npx playwright install chromium` once, then `npm test`. The tests check plant mesh closure and volume, melee combos, dodges, spell effects, the six entrances, camera-relative WASD, model facing, wall and ceiling contact, low steps, camera clearance, portal and switch heights, save reload, Agathe and the first portal transition. The browser test uses a stepped clock and direct placement for interaction tests. It checks every requested game image for 4K dimensions. Run `ULTRA=1 npm test` with hardware acceleration for the 3840 × 2160 check.
- `python3 scripts/levels.py` regenerates the scene placement data and grass buffers from this project's Unity scenes and prefabs. The original island meshes load directly from `models/Islands/`. The stone texture and MP3s are browser conversions of the project's rock albedo and FMOD assets. Run `scripts/textures.sh` with FFmpeg to compile the title artwork, surfaces and emission masks. The 4096-pixel files include upscaled generated art and original 2K masks. The original rock albedo, shadow map and grass coverage map have native 4096 × 4096 resolution.
- The 8192 × 4096 sky panorama is a pre-rendered cloud volume. A smaller copy supplies image-based lighting. Both files ship with the game. Regeneration is optional and requires CUDA and FFmpeg.

```sh
nvcc -O3 --use_fast_math -arch=native scripts/clouds.cu -o /tmp/clouds
/tmp/clouds 8192 | ffmpeg -y -i pipe:0 -q:v 1 -pix_fmt yuvj444p public/firmament.jpg -vf scale=4096:2048 -q:v 1 public/skylight.jpg
```
