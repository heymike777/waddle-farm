# Adventure economy

[Prices](src/economy.json) apply to the browser test wallet and the Solana program. The [Rust build](program/build.rs) reads the same file. Redeploy both builds after changing a price. All prices are game coins. Weekly Harvest and cosmetic purchases are separate.

## Progression

Run `node scripts/economy.mjs` to reproduce the estimates. Each zone starts with ripe plants and empty stock. The simulation runs ten minutes of continuous play with one farmer, then repeats with all permanent improvements installed. The two income columns show coins per minute, rounded. The last column estimates time to the next unlock if you only play that starting zone and spend nothing else. The nine plots together cost 56,180.

| Zone | Land | Starter | Upgraded | Minutes to next |
|---|---:|---:|---:|---:|
| Carrot Valley | Free | 176 | 176 | 2.7 |
| Potato Hills | 480 | 221 | 226 | 5.4 |
| Sunny Coop | 1,200 | 154 | 400 | 15.6 |
| Woolly Meadows | 2,400 | 186 | 972 | 21.5 |
| Windmill Fields | 4,000 | 281 | 557 | 19.2 |
| Milk Creek | 5,400 | 300 | 473 | 24.0 |
| Honeybread Village | 7,200 | 454 | 616 | 19.8 |
| Blossom Orchard | 9,000 | 246 | 1,225 | 46.7 |
| Golden Acres | 11,500 | 544 | 544 | 27.6 |
| Harvest Festival | 15,000 | 729 | 1,138 | — |

The farmer walks at 4.5 tiles per second and stops for 450 ms per station interaction. The simulation uses the local wallet, production rules, pen routes and order queues. It rotates the four Festival stalls in order. It excludes network latency, missed taps, route discovery, upgrade costs and the time spent buying upgrades. These are sample strategies. For example, the orchard route takes about 9.4 minutes to earn 11,500 once all hives are installed. Building all six first costs 1,800. Under the same assumptions, earning that cost at the starter rate and then saving for Golden Acres takes about 17 minutes.

## Ten-minute hires

Stand on the cap platform to pay once. The timer runs in real time, including menus, paused roles and time away. Each role expires independently. Return or tap the platform after expiry to buy another shift. No automatic renewal. Outside Golden Acres, helpers use separate baskets and keep cargo for their next shift. A sale pays only once even if two characters contribute.

| Zone | Roles and prices | Gross | Total wages | Net | Break-even |
|---|---|---:|---:|---:|---:|
| Carrot Valley | Beaver 300 | 968 | 300 | 668 | 3m 11s |
| Potato Hills | Beaver 460 | 1,452 | 460 | 992 | 3m 11s |
| Sunny Coop | Feed keeper 300, seller 450 | 2,328 | 750 | 1,578 | 3m 18s |
| Woolly Meadows | Feed keeper 260, seller 390 | 1,971 | 650 | 1,321 | 3m 25s |
| Windmill Fields | Miller 420 | 1,080 | 420 | 660 | 4m 15s |
| Milk Creek | Farmhand 600 | 2,676 | 600 | 2,076 | 2m 29s |
| Honeybread Village | Baker 700 | 3,530 | 700 | 2,830 | 2m 17s |
| Blossom Orchard | Beekeeper 650 | 2,304 | 650 | 1,654 | 2m 52s |
| Golden Acres | Five roles at 300 each | 4,896 | 1,500 | 3,396 | 2m 56s |
| Harvest Festival | Trader 680 | 6,492 | 680 | 5,812 | 1m 17s |

Each row simulates one full shift on a starter farm with the listed team working alone in the open zone. Break-even is the first sale that covers the total wages. The two pen teams net 3,246 and 4,669 respectively with permanent improvements. A feed keeper alone supplies the trough. A seller alone needs stock. Combining manual and worker income from these tables would count shared crops and orders twice. The game must keep running for workers to walk. Golden Acres can settle up to eight missed production cycles on travel while contracts remain active.

## Permanent improvements

Each coop starts with two hens and three nests. Sunny Coop, Milk Creek, Honeybread Village and Golden Acres share the same coop prices. Each dairy starts with one cow. Milk Creek, Honeybread Village and Harvest Festival share the same dairy prices. Purchases apply only to the local facility. Pending orders and prepaid batches survive upgrades.

Each number is the price of one level. Levels are purchased in order on the matching platform.

| Area | Prices |
|---|---|
| Backpack | 10 per product at the start, then five more per product at each level · 20 / 40 / 80 / 160 / 320 / 640 / 1,280 / 2,560 |
| Each coop | Hen 60 / 160 / 320 · Faster feeding 120 / 300 · Three nests 80 · Big basket 240 |
| Woolly Meadows | Sheep 90 / 180 / 320 / 520 / 800 · Pasture 180 / 440 · Shears 160 / 400 · More shelves 80 · Big basket 240 |
| Windmill Fields | Second mill 480 · Double wheat 720 |
| Each dairy | Barn 280 / 650 · Milking 320 / 720 · Second cow 950 |
| Honeybread Village | Oven 450 / 950 · Double wheat 1,100 |
| Blossom Orchard | Six hives at 300 each |
| Harvest Festival | Vegetables 200 / 450 · Dairy 650 / 1,500 · Bakery 850 / 1,900 · Honey 750 / 1,700 |

Eight upgrades cost 5,100 coins together. Every purchase raises the limit for each product at once. The limit follows the player across all Adventure zones. Identical goods can supply compatible recipes or orders elsewhere. Grass and wheat remain distinct. The timer bytes in a stock record never represent carried goods.

Each worker basket and station has separate storage. When a batch exceeds free space, the remaining output stays at its source. Existing saves keep their purchased levels and excess goods. Use or sell the excess before gathering more of that product.

## Order payouts

Garden buyers pay 4 per carrot and 6 per potato. Other standard orders use 12 per egg, 9 per wool, 24 per flour or milk, 4 per carrot, 12 per apple and 36 per honey. Honeybread Village pays 120 for bread, 170 for a croissant, 200 for a cupcake and 320 for a cake. Blossom Orchard adds 60 per completed order. Golden Acres pays triple the standard order value, including 180 per bread.

Festival unit prices are 24 for carrots, 32 for milk, 150 for bread and 24 for honey. Each level adds 25% of base stall pay. Every tenth order at each stall asks for four items and pays twice the per-item rate. Each increase in the lowest completed order count across the four stalls pays another 300 coins, regardless of order. This bonus is flat.

## Existing farms

Previously purchased helpers receive one free shift on the first saved action. Earned coins, stars, purchased plots, stock and permanent levels carry over. Existing deposits use the lower of the new and old price. Enough credit immediately opens the next plot and refunds any excess once. A more expensive plot gets extra credit so the outstanding balance stays the same. A fresh plot uses the new price.
