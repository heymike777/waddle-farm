# Adventure economy

[Prices](src/economy.json) apply to the browser test wallet and the Solana program. The [Rust build](program/build.rs) reads the same file. Redeploy both builds after changing a price. All prices are game coins. Weekly Harvest and cosmetic purchases are separate.

## Progression

Walk to the coin platform to open the next zone. Partial deposits persist. All nine plots together cost 45,880 coins.

| Zone | Land | Local staff per ten minutes | Incoming goods |
|---|---:|---|---|
| Carrot Valley | Free | Farmhand 500 | None |
| Potato Hills | 480 | Farmhand 675 | None |
| Wheat Fields | 1,200 | Harvester 350, seller 320 | None |
| Sunny Coop | 1,200 | Feed keeper 230, seller 320 | Wheat |
| Woolly Meadows | 2,400 | Feed keeper 360, seller 520 | None |
| Windmill Fields | 4,000 | Miller 190 | Wheat |
| Milk Creek | 5,400 | Farmhand 420 | Wheat, carrots |
| Honeybread Village | 7,200 | Baker 240 | Flour, eggs, milk |
| Blossom Orchard | 9,000 | Beekeeper 1,000 | None |
| Harvest Festival | 15,000 | Trader 230 | Carrots, milk, bread, honey |

## Ten-minute hires

Stand on the cap platform to pay once. The timer runs in real time, including menus, paused roles and time away. Each shift expires independently. Each receiving depot supports two transporters at 60 coins per shift each. Both carts share capacity upgrades and finish existing shipments after expiry. Only surplus can be loaded. A full destination keeps the excess in transit until there is room. Each helper has a separate basket.

### Linked production

Run `node scripts/economy.mjs --check` to simulate one and two transporters at every receiving zone. The target payroll is 40–50% of customer revenue for a full ten-minute shift. Hires still have fixed prices. Actual returns depend on equipment, saved stock, player activity and connection speed.

Run `node scripts/economy.mjs --extra=9 --check` for one transporter per receiving zone plus a second at Harvest Festival. Pass comma-separated zone IDs to compare other routes (2 coop, 4 mill, 5 dairy, 6 bakery, 9 festival).

| Transporters across all ten zones | Sales | Payroll including freight | Net | Payroll share |
|---|---:|---:|---:|---:|
| One per receiving zone | 12,019 | 5,655 | 6,364 | 47.1% |
| Second at Harvest Festival only | 14,203 | 5,715 | 8,488 | 40.2% |
| Two per receiving zone | 13,859 | 5,955 | 7,904 | 43.0% |

For each destination, hire its local crew and recursively hire every supplier once. Start with ripe crops, empty shelves, base buildings, 20 spaces per ingredient and five items per cart. Use shared stock, 60 steps per second, no player intervention and no network delay. The model uses the game's workers, cart loads, journey times, stop delays and local wallet. It approximates loading at the pickup point without plotting the cart through the scene.

- Revenue includes completed orders at all stalls in the chain. Goods used in recipes, sitting on shelves or in transit earn nothing.
- The cost of raw materials is the payroll to grow, process and deliver them. Charging their retail price as well would double-count the inputs. Forgone sales already reduce stall revenue. One-time purchases are excluded.
- Each row is an independent run. Use the all-farms run for the shared estate. Adding rows would pay and credit the same wheat farm several times.
- Workers set aside a starter load of wheat or a batch of three processed goods per active destination. Goods at the receiving depot and goods in transit count toward that target. The warehouse reserve still applies.
- When carts compete for a pickup, destinations holding more than one starter cart of that product wait behind those running low. The count includes the depot, the production worker and the other cart's incoming load. Within each group, the cart that returned first gets priority.
- With both dairy carts hired, the second waits for a missing ingredient when other routes are competing for it and the dairy already has a surplus of the other ingredient.

For example, Honeybread Village needs flour, eggs and milk. The mill, coop and dairy share Wheat Fields. Milk also needs carrots. The local baker costs 240, the five supplier crews cost 2,330 and four single transporters cost 240. Total payroll is 2,810.

Run `node scripts/economy.mjs --isolated` for the older processing benchmark. It starts with up to 100 of each input without paying suppliers. Manual columns show coins per minute and crew columns cover ten minutes. Use it to compare capacity.

## Permanent improvements

