# Adventure economy

[Prices](src/economy.json) apply to the browser test wallet and the Solana program. The [Rust build](program/build.rs) reads the same file. Redeploy both builds after changing a price. All prices are game coins. Weekly Harvest and cosmetic purchases are separate.

## Progression

Walk to the coin platform to open the next zone. Partial deposits persist. All nine plots together cost 45,880 coins.

| Zone | Land | Local staff per ten minutes | Incoming goods |
|---|---:|---|---|
| Carrot Valley | Free | Farmhand 500 | None |
| Potato Hills | 480 | Farmhand 460 | None |
| Wheat Fields | 1,200 | Harvester 300, seller 300 | None |
| Sunny Coop | 1,200 | Feed keeper 300, seller 450 | Wheat |
| Woolly Meadows | 2,400 | Feed keeper 260, seller 390 | None |
| Windmill Fields | 4,000 | Miller 420 | Wheat |
| Milk Creek | 5,400 | Farmhand 600 | Wheat, carrots |
| Honeybread Village | 7,200 | Baker 700 | Flour, eggs, milk |
| Blossom Orchard | 9,000 | Beekeeper 650 | None |
| Harvest Festival | 15,000 | Trader 680 | Carrots, milk, bread, honey |

## Ten-minute hires

Stand on the cap platform to pay once. The timer runs in real time, including menus, paused roles and time away. Each shift expires independently. Each receiving depot supports two transporters at 260 coins per shift each. Both carts share capacity upgrades and finish existing shipments after expiry. Only surplus can be loaded. A full destination keeps the excess in transit until there is room. Each helper has a separate basket.

Run `node scripts/economy.mjs` to simulate each zone independently. The manual columns (`base`, `max`) show coins per minute. All crew results cover one uninterrupted ten-minute shift at 60 simulation steps per second, starting with ripe crops and no player interference, network delays or incoming shipments.

The main run starts with 100 units of each imported ingredient and base production buildings. `gross` counts paid orders, `wages` covers the whole local crew and `net` subtracts those wages. `breakEven` is the first second when sales cover wages. For importing zones, `starterGross` starts with 20 units of each ingredient and `emptyGross` with none. For the pens, `maxNet` includes all permanent improvements.

For example, the Carrot Valley farmhand sells 250 carrots for 1,000 coins, recovers the 500-coin hire in 4m 53s and leaves 500 coins. An active transporter can divert part of that harvest to storage. The estimates exclude the costs of buildings, producing inputs and delivery. Summing zones would count some goods twice.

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
