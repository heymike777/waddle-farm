# Pocket Harvest

A 3D farming game built with Three.js and Vite. Fill your backpack at the carrot patch and bring carrots to the rabbits at the stall. Each customer waits for their full order and pays four coins per carrot. Every third order upgrades the backpack until it holds ten carrots.

Open the gear below the coin counter to choose Duckling or BONK Dog, then press **Resume**. Switching characters keeps your position, backpack and orders intact. Only the character choice persists across page reloads when browser storage is available.

![Character selection in Settings](preview/characters.png)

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
- `node --test animation.test.mjs market.test.mjs` checks both characters' gaits, backpack motion, queue and payments.
- `npm test` runs the unit tests, builds the game and tests desktop and touch controls in Google Chrome. Install Chrome locally before running the browser tests.

The `preview` directory contains the visual concept, comparison shots and an animation study. With the development server running, use `node record.mjs 4` or `node record.mjs 10` to capture a run with the specified number of carrots under `test-results/`.
