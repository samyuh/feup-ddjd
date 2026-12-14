# Obsidia · The Shattered Isles

## Play the browser edition

**[Play at obsidia.samuh.dev](https://obsidia.samuh.dev/)** with a desktop browser that supports WebGL 2, a keyboard, and a mouse.

To run the game locally, use Node.js 22.12+ and run these commands from the directory containing this README.

```sh
npm ci
npm start
```

The game opens at [localhost:5173](http://localhost:5173) by default. Keep the terminal running. On later visits only `npm start` is needed. The game loads its art, models, audio and fonts locally.

The browser edition uses the six original island FBX files, Galena’s animated mineral body and Agathe’s hovering crystal sphere. The title screen shows Galena and Agathe overlooking the shattered isles. The game keeps the original island layouts and adds weathered masonry, modeled vegetation and directional shadows. The campaign follows Galena and Agathe as they piece together what happened in the last minute before the sky broke. This is a Three.js adaptation with a third-person camera. Unity physics, scripted events, puzzle rules, enemy AI and cinematics are not reproduced exactly. The Unity project in [../obsdia-unity](../obsdia-unity/) remains independent.

The game defaults to **4K** with a 3840-pixel long edge (3840 × 2160 at 16∶9). Smaller screens show a downsampled frame. **Settings → Render resolution → Native** matches the display pixel density and can help on slower GPUs. Both modes use the same maps. The HUD uses scalable text and icons.

Follow the gold diamond around the great crystal to find Agathe. Approach her to reunite, then step on all three floor switches. Jump up the stone ledges for the elevated switch. Press **E** near the portal when it opens.

| Action | Controls |
| --- | --- |
| Move and run | WASD, hold Shift |
| Look around | Click inside the game and move the mouse, or use arrow keys |
| Lock or release a target | L or middle click |
| Jump and dash | Space and V or left Ctrl |
| Interact, loot, use a portal or save | E |
| Heal | Q |
| Melee or push a puzzle stone | Left click with mouse captured |
| Aim and cast | Hold right click to aim and left click to fire. Wait for Focused shot for extra damage |
| Quick cast or free fire | F. With no visible foe, the shot follows the camera |
| Reload Agathe’s six shards | R |
| Use an elemental power | C |
| Cycle unlocked mineral colors and perks | X during play or in Inventory. Click a mineral there to equip it directly |
| Select element | Mouse wheel, hold Tab and hover, or use 1–3 |
| Inventory, pause | I, Esc |
| Story so far | J |
| Inspect the Isle 5 board | E near the board |
| Slide a stone | Click the stone and a highlighted square, or use 1–7 and the arrow keys |
| Undo, reset, leave board | Z, R, Esc or E |
| Advance dialogue or skip a purification scene | Enter |

## Following the story

You play as Galena. Her father was working at the foundry when the town broke apart. Find Agathe, the little flying stone who knows their family signal. Two knocks mean “I’m here.”

Press **J** to pause and read Galena’s current goal, your next action and what she has discovered. Press **J** again to return. You can also find **Story so far** in Inventory and Pause. Continue a save to get a short reminder as play resumes.

## The seven isles

1. **A Knock in the Stone** — Find Agathe and activate three switches. Garnet adds 15 damage to heavy strikes, Malachite restores 20 extra health per mushroom and Citrine shortens reloads to one second. Prism takes on the color of your active element. Open Inventory to equip minerals and reread memories.
2. **The Empty Foundry** — Stand on the piston to ride it up. Wait for the ferry to slow at the landing, then jump aboard. Use the far switch to open the next portal.
3. **A Fire That Remembers** — Defeat Ferrum and press E at the crystal to learn Fire. Wardens chain two attacks below half health. Watch for the second warning before moving back in.
4. **The Missing Line** — Take the notebook scroll. Select Fire and shoot the two lanterns in the dormant arches to recover the hidden ink.
5. **Seven Steps Home** — Match the seven numbered stones to their squares. Stones move like chess rooks, along a clear row or column. Each move changes the real climbing surfaces. The completed staircase unlocks Air. Jump up from the west rim and follow the ferries and lifts to the high switch.
6. **The Last Breath** — Face Zephyr. Use Fire to burn him or Air to interrupt a windup. Purify the crystal and choose **Follow the sound**. If your save already has this crystal purified, use the gold ring on the west side of Isle 6.
7. **The Bell Above the Clouds** — Ring a bell to toggle its light and those of its immediate neighbors. Light all six to awaken the Pendulum. Press **H** for the next move on a shortest solution. After the fight, approach the relic and press **E** to answer the knocks. Your choice of ending stays with your save.

## Recovered artifacts

Press **I → Inspect artifacts**. Drag an object to rotate it, choose **Examine reverse** to read the other side, and use **← / →** to browse the eight objects. Old saves recover artifacts from story and island progress. **Memories** in the inventory holds the dialogue transcript.

Three objects hide optional challenges. Read the reverse for a clue, then open the trial. Use **Z** to undo a move. You can close the puzzle and return to it later.

| Artifact | Puzzle | Guardian |
| --- | --- | --- |
| Shift token from the foundry switch | Light a grid of 25 lamps | The Toll Collector |
| Furnace seal from Ferrum’s crystal | Align nine linked compass needles | The Glassblower |
| The seventh step from the staircase | Visit every square once with a knight | The Cartographer |

The fights take place in the belfry. Win to uncover a hidden inscription on the artifact. You can retry or leave through the pause menu. The journey resumes with your original supplies and health.

## Combat and saving

Galena’s **X** key changes her mineral, color and passive bonus. A new switch on Isle 1 equips its mineral immediately. Press **I** to see all four choices. Prism matches Agathe’s element, Garnet adds 15 damage to the third hit of a combo, Malachite restores 65 HP per mushroom instead of 45, and Citrine reloads six shards in one second. Changing minerals costs no mana. **1–3** choose Agathe’s element and **C** uses its power.

The camera locks onto a warden at the start of combat. Use **L** or middle click to release the lock and again to reacquire a visible foe. You can still aim manually. A circle or lane on the ground marks where an attack will land. Step outside it or press **V** as it turns gold. In phase two, watch the **1/2** and **2/2** cues. During **Opening** or **Staggered**, each melee hit deals 10 extra damage.

Agathe can shoot anywhere. Aim with the right mouse button, then left click to fire. Holding aim until the reticle closes charges a stronger shot. Focused Fire explodes on impact. Charged hits and Air can interrupt attacks unless a warden is fortified. The magazine reloads automatically when empty. A perfect dodge refills it, restores two mana and primes a counter.

Chain three melee hits for a heavy strike and one mana. Powers spend three mana and share a short cooldown. **Stoneguard** absorbs one attack and primes a counter. **Sunburst** ignites nearby enemies. **Sky vault** gives an upward boost even in midair.

The game stores one journey in this browser’s local storage on island entry, at rest hubs, after puzzle moves and on key story milestones. Permanent landings on the Isle 5 ascent have checkpoints. Falling or dying returns you to the latest save. Pausing on a moving platform or in midair lets you return to the title with the previous checkpoint. Use the same site, port and browser profile to continue. The local and hosted versions have separate saves. Clearing site data deletes the save.

## Environment models

`src/botany.js` generates solid stems, leaves, fronds, petals and seed heads for nine plant types. `src/wood.js` sweeps tapered sections along curved trunks, roots and limbs. `src/foliage.js` groups plants by location and switches between detailed and simpler meshes with distance. `src/landscape.js` builds individual grass blades from the original Unity grass positions and additional samples on the path edges.

The stone arch and flagstones in `src/arcade.js` frame the first path. `src/realm.js` builds the distant ruins, hanging rocks, quartz spires and flowing waterfalls around the playable islands. These distant islands are scenery. The original six islands retain their layouts. `src/belfry.js` builds the seventh island around a clock face. `src/regalia.js` fits faceted crystal armor to Galena’s animated skeleton and gives Agathe a luminous seam and two mineral ears.

[View the opening scene at 4K](screenshots/sky-realm.jpg)

## Build and verification

Only the optional Unity import scripts need the sibling Unity project. The browser build, game and test suite are self-contained.

- `npm run build` generates a static site in `dist/`. Serve it at the root of an HTTP server or use `npm run preview`.
- Run `npx playwright install chromium` once, then `npm test`. The tests check plant mesh closure and volume, melee combos, dodges, spell effects, the seven entrances, camera-relative WASD, model facing, wall and ceiling contact, low steps, camera clearance, portal and switch heights, save reload, Agathe and the first portal transition. The browser test uses a stepped clock and direct placement for interaction tests. It checks free fire and reload, a lift ride and dismount, the campaign wardens, purifications, the lanterns and the seven-stone solution. It also walks and jumps Galena up the solved stairs to the original ledge. It also checks all 64 bell arrangements, both endings, artifact recovery, puzzle persistence and the three trial guardians. It checks every requested game image for 4K dimensions. Run `ULTRA=1 npm test` with hardware acceleration for the 3840 × 2160 check.
- `python3 scripts/levels.py` regenerates the scene placement data and grass buffers from this project's Unity scenes and prefabs. The original island meshes load directly from `models/Islands/`. The stone texture and MP3s are browser conversions of the project's rock albedo and FMOD assets. Run `scripts/textures.sh` with FFmpeg to compile the title artwork, surfaces and emission masks. The title artwork is upscaled from a 1672 × 941 AI-generated illustration to 6144 × 3456 for widescreen displays. The 4096-pixel maps include upscaled generated art and original 2K masks. The original rock albedo, shadow map and grass coverage map have native 4096 × 4096 resolution.
- The 8192 × 4096 sky panorama is a pre-rendered cloud volume. A smaller copy supplies image-based lighting. Both files ship with the game. Regeneration is optional and requires CUDA and FFmpeg.

```sh
nvcc -O3 --use_fast_math -arch=native scripts/clouds.cu -o /tmp/clouds
/tmp/clouds 8192 | ffmpeg -y -i pipe:0 -q:v 1 -pix_fmt yuvj444p public/firmament.jpg -vf scale=4096:2048 -q:v 1 public/skylight.jpg
```
