# Pocket Harvest

A 3D farming game built with Three.js and Vite. Fill your backpack at the carrot patch and bring carrots to the rabbits at the stall. Each customer waits for their full order and pays four coins per carrot. Every third order upgrades the backpack until it holds ten carrots.

Tap the shirt below your coins to open **Wardrobe**. Choose a character and try on hats, backpacks, glasses and effects. Drag the model to rotate it. **Save & play** applies an owned outfit. Review any new items and confirm **Buy & play** to spend farm coins. Close the wardrobe to discard a preview.

Jupiter Cat comes with a clear helmet and an Orbit Pack. Choose **None** under Hats to restore the helmet. All characters can equip the Orbit Pack.

Choose **Backpacks → Backpack Exchange** to equip the free red backpack on any character.

![Backpack Exchange on Duckling, BONK Dog and Jupiter Cat](preview/backpack-exchange.png)

The **Danger Valley Ducks** collection includes Stitches, Oracle, Sol and Blaze. Each duck has a separate outfit. Selecting **None** under Hats restores the original cap or feathers.

![Stitches, Oracle, Sol and Blaze](preview/valley-ducks.png)

Unlocks are shared by all characters. Outfits are saved separately. Cosmetics leave carrying capacity, movement and orders unchanged.

## Wallet accounts

Start without a wallet. Deliver four carrots to the first rabbit, then choose **Connect Wallet**. Sign the Pocket Harvest message in a Solana wallet that supports message signing. On mobile, **Open in Phantom** carries the completed tutorial into the wallet browser. Continue playing there. The wallet button in the upper left restores an existing farm or signs you out.

![First delivery and wallet sign-in](preview/signin.png)

The first verified delivery grants 16 game coins once per wallet. Web progress includes the order queue, plot timers, inventory, coins, unlocks and outfits. Browser saves from the offline prototype stay separate. Coins have no redemption value. Signing in requires no transaction, SOL, token approval, RPC or on-chain account.

## Server and trust boundaries

- Vercel runs [the same-origin API](api/farm.js) with a dedicated Turso database. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` only on the server. The first request initializes the tables. Deploy the project root so Vercel includes the function.
- [Authentication](server/game.js) binds an Ed25519 signature to the site, wallet and a single-use five-minute challenge. The server stores hashes of random session tokens and revokes them on logout. Sessions expire after seven days. The mobile handoff ticket only proves tutorial completion and expires 24 hours after the demo starts.
- [Game rules](server/economy.js) validate batched actions against the saved state. The API checks reach, minimum travel time, regrowth, cooldowns, backpack capacity, orders, prices and ownership. Each accepted batch updates the wallet's revision atomically. Conflicting writes pause play and require a reload. Only the server can confirm a payout.
- The client still predicts movement. Valid timing and coordinates cannot prove that a human played. Before enabling transferable rewards, add rate and abuse limits, bot detection, an auditable reward ledger, issuance budgets and a separate replay-safe claim path. Never convert the current prototype balance directly into tokens.
- A future [MagicBlock experiment](https://docs.magicblock.gg/pages/get-started/use-cases/games) could delegate a player's farm account on devnet. Use short-lived session keys restricted to gameplay. Check the same rules in the program, commit state to Solana and test disconnect recovery, costs and claim finality. Keep camera, animation and particles local.

![Trying on a hat in the Wardrobe](preview/wardrobe.png)

![A rabbit takes a full basket home as the next customer hops up to the stall](preview/queue.png)

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Vite dev and preview use an in-memory database that resets when the server restarts. Open [the game](http://127.0.0.1:5183/). Move with WASD, arrow keys, a click or a touch drag.

## Build and test

- `npm run build` creates the web build and a self-contained `dist/Pocket-Harvest.html` for isolated offline playtests. File mode has no wallet or server rewards.
- `node --test *.test.mjs` checks all characters' gaits, backpack motion, queue, payments and outfits.
- `npm test` runs the unit tests, builds the game and tests desktop and touch controls in Google Chrome. The wallet test uses a throwaway key and a simulated Wallet Standard provider against the local API. Install Chrome locally before running the browser tests.

The `preview` directory contains the visual concept, comparison shots and an animation study. With the development server running, use `node record.mjs 4` or `node record.mjs 10` to capture a run with the specified number of carrots under `test-results/`.