| Area | Prices |
|---|---|
| Backpack | 10 per product at the start, then five more per product at each level · 20 / 40 / 80 / 160 / 320 / 640 / 1,280 / 2,560 |
| Depot | 20 per product initially · 50 for 180 · 100 for 480 |
| Cart | 5 per trip initially · 10 for 320 · 20 for 760 |
| Sunny Coop | Hen 60 / 160 / 320 · Faster feeding 120 / 300 · Three nests 80 · Big basket 240 |
| Woolly Meadows | Sheep 90 / 180 / 320 / 520 / 800 · Pasture 180 / 440 · Shears 160 / 400 · More shelves 80 · Big basket 240 |
| Windmill Fields | Second mill 480 |
| Milk Creek | Barn 280 / 650 · Milking 320 / 720 · Second cow 950 |
| Honeybread Village | Oven 450 / 950 |
| Blossom Orchard | Six hives at 300 each |
| Harvest Festival | Vegetables 200 / 450 · Dairy 650 / 1,500 · Bakery 850 / 1,900 · Honey 750 / 1,700 |

Eight upgrades cost 5,100 coins together. Every purchase raises the limit for each product at once. The limit follows the player across all Adventure zones. Identical goods can supply compatible recipes or orders elsewhere. Grass and wheat remain distinct. The timer bytes in a stock record never represent carried goods.

Each worker basket and station has separate storage. When a batch exceeds free space, the remaining output stays at its source. Existing saves keep their purchased levels and excess goods. Use or sell the excess before gathering more of that product.

## Order payouts

Garden buyers pay 4 per carrot and 6 per potato. Other standard orders use 12 per egg, 9 per wool, 24 per flour or milk, 4 per carrot, 12 per apple and 36 per honey. Honeybread Village pays 120 for bread, 170 for a croissant, 200 for a cupcake and 320 for a cake. Blossom Orchard adds 60 per completed order. Wheat Fields pays 4 per unit of wheat.

Festival unit prices are 24 for carrots, 32 for milk, 150 for bread and 24 for honey. Each level adds 25% of base stall pay. Every tenth order at each stall asks for four items and pays twice the per-item rate. Each increase in the lowest completed order count across the four stalls pays another 300 coins, regardless of order. This bonus is flat.

## Existing farms

Saves with Sunny Coop already open also receive Wheat Fields. Existing land IDs keep their original meaning except for Golden Acres, which becomes Wheat Fields. Refund any partial deposit on Golden Acres once. Preserve current orders where possible and return partial deliveries on retired orders to inventory. Use the highest purchased level of each retired coop or dairy improvement at the remaining site. A previously purchased double wheat upgrade applies to Wheat Fields.

### Live browser check

One unattended 600-second Chrome run in the actual game on a 390 × 844 touch viewport, using a local test save. All ten areas were unlocked, with base buildings, empty stores, ripe fields, all local roles and one transporter per receiving zone. The player stayed in Carrot Valley. The figures below are stall receipts in coins. Each column counts wages once, including transport at the destination.

| Zone | Orders | Stall receipts | Payroll |
|---|---:|---:|---:|
| Carrot Valley | 56 | 836 | 500 |
| Potato Hills | 64 | 1,434 | 675 |
| Wheat Fields | 13 | 256 | 670 |
| Sunny Coop | 55 | 1,968 | 610 |
| Woolly Meadows | 55 | 1,971 | 880 |
| Windmill Fields | 0 | 0 | 250 |
| Milk Creek | 6 | 432 | 480 |
| Honeybread Village | 5 | 930 | 300 |
| Blossom Orchard | 8 | 1,500 | 1,000 |
| Harvest Festival | 28 | 3,400 | 290 |
| **Shared farm** | **290** | **12,727** | **5,655** |

The shared farm kept **7,072 coins** after payroll (44.4% of receipts went to staff). The comparable simulation predicts 47.1%. No price changes were made. A single run does not establish a guaranteed income rate.

The mill recorded zero local sales while the bakery completed five orders requiring flour. Wheat, flour, milk and other inputs earn their value downstream. In a separate two-minute check with only the wheat crew and the mill chain, the mill received 20 wheat and earned 120 coins from two flour orders. Judge upstream workers by both shipments and local receipts.

To repeat, build the game and run `node scripts/shift-playtest.mjs` for the whole farm or `node scripts/shift-playtest.mjs --mill` for the short check. The harness provisions the starting crews in an isolated browser, accounts for their cost at the end and tracks actual game saves. It does not speed up the game, submit wallet transactions or model RPC latency.
