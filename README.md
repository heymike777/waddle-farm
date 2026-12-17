# Pocket Harvest

A 3D farming game built with Three.js and Vite. Fill your backpack at the carrot patch and bring carrots to the rabbits at the stall. Each customer waits for their full order and pays four coins per carrot. Every third order upgrades the backpack until it holds ten carrots.

Tap the shirt below your coins to open **Wardrobe**. Choose a character and try on hats, backpacks, glasses and effects. Drag the model to rotate it. **Save & play** applies an owned outfit. Review any new items and confirm **Buy & play** to spend farm coins. Close the wardrobe to discard a preview.

Jupiter Cat comes with a clear helmet and an Orbit Pack. Choose **None** under Hats to restore the helmet. All characters can equip the Orbit Pack.

Choose **Backpacks → Backpack Exchange** to equip the free red backpack on any character.

![Backpack Exchange on Duckling, BONK Dog and Jupiter Cat](preview/backpack-exchange.png)

The **Danger Valley Ducks** collection includes Stitches, Oracle, Sol and Blaze. Each duck has a separate outfit. Selecting **None** under Hats restores the original cap or feathers.

![Stitches, Oracle, Sol and Blaze](preview/valley-ducks.png)

Unlocks are shared by all characters. Outfits are saved separately. Cosmetics leave carrying capacity, movement and orders unchanged. Coins, unlocks and outfits persist in this browser when local storage is available. The farm and orders restart on reload.

![Trying on a hat in the Wardrobe](preview/wardrobe.png)

![A rabbit takes a full basket home as the next customer hops up to the stall](preview/queue.png)

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [the game](http://127.0.0.1:5183/). Move with WASD, arrow keys, a click or a touch drag.

## Build and test

- `npm run build` creates the web build and a self-contained `dist/Pocket-Harvest.html` you can open offline.
- `node --test animation.test.mjs market.test.mjs wardrobe.test.mjs` checks all characters' gaits, backpack motion, queue, payments and outfits.
- `npm test` runs the unit tests, builds the game and tests desktop and touch controls in Google Chrome. Install Chrome locally before running the browser tests.

The `preview` directory contains the visual concept, comparison shots and an animation study. With the development server running, use `node record.mjs 4` or `node record.mjs 10` to capture a run with the specified number of carrots under `test-results/`.
