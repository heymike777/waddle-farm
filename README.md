# Waddle Farm

A 3D farming game built with Three.js and Vite. On Devnet, MagicBlock runs the farm economy and holds live progress across visits. Fill your backpack at the carrot patch and bring carrots to the rabbits at the stall. Upgrade capacity at the Gear Workshop. Buyers pay once their entire order has arrived.

[Play on Devnet](https://waddle.farm/) · [Try the wallet-free demo](https://waddle.farm/?demo=1) · [MagicBlock architecture](#magicblock-architecture) · [Verify a save](#verify-a-save) · [Screenshots and cover art](preview/press/README.md)

[![Waddle Farm — Duckling delivers a carrot to its first customer](preview/press/cover.jpg)](https://waddle.farm/?demo=1)

## Game modes

**[Play demo](https://waddle.farm/?demo=1)** opens a temporary farm without a wallet. Start with 50,000 coins and all ten zones open. Tap the map to visit Wheat Fields, carry wheat to Sunny Coop or hire a transporter to move it from the warehouse. Spend coins on marked platforms to hire helpers and improve equipment. All wardrobe items are available to try. Farm progress stays in this tab. Wardrobe can optionally connect a Devnet wallet to buy NFTs. Purchases stay in that wallet after exiting the demo. Reloading the same tab keeps the farm. Tap the blue gamepad and choose **Exit & reset demo** to clear it. Use `?demo=1` on localhost for the same experience.

**Adventure** is one growing farm with [ten zones and 30 goals](ADVENTURE.md). The nine expansions cost 480 to 15,000 game coins each. See [prices and simulated income](ECONOMY.md). Tap the preview to walk to the rectangular platform at the far left of your newest zone. Stay there to deposit up to 1,000 coins at a time. Step off to pause. The sign shows the remaining price. Paying the balance opens the road without moving you. Walk across, tap the edge arrows or use the map to jump to any unlocked zone. The level, coins and XP follow you. Each zone retains its own orders, helpers, production timers and station stock. Crops keep growing and hens keep laying while you are away.

Sell 50 carrots in Carrot Valley for a star. Carry up to 10 of each product at first. Ten carrots, ten potatoes and ten eggs all fit at once. Rabbits take carrots for 4 coins and 1 XP each. Bears, dogs, cats, moles, foxes, pandas and raccoons buy potatoes for 6 coins and 2 XP each. Each completed vegetable order adds 10 XP, and every star adds 250 XP. Drop off partial orders and return for the rest. Follow the backpack arrow east from Carrot Valley across the bridge to the **Gear Workshop**, or use **Wardrobe → Backpacks → Visit workshop** from any Adventure zone. The rotating display shows your equipped pack. With no cosmetic equipped it shows a Farm Crate. Stand on the platform for 1.26 seconds to add five spaces for every product. Capacity follows your account across characters and skins. The price starts at 20 coins and doubles with each level, up to 50 spaces per product. Step off to cancel or to arm the next purchase. Hire a beaver farmhand on the yellow cap platform for 500 coins in Carrot Valley or 675 in Potato Hills. A shift lasts ten real minutes, including time away. The cap shows the time left. Return to pay for another shift when it expires. Each farmhand picks ripe vegetables into a separate basket and fills the same customer orders as you. Completed orders pay into the shared balance even while you visit another zone in Adventure. Farmhands pause in menus and when the game is closed. The standalone offline preview retains level-based bag upgrades.

Collect wheat in **Wheat Fields** or take it from the shared warehouse in **Sunny Coop**. Approach the wooden trough to unload up to 60 portions and let the hens lay eggs. Each hen consumes one portion per egg every six seconds. Start with three nests. Stand on **Add 3 nests** for 80 coins, then return to the same platform for **Big basket** at 240 coins. The basket holds 600 eggs beyond the six nests. Surplus wheat stays in your bag. Walk over individual eggs or approach the basket to load as many eggs in cartons as the egg limit allows. Any remainder stays in the basket. Sell the cartons at the striped egg stand. Tap a destination or use the joystick. Stand on the priced platforms beside the fence to add hens or shorten feeding cycles. Previously delivered carrots count as feed, and any batch already in progress finishes once.

Both pens offer two independent ten-minute hires on the yellow cap platforms. A feed keeper costs 230 coins in Sunny Coop or 360 in Woolly Meadows and carries wheat or grass to the trough. A seller costs 320 or 520 coins respectively and takes eggs or wool from the nests, shelves or basket to the stand. Each has a separate basket and works across Adventure zones while the game is running. Staff pause in menus and when the game is closed. Sales share orders, rewards and goals with the player.

In **Woolly Meadows**, walk through grass to mow it. Bring the bundles to the wooden trough. Each bundle feeds the whole flock for one cycle, producing one ball of wool per sheep. Add a sheep increases the flock from three up to eight. Each of the two pasture levels opens a row of two additional grass plots beside the field. The player and feed keeper can harvest them. Each pasture and shears level shortens subsequent cycles by one second, down to four seconds. The cycle takes eight seconds before upgrades and continues while you are away. The first shelf holds 16 wool. **More shelves** raises capacity to 48 for 80 coins. **Big basket** replaces the shelves with space for 600 wool for 240 coins. Walk to the shelves or basket to collect wool and sell it at the teal stand. Use the construction platforms to add sheep, expand the pasture or improve the shears.

When nests fill up or the next flock’s wool will not fit, production pauses. Unused feed stays in the trough. Collect goods or expand storage to start the next cycle. Goods in older saves remain available even if they exceed the new limits.

Tap a priced platform to walk there and preview the change. Stand there until payment finishes or leave early to cancel. A new tap on the same platform starts the next level. Staying on it or reloading never repeats the charge.

In **Windmill Fields**, tap the mill sign or walk up to the mill. Each set of three wheat makes one sack of flour. The mill processes your full delivery in five-second batches, even when you leave. Building a second mill for 480 coins doubles throughput to two sacks per batch. Both mills share a queue. Collect finished sacks at either mill and sell them at the purple stall. Leftover wheat and anything beyond flour capacity stay in your bag.

**Milk Creek** takes two wheat from Wheat Fields and one carrot from Carrot Valley per batch. Upgrade the barn and milking speed or stand on **Add a cow** to spend 950 coins on a second cow. Both cows share a feeding point.

For bread, take six wheat to Windmill Fields. Bring the two sacks of flour to the brick oven in **Honeybread Village**. Choose a recipe and quantity, then tap **Bake**. With 20 flour, **Max** queues ten loaves. The base oven finishes one every five seconds. Choose another recipe and tap **Add to queue** to schedule up to four batches. For example, ten loaves followed by five cakes take 35 flour, 10 milk and 10 eggs. Tap **Done** and leave. The oven finishes both batches in 90 seconds without waiting for you to collect the bread. Return to collect as many as fit in your bag. The rest stay at the oven for you. Other recipes use eggs from Sunny Coop and milk from Milk Creek.

Walk through the apple grove at **Blossom Orchard** and deliver apples to the hive. Tap a built hive to move it to the first free site.

**One shared warehouse** has four entrances marked 📦 on the map in Carrot Valley, Sunny Coop, Milk Creek and Harvest Festival. Step on the arrow at a teal-roofed barn. Walk up the aisle to see all 14 products, the shelf and bag counts, and any stock already delivered to other farms. Each green **Store** and blue **Take** pad moves only the product on that shelf. On an empty shelf, **Recall** retrieves unused deliveries. **Exit** walks you back to the farm you entered from.

**Warehouse upgrades and couriers.** The orange platform expands every shelf from 20 to 50 units for 180 coins, then to 100 for 480 coins. The purple platform cycles between **Share stock**, **Keep 10** and **Keep all**. The header shows how much couriers can take. At a receiving farm, hire up to two **Transporters** for 60 coins each per ten minutes. Step off and return to the cap platform for the second hire. Cart upgrades there raise both loads from 5 to 10 and then 20 per trip. See [supply routes](ADVENTURE.md).

Shared ingredients travel with you to compatible stations and stalls. Each product has an independent limit across Adventure. Production stations retain the uncollected part of a batch. Counters show the exact quantities, while the visible stack samples the load. At Harvest Festival, walk to one of the four stalls or tap its order to walk there. Festival orders must be delivered in full. Each complete round of four stalls earns 300 extra coins.

**Weekly Harvest** runs inside Adventure. Tap the truck below your wallet to see today's order and each product's crystal value. Choose **Walk to truck** from any zone or follow the road east beyond the Gear Workshop. Stand on the purple loading pad to unload only the outstanding quantities from your backpack. Return as often as you like. Partial deliveries earn crystals immediately. A full truck pays 60 extra crystals and drives away. The three rotating orders require 536–544 items across ten products. Each is worth 1,180 crystals including the bonus. The progress bar tracks items loaded, independently of crystal values.

The order changes daily at 00:00 UTC. The **Leaderboard** tab shows this week and last week. Weeks start Monday at 00:00 UTC, with up to 8,260 crystals per wallet per week. Equal scores share a rank. The live board reads the latest revision of each farm across MagicBlock and Solana Devnet. Local test wallets and demos have a separate preview. Crystals are points only. There are no automated prize payments. Old practice scores stay local and do not count.

![Adventure goals](preview/adventure.png)
![Sunny Coop](preview/coop.png)

![Woolly Meadows](preview/meadow.png)

## Controls and settings

Tap the rabbit’s order to bring over the starter carrots. A gold ring marks a ripe carrot when the next order needs more. Walk over the plant to collect it. The speaker below Wardrobe controls music, action sounds, hints and usage reporting. These preferences stay in this browser. Sound starts after a gesture and pauses when the tab is hidden.

Select a destination on the map, then choose **Go to**. Moving manually cancels the route. Locked areas stay visible. Pay for land on the marked platform. To visit the warehouse, choose an unlocked farm marked 📦 and walk to the arrow at the teal-roofed barn.

If a connected session loses the network, the game pauses and checks MagicBlock again when connectivity returns. A successful read triggers a reload from confirmed state. An expired or replaced session requires signing in again. Unconfirmed actions may be missing. The client never automatically resubmits those transactions.

## Wardrobe

**Duckling** is free. The 23 paid characters cost **0.5 SOL each** on Devnet. On Devnet you can preview every other character, but wearing one requires its Waddle Farm Core NFT in the connected wallet. A saved outfit alone cannot unlock it. When ownership changes the game rechecks the wallet and falls back to Duckling if needed.

Open **Wardrobe → Packs** to buy a complete set in one wallet confirmation. Danger Valley includes Stitches, Oracle, Sol and Blaze for **1.25 SOL** (save 0.75 SOL). Penguins includes Pudgy Blue, Pudgy Pink and PENGU for **0.95 SOL** (save 0.55 SOL). Each character is a separate Core NFT. Rent, Core and network fees are additional. Wardrobe blocks duplicate purchases and marks owned figures so you can pick up missing characters individually.

**Loader** is a hard-hat duck. The Devnet rule unlocks **Claim NFT** after three completely filled daily trucks. Partial deliveries count toward the current load. **Skip** keeps the offer available in Wardrobe while you qualify. The wallet pays the network, account rent and Core charges even when the game price is zero. Only the first reward mint is available to each earning wallet, including after transfer.

Tap the shirt below your coins to open **Wardrobe**. Choose a character and try on hats, backpacks, glasses and effects. Drag the model to rotate it. **Save & play** saves the selected character and that character's outfit to MagicBlock when connected. The game imports the current local outfit on first login with an empty wardrobe and a successful ownership check. To bring over other old presets, select and save each one on the original device. Guest and offline outfits stay local. Review any new items and confirm **Mint** in your wallet to buy them with Devnet SOL. Close the wardrobe to discard a preview.

Jupiter Cat comes with a clear helmet and an Orbit Pack. Choose **None** under Hats to restore the helmet. All characters can equip the Orbit Pack.

Choose **Backpacks → Backpack Exchange** to equip the free red backpack on any character.

![Backpack Exchange on Duckling, BONK Dog and Jupiter Cat](preview/backpack-exchange.png)

The **Danger Valley Ducks** collection includes Stitches, Oracle, Sol and Blaze. Each duck has a separate outfit. Selecting **None** under Hats restores the original cap or feathers.

![Stitches, Oracle, Sol and Blaze](preview/valley-ducks.png)

Choose **Pudgy Blue**, **Pudgy Pink** or **PENGU** under **Pudgy Penguins**. Select **None** under Hats to show their three crown feathers.

[![Pudgy Blue and Pudgy Pink](preview/pudgy-penguins.png)](preview/pudgy-penguins.mp4)

**PENGU** wears a striped yellow scarf and winks at a snowflake once per harvest streak.

[![PENGU at rest and catching a snowflake](preview/pengu.png)](preview/pengu.mp4)

Under **Solana**, choose **Phantom** to float over the fields with a trail of stars, or **POPCAT** to see the tabby open its mouth when you pick crops or collect goods.

[![Phantom and POPCAT](preview/phantom-popcat.png)](preview/phantom-popcat.mp4)

The **Solana** arctic fox wears a dark hoodie and has a violet-to-mint tail that curls up at rest. Collect crops or goods to see its ears perk up and the three stripes on its hoodie light up in sequence.

[![Solana at rest and on pickup](preview/solana.png)](preview/solana.mp4)

Choose **Helius** in the **Solana** collection for a lion cub. Its mane fans out and sparks appear when you collect crops or pick up goods.

[![Helius at rest and on pickup](preview/helius.png)](preview/helius.mp4)

The **MagicBlock** wizard floats over the fields. Its eyes turn into stars and six cubes rise from its hands on pickup. Choosing a hat replaces its pointed hat.

[![MagicBlock hovering and casting a spell](preview/magicblock.png)](preview/magicblock.mp4)

The **Orca** calf swims over the fields in a yellow neckerchief. On pickup it raises its flippers and sends up a splash. Hats replace its dorsal fin.

[![Orca swimming and splashing](preview/orca.png)](preview/orca.mp4)

The **Raydium** manta ray glides above the fields. On pickup its fins spread and six glowing hexagons spiral up from the tips. Equipping a hat hides its two head fins.

[![Raydium gliding and spreading its fins](preview/raydium.png)](preview/raydium.mp4)

The **Claynosaurz** triceratops fans out its spotted frill and gives a little roar with a burst of clay confetti on pickup. Hats replace its brow horns.

[![Claynosaurz at rest and on pickup](preview/claynosaurz.png)](preview/claynosaurz.mp4)

The **dogwifhat** Shiba tips its pink knit hat and sticks out its tongue on pickup. Choose **None** under Hats to bring back the pink hat.

[![dogwifhat at rest and on pickup](preview/dogwifhat.png)](preview/dogwifhat.mp4)

The **Kumeka Team** mascot wears a three-dot hoodie and striped horns. On pickup it grins and cups its cheeks with both hands. The horns tilt outward to fit hats.

[![Kumeka Team at rest and on pickup](preview/kumeka-team.png)](preview/kumeka-team.mp4)

The **Superteam** bee wears the [Superteam symbol and colours](https://superteam.fun/branding). It spreads its wings, winks and punches the air on pickup. Its antennae tuck away under hats.

[![Superteam at rest and on pickup](preview/superteam.png)](preview/superteam.mp4)

**Okay Bears** takes the former Honey Bear slot in the Solana collection and keeps saved outfits. The bear wears a green basketball jersey and makes an OK sign on pickup. Choose **None** under Hats to wear the signature **OKAY** cap.

[![Okay Bears in the OKAY cap, at rest and on pickup](preview/okay-bears.png)](preview/okay-bears.mp4)

**SMB** (Solana Monkey Business) wears a black hoodie, a hibiscus and a rainbow visor. Choose **None** under Hats or Glasses to restore each signature accessory. SMB folds its arms at rest and tosses a banana once per harvest streak. Saved Banana Scout outfits carry over.

[![SMB at rest and tossing a banana](preview/smb.png)](preview/smb.mp4)

**Meteora** is an axolotl in the Solana collection. It floats above the fields, fans its sunset gills and launches a tiny meteor on pickup.

[![Meteora floating and launching a meteor](preview/meteora.png)](preview/meteora.mp4)

Unlocks are shared by all characters. Outfits are saved separately. Cosmetics leave carrying capacity, movement and orders unchanged.

## Solana Devnet

Open [Waddle Farm](https://waddle.farm/). Use a test wallet that supports Wallet Standard transaction signing on Devnet. Get test SOL from the [Solana faucet](https://faucet.solana.com/). Allow about 0.009 Devnet SOL for your first session, plus funds for any purchases. No mainnet transactions, payouts, USDC or token redemptions are enabled.

1. Choose **Restore my farm** to connect your existing wallet, or **New game** to try the tutorial and deliver four carrots to the first rabbit. Pick **Phantom**, **Jupiter**, **Solflare**, **Backpack** or another detected Wallet Standard provider. Choose **Connect** and approve the transaction in the wallet. A valid session opens the farm directly. Choosing the tutorial never resets an existing farm.
2. Collect crops and fill orders. On the first two farms hire a farmhand at the hat platform for ten minutes (500 or 675 coins) to boost growth speed by 25%. Carrots take 25 seconds (20 with help) and potatoes take 30 (24 with help). Each patch of wheat or grass regrows independently in 25 or 20 seconds respectively. Later field harvests take 25 seconds and apples take 30.
3. **My farm** shows when MagicBlock has confirmed your actions. You can close the tab or choose **Disconnect this tab** and return with the same wallet. Disconnect waits for pending actions, removes the key from this tab and leaves the farm delegated. The key on the ER remains authorized until it expires or is replaced. A new wallet session replaces it.
4. Choose **Save to Solana & sign out** only when you want to commit the farm, revoke the session and end delegation. The next visit requires a new delegation. You can switch devices without doing this.

On mobile, **Open app** opens the game in [Phantom](https://docs.phantom.com/phantom-deeplinks/other-methods/browse), [Solflare](https://docs.solflare.com/solflare/technical/deeplinks/other-methods/browse) or [Backpack](https://docs.backpack.app/deeplinks/other-methods/browse). For [Jupiter Mobile](https://docs.jup.ag/user-docs/manage/mobile/app-features), choose **Copy link**, tap the globe and paste the URL. The public link preserves the tutorial completion flag. Signing requires an account with Solana Devnet and Wallet Standard transaction signing support. If your app only supports mainnet, choose another wallet.

Wallet icons come from the [Jupiter Mobile website](https://jup.ag/mobile/) and the [Solana wallet adapters](https://github.com/anza-xyz/wallet-adapter) for Phantom 0.9.30, Solflare 0.6.34 and Backpack 0.1.14 ([license](public/wallets/LICENSE.txt)).

![First delivery and wallet sign-in](preview/signin.png)

## MagicBlock architecture

Each wallet has **one farm account for all ten zones**, a program-derived address (PDA) based on the wallet's public key. During play, the [Waddle Farm Rust program](program/src/lib.rs) runs on a MagicBlock Ephemeral Rollup (ER). It validates actions and computes their results. Solana Devnet holds the latest committed copy of the farm and the player's Metaplex Core assets. Vercel serves the static game. The [browser client](src/chain.js) talks directly to [both RPC endpoints](#devnet-rpc-configuration), with no application database or backend signer.

**Try it live** with [Restore my farm or New game](#solana-devnet). The demo and localhost simulate the farm economy in the browser. Wardrobe purchases use Solana Devnet in every online mode. Numbers in parentheses below identify [program instructions](program/src/lib.rs).

```mermaid
sequenceDiagram
    participant W as Player wallet
    participant B as Browser
    participant L as Solana Devnet
    participant E as MagicBlock EU
    B->>L: Look up the wallet's farm PDA
    alt New or undelegated farm
        W->>B: Sign setup with the session public key
        B->>L: Initialize or reopen the farm (9)
        L->>E: Delegate the farm account
    else Already delegated
        B->>E: Read the live farm and check the session
        opt Missing or expired session key
            W->>B: Sign a replacement session
            B->>E: Rotate the session key (6)
        end
    end
    loop Gameplay
        B->>E: Send signed actions and expected revision
        E-->>B: Confirm transaction
        B->>E: Read the next farm revision
    end
    opt Claim Loader when Solana lacks the required truck completions
        B->>E: Request a snapshot (13)
        E->>L: Commit the latest state and keep delegation
        B->>L: Verify the checkpoint revision
    end
    opt Save to Solana and sign out
        B->>E: Finish queued actions and request exit (3)
        E->>L: Commit and undelegate
        B->>L: Verify program ownership and the final revision
    end
```

### How a sale works

At Sunny Coop the first customer wants two eggs. Deliver one and the program records a partial order. Deliver the second and it credits **24 coins** once. The browser sends the stall interaction, position, time and expected revision. The [production code](program/src/chapter.rs) checks the visit, consumes the eggs and calculates the payout from the [economy rules](src/economy.json). A repeat submission carrying the old revision fails.

The browser draws movement, camera motion and pickup effects locally. Only interactions need transactions. The [action queue](src/account.js) groups garden actions after 200 ms of inactivity or at ten actions, and flushes pending garden actions before a different operation. A session key signs each transaction, so the player can keep moving without approving every harvest. The client confirms the transaction and reads the next revision from the ER.

### State and authority

| Operation | Signer and execution | What changes |
| --- | --- | --- |
| Open a farm (9) | Owner wallet on Solana | Creates or upgrades the farm PDA, registers a four-hour session and delegates to the EU validator. A new farm starts with one delivery and 16 coins. Tutorial balances are never imported. |
| Rotate session (6) | Owner wallet on the ER | Replaces the previous session key. A tab with a valid key in `sessionStorage` can resume without this instruction. |
| Farm and expand (1, 7, 10–12, 16) | Session key on the ER | Updates crops, orders, travel, land payments, [production](program/src/chapter.rs), helper shifts, [transport](program/src/supply.rs) and [warehouse stock](program/src/warehouse.rs). |
| Load the truck (15) | Session key on the ER | The [truck program logic](program/src/truck.rs) uses the network clock, subtracts accepted goods and records crystals and completed loads. |
| Equip an outfit (14) | Session key on the ER | [Verifies Core proofs](program/src/skins.rs) and saves the selected character and equipment IDs. |
| Buy or claim (5, 18, 19) | Owner wallet on Solana | Checks the price or reward eligibility and mints [Metaplex Core](https://www.metaplex.com/docs/smart-contracts/core/create-asset) assets directly to the wallet. The session key cannot spend the owner's SOL or transfer their NFTs. |

The **leaderboard** is a read-only view. [RPC queries](src/chain.js) fetch live ER farms, delegated Solana snapshots and signed-out Solana farms. The client verifies each farm address and [keeps the highest revision per wallet](src/truck.js) before ranking this week or last week. If a source fails, the result is marked partial.

### Checkpoints and recovery

**An ER confirmation and a Solana checkpoint are separate events.** A sale can already be confirmed on MagicBlock while the Solana snapshot still shows the previous balance. Reconnecting with the same wallet reads the live ER account while the farm remains delegated. Connecting from a new device replaces the old tab's signing key.

| Event | Behavior |
| --- | --- |
| Active play | The browser sends gameplay transactions to MagicBlock. No timer copies progress to Solana. |
| Tab hidden or closed | The browser tries to flush pending garden actions to MagicBlock. Closing the browser can interrupt this work. Unconfirmed actions may be lost. |
| Disconnect this tab | The client waits for the gameplay queue and deletes its local session key. Neither a checkpoint nor an undelegation is sent. |
| Loader claim (13) | [Reward verification](src/truck-reward.js) reads the Solana truck count first. If only the live farm qualifies, it requests a checkpoint and verifies the resulting Solana snapshot before minting. This leaves delegation active. |
| Explicit save and sign-out (3) | **Save to Solana & sign out** drains the queue, clears the session on the ER, commits and undelegates. The client waits for the farm to return to the game program on Solana at the expected revision. |

While the ER is unavailable, the client waits for recovery. The Solana snapshot can be older than the confirmed farm and cannot recover later actions by itself. A four-hour session expiry requires a new signature and leaves delegation in place.

Waddle Farm uses the [MagicBlock SDK](program/Cargo.toml) without a delegated fee payer. The [ten ordinary commits per delegation](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/fees-and-commit-economics) limit still applies to checkpoints. Existing farms at the limit can keep playing and use the explicit save and sign-out action. A new delegation resets the count while session rotation preserves it. Commit charges can reduce the refundable delegation deposit.

### Verify a save

To check the full path with a disposable funded Devnet wallet, follow the [test keypair setup](#build-and-test). These commands use the same test wallet across two processes.

```sh
# Writes to Devnet and spends test SOL. Rotate the key, play and sign out.
node scripts/devnet.mjs --adventure --coop --rotate

# Read the Solana account, check equipped assets and compare both weekly scores.
node scripts/devnet.mjs --verify
```

The [live test](scripts/devnet.mjs) compares the farm records, wardrobe and truck before and after signing out. The second command reads the Solana account without a gameplay session and checks that the game program owns it again. A farm still delegated to MagicBlock must finish signing out before this check can pass.

<details>
<summary>Program addresses, account layout and migrations</summary>

- [Waddle Farm on Solana Devnet](https://explorer.solana.com/address/2s5yq8Yt8ow1G9Wy7wtmH6NeVJoNA1HcJLZDHjTxVnvW?cluster=devnet) uses program ID `2s5yq8Yt8ow1G9Wy7wtmH6NeVJoNA1HcJLZDHjTxVnvW`. The farm program-derived address (PDA) uses seeds `[b"farm", wallet_public_key_bytes]`. The EU validator is `MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e`. The ER RPC is `https://devnet-eu.magicblock.app`.
- The [v3 decoder](src/chain.js) reads 1,190 bytes. The first 486 bytes retain the v2 layout with two 199-byte garden records. Eight 88-byte production records follow. A wallet-signed delegation upgrades v1 and v2 accounts in place. Sign out and reconnect to upgrade a delegated legacy farm.
- The FD1 gardens store 20 relative millisecond timers each. Bytes 174–177 hold the economy tag, land frontier and partial payment. Bytes 178–184 store the checkpoint revision (u32), count (u8) and lifetime truck completions (u16). Eleven helper deadlines occupy bytes 185–224 and 384–387. Migration preserves previous unlocks, backpack levels, pooled coins, historical XP and partial potato orders.
- Wardrobe presets occupy bytes 388–423, followed by the format tag and selected character at 424–427. Saving character 19 or higher converts 18 two-byte WD1 presets to WD2. WD2 packs three ten-bit presets per little-endian 32-bit word for up to 27 characters. Hat and pack use three bits each. Glasses and effects use two bits each. Zero means no preset. [IDs are append-only](src/outfits.js).
- The [Devnet collection](https://explorer.solana.com/address/GYMkSfEC34ZMigYyxpFENhHvjgpP12KATNqjBCGTNw7j?cluster=devnet) holds the cosmetic assets. The UI checks owner, collection and metadata URI on login, opening Wardrobe, refocus and purchase. The 11 accessories have fixed prices and the original treasury. Characters use the [on-chain shop settings](#configuring-skins-on-devnet). Vercel hosts the artwork and metadata.

</details>

**Prototype limits.** Public RPCs can rate-limit reads and wallet support for ER signing varies. Devnet data and mutable metadata are unsuitable for permanent purchases. Valid actions cannot prove human play. Real rewards would require abuse controls, issuance limits, replay protection for claims and independent security review.

![Minting an accessory](preview/wardrobe.png)

### Configuring skins on Devnet

1. Deploy the updated Waddle Farm program to Solana Devnet and verify the upgraded code is available on the MagicBlock validator. The existing Core collection is reused. Wardrobe shows **Store offline** for missing skin settings.
2. Set the public `feeWallet` and per-character rules in [skins.json](skins.json). Use `{"lamports": 500000000}` for 0.5 SOL or `{"lamports": 0, "trucks": 3}` for an earned mint. Every non-starter ID needs exactly one rule. Keep retired IDs 17 and 22 in place with `{"retired": true}`. Their zeroed slots reject new mints and preserve existing NFT metadata and outfit numbering. Local and demo modes use this file for previews before connecting. Checkout reads the current Devnet rules.
3. Preview changes with `node scripts/skins.mjs`. Run `node scripts/skins.mjs --apply` to sign instruction 17 with the Devnet shop admin (default `~/.config/solana/devnet.json`, override with `SKIN_ADMIN_KEYPAIR`). It checks the genesis hash, writes the settings PDA derived from `skins` and verifies the result. Subsequent price or payment-address edits need only this transaction. Keep keys out of the web build.
4. The client reads that PDA. Instruction 18 rejects stale prices, thresholds and payment addresses and atomically transfers the skin price and creates the asset via Core. A wallet signature authorizes checkout. No backend signer, pre-mint inventory or Candy Machine is needed.
5. The truck milestone counts each new daily full-load bonus once, across weeks and sessions. Older scores cannot reconstruct prior completions. If the Solana snapshot already qualifies, the claim skips the checkpoint. Otherwise the connected farm must confirm the milestone on Solana first. If the checkpoint budget is exhausted, save and sign out, then reconnect. The zero-nonce asset PDA is unique per wallet and skin. Eligibility uses the current rule, so keep announced reward thresholds stable to honor skipped claims.
6. Generate artwork and JSON with `node scripts/metadata.mjs --skins` and deploy [public/nft](public/nft) with the site. Keep existing IDs and metadata URLs stable. WD2 now uses all 27 slots. Adding another character needs a storage format extension and shop schema migration. Use durable metadata hosting and review issuance, authorities and asset rights before any Mainnet release.

Instruction 19 buys a pack on Solana in a single transaction. [Pack definitions](src/packs.json) use stable hero numbers and lamport totals shared by the client and the compiled program. Changing a pack requires rebuilding and deploying both. The program checks the pack ID, exact price, treasury and ordered asset addresses. All members must still be paid listings. A failed mint rolls back the entire pack payment and all asset creations. Duplicate prevention is a Wardrobe check, not a limit on transferable NFT ownership.

To test paid and earned Core mints locally, run the following from the repository root. The test validator clones the Core program from Devnet, uses disposable keys and a fixture shop, and submits transactions only to loopback.

```sh
mkdir -p test-results/validator-sbf
(cd program && cargo build-sbf --arch v0 --tools-version v1.57 --sbf-out-dir "$PWD/../test-results/validator-sbf")
node scripts/test-skin-mints.mjs
```

![A rabbit takes a full basket home as the next customer hops up to the stall](preview/queue.png)

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5183/). Move with WASD, arrow keys, a click or a touch drag.

On `localhost`, `127.0.0.1` and `[::1]`, the game automatically creates a simulated test wallet. It needs no extension, SOL or private key. Adventure progress, hires and outfits persist in this browser for the current origin. Different hostnames and ports have separate saves. In **Wardrobe**, preview any item for free. Choose **Connect wallet** to load Devnet inventory and prices, then confirm **Mint** in your wallet to pay with Devnet SOL and receive Core NFTs. This does not open a MagicBlock session or transfer local progress. Only full trucks confirmed on the wallet’s Devnet farm count toward Loader. The shop remembers the public address and provider for the current tab. Tap the address in Wardrobe to disconnect or switch wallets. Old simulated purchases do not count as NFT ownership.

For the regular wallet flow, open [Devnet mode](http://127.0.0.1:5183/?wallet=devnet). Public deployments always use the regular flow.

## Network selection

**Hackathon builds stay on Devnet.** See the [release plan](MAINNET.md). `npm run build`, Vercel, local development and the offline file use [the Devnet profile](src/networks/devnet.json). The Node scripts for wallet tests and shop administration also stay on Devnet. Query parameters cannot change chains. Existing Devnet session, tutorial, wardrobe and local farm keys are preserved.

Vite and Rust read the same public program, MagicBlock validator, shop admin, accessory treasury and NFT metadata settings. Character sales still use the on-chain shop settings. Before opening or restoring a farm the browser checks Solana's full genesis hash and the ER validator identity. Minting checks the Solana cluster again. No additional wallet signature is required for these reads.

The [Mainnet profile](src/networks/mainnet.json) is deliberately incomplete. The explicit Vite mode `mainnet` targets `dist-mainnet/` and uses only `MAINNET_FRONTEND_RPC_URL` for the public RPC override. The Rust feature `mainnet` selects that same profile. Both builds reject missing addresses. Vercel rejects Mainnet mode and the browser blocks a Mainnet build on waddle.farm and Vercel aliases. No Mainnet deployment or administration script is enabled. Never put credentials or private RPC URLs in either profile.

Run `node --test network.test.mjs rpc.test.mjs wallets.test.mjs` to check the network boundaries offline. The Mainnet fixture uses dummy addresses and no external connections. After a normal build, `node scripts/release-playtest.mjs` also tests mismatched RPC responses in Chrome.

### Devnet RPC configuration

Copy [.env.example](.env.example) to `.env.local` if needed. Restart Vite after changing the file.

- `FRONTEND_RPC_URL` is public. Vite embeds it in both web and standalone builds. Set it in Vercel for hosted builds.
- `BACKEND_RPC_URL` is private. The [Node RPC helper](scripts/backend-rpc.mjs) reads it for Devnet tests and shop administration, preferring the process environment over `.env.local`. Keep it out of browser configuration and static deployments.

Each endpoint independently defaults to the public Solana Devnet RPC. Gameplay on the MagicBlock rollup uses its own endpoint.

## Usage and errors

HTTPS builds send aggregate counters to the same-origin `/api/events` endpoint every 30 seconds and when leaving the page. Local HTTP and offline HTML skip reporting. To disable it, turn off **Share usage & errors**. Do Not Track and Global Privacy Control disable it automatically.

Filter Vercel runtime logs for `waddle-farm` under `/api/events`. Each row is an array of event name, internal zone ID and count. See [allowed events](src/events.js) and [zone order](src/economy.json). For example, `["sale",2,3]` counts three Sunny Coop orders, including worker sales. Demo activity is included. Only error categories are reported. The client omits wallet addresses, account IDs, error messages, stacks and referrers. Hosting infrastructure can process ordinary connection metadata.

These counters are untrusted and best effort. They support aggregate diagnostics within the hosting log retention period. They cannot establish unique players, reconstruct individual sessions, determine balances or award prizes.

## Production deployment

The `danger-valley/waddle-farm` project on Vercel tracks `heymike777/waddle-farm` on GitHub. Pushing to `main` triggers the web build in [vercel.json](vercel.json). Check the [production deployments](https://vercel.com/danger-valley/waddle-farm/deployments) for a **Ready** Git deployment with the same commit as `git rev-parse origin/main` after fetching. Then open [Waddle Farm](https://waddle.farm/).

The production domain is [waddle.farm](https://waddle.farm/). Cloudflare hosts DNS. Vercel serves HTTPS and redirects `www.waddle.farm` to the apex domain, preserving paths and queries. Keep both Vercel aliases attached for older Devnet NFT metadata and existing browser sessions. Browser storage keys retain their original prefix for existing saves on the same origin. On a new domain, reconnect the same wallet to restore a confirmed farm. Demo saves and browser settings stay on their original domain.

If a push produces no deployment, check **Settings → Git → Connected Git Repository** in the Vercel project. The local `.vercel/project.json` only identifies the CLI project. To restore a missing Git connection from this checkout, run `npx vercel git connect --project waddle-farm --scope danger-valley` and verify the next push.

## Rendering across farms

The camera uses [zone bounds](src/estate-view.js) to keep both banks visible during crossings. Within each visible zone, [the field renderer](src/field-render.js) projects each part into the camera view, including its height and the reach of its shadow. The centre keeps full geometry. The edges use simpler shapes with the same materials.

The renderer measures active frame intervals over 1.6 seconds. Below 52 FPS it reduces the detail radius, shadow resolution and pixel ratio in two steps. Under load it can reuse a neighbouring farm’s animation for one frame when the camera barely moves. Four consecutive windows at 57 FPS or higher restore one step. Game simulation and account updates run independently of this detail setting.

## Build and test

- Run `node scripts/fps-playtest.mjs --before feb00ba` to compare the current checkout with the version before per-instance culling and adaptive detail in Chrome with mobile emulation. Add `--ios <booted-simulator-UDID>` for Safari in the iOS Simulator. Run one browser at a time, keeping it in the foreground. Omit `--before` to test the current checkout alone. Use `--reverse --out test-results/repeat.json` to check for run-order effects.
- The FPS test builds temporary bundles in memory, opens all ten farms in an isolated demo and compares 13 hired workers and 10 transporters with the same farms running without staff. Each run has four seconds of warm-up and four seven-second samples covering Sunny Coop, the bridge, Milk Creek and the road to Windmill Fields. Reports in `test-results/fps-*.json` include frame intervals, p95 frame time, draw calls and triangle counts including shadow passes. These runs use the host GPU and local gameplay. They do not measure physical phone performance or network latency.

- After building, `node scripts/release-playtest.mjs` checks mobile onboarding, sound controls, the map, unlocking land, all four warehouse entrances and anonymous counters using a mocked HTTPS origin. See [live shift checks](ECONOMY.md#live-browser-check) for the economy test.

- `npm run build` creates the web build and a self-contained `dist/Waddle-Farm.html` for isolated offline playtests. File mode has no wallet or server rewards.
- `node --test *.test.mjs` checks all characters' gaits, backpack motion, queue, payments and outfits.
- `npm test` runs the unit tests, builds the game and tests desktop and touch controls in Google Chrome. The wallet test uses a throwaway key and a simulated Wallet Standard provider with mocked RPC responses. Use `ALL_ISLANDS=1 npm test` to also open each production scene, priced platform and map. Install Chrome locally before running the browser tests.

- Run `cargo test --locked` in `program` for the economy tests. Build with `cargo build-sbf --arch v3 --tools-version v1.57`. Use a v3-capable Solana CLI for deployment. Keep the program keypair and deployment authority outside source control.
- For optional live tests, create a disposable test-only Solana CLI keypair at `program/target/test-keypair.json` and fund it with Devnet SOL. From the project root, `node scripts/devnet.mjs --shop` creates the collection if absent and mints a Sprout Cap if needed. On a fresh wallet, `node scripts/devnet.mjs --rotate` tests delegation, session replacement, harvest, two orders, a bag upgrade and exit. On an existing farm it checks reconnection and exit. Use `node scripts/devnet.mjs --adventure` to earn the land price in Carrot Valley on a test profile, purchase and visit Potato Hills, fill its first two orders, travel back and verify the Solana commit. Add `--coop` to earn any missing coins in Potato Hills, unlock Wheat Fields and Sunny Coop in order, carry wheat to the hens, collect eggs and check the exact payout. Add `--basket` alongside `--adventure --coop` to buy any missing storage levels and verify overflow collection with six full nests. These tests spend test SOL.
- After signing out, run `node scripts/devnet.mjs --verify` to read the test wallet's Solana save, check ownership of equipped Core assets and compare both weekly scores with the leaderboard. This check signs no transactions.
- Regenerate static NFT artwork and metadata with `node scripts/metadata.mjs` using Chrome. Keep the SKU order and integer lamport prices aligned with the program when editing the catalog.

The `preview` directory contains the visual concept, comparison shots and an animation study. With the development server running, use `node record.mjs 4` or `node record.mjs 10` to capture a run with the specified number of carrots under `test-results/`.
