# Waddle Farm • One growing farm

## Supply routes

Follow the lane west through Carrot Valley, Potato Hills, Wheat Fields, Sunny Coop and Woolly Meadows. Cross the creek to Windmill Fields. The return lane runs east through Milk Creek, Honeybread Village, Blossom Orchard and Harvest Festival. Each new pair of zones opens a shortcut across the creek. Purchased zones also support fast travel via Adventure.

Walk over crops to gather them. Carry six wheat from Wheat Fields to the mill in Windmill Fields, then pick up two sacks after ten seconds. Take wheat to Sunny Coop for eggs. Bring two wheat and one carrot to Milk Creek for milk. Harvest Festival accepts deliveries from other zones.

Walk up to the brick oven in Honeybread Village or tap its sign. Choose any recipe, even if the customer wants something else. Use −, + or Max to set the quantity. Tap Bake to start, then choose another recipe and tap Add to queue. Each of the four slots holds one batch, with its own ingredients paid up front and its own speed. Tap Done to leave. The oven starts each batch as soon as the previous one finishes. Collect a whole batch to free its slot. You can visit other farms, close the game and come back to collect. Any items that do not fit in the bag stay at the oven. The hired baker waits until you collect your batch.

The four warehouse entrances are three unlocks apart. Each opens the same aisle, with one shelf per product. **Store** moves as much of the selected product as fits from the bag to the shelf. **Take** moves it back. The separate **at farms** count shows unused deliveries. Once the shelf is empty, the blue pad changes to **Recall** to retrieve those deliveries. Goods in transit and ingredients already in production stay with their respective workers and stations.

The highest storage tier from a previous save applies to all products. **Share stock** lets couriers use the entire shelf. **Keep 10** reserves ten of each product and **Keep all** stops new pickups. Saves with different rules show **Mixed rules** and keep each previous reserve until the first manual switch to **Keep all**. The purple pad previews the next rule. Step off and back on to change it again.

Hire a **Transporter** in the receiving zone to move goods from source depots. Step off and return to **Transporter +1** to hire a second beaver. The depot shows both timers and loads. Hire local staff if you also want automated production. A Wheat Fields harvester fills the depot. Pen and workshop staff also supply active routes and fill reserves.

Carrot Valley and Potato Hills farmhands serve customers first. After completing a sale, a farmhand may take one basket to the warehouse if a hired transporter needs that crop. **Keep all** or a reserve by itself never sends a garden hand to storage. If the route expires or the loading point is blocked, the farmhand brings the crop to the stall. Timed workers operate while the game runs. The current cart load and arrival time survive reloads.

Each cart checks how many batches the depot, the other cart and the local worker can supply. Milk Creek prioritizes wheat and carrots in a 2 to 1 ratio. Honeybread Village follows the current pastry recipe and can collect other ingredients when the requested ones are unavailable or full. Harvest Festival accounts for larger orders at individual stalls. Incoming goods reserve shelf space for the other cart. Each trip carries a single product.

## Integration plan

- [x] Connect all ten existing Adventure zones with a walkable lane. Open each new stretch at its [listed price](ECONOMY.md) on the western platform. Save partial deposits and keep the player in place on purchase. All three goals award stars and XP independently. Map shortcuts only visit purchased land. Render adjacent sections on demand.
- [x] Give the farm one coin balance and one overall player level. Preserve earlier order histories, helpers, partial baskets, earnings and bag upgrades. Keep Weekly Harvest practice and cosmetic ownership separate.
- [x] Give carrots and potatoes separate gardens, buyers and counters. Give each product its own capacity across zones, accept partial deliveries and support paid bag and local farmhand platforms.
- [x] Keep previously started timers running. Let the coop fill its nests, crops regrow, production jobs mature and the Wheat Fields crew work within their ten-minute contracts.
- [x] Mow grass by walking through it, feed sheep, pick up wool from the shelves or basket and sell it at the teal stall.
- [x] Add paid storage tiers for eggs and wool, a second dairy cow and shared depot and cart upgrades. Keep feed in the trough when output storage fills.
- [x] Use walking for harvests, station input and pickup, sales and priced construction platforms in every zone. Keep all task shortcuts off the bottom of the screen.
- [x] Show the same backpack in every Adventure zone. The counter shows exact quantities and the stack includes each carried product, grouping eggs and wool into trays and bundles.
- [x] Simulate ten minutes per zone and share land prices, upgrade tiers and paid shifts between local play and Devnet.
- [ ] Compare estimates against live sessions, including route discovery and actual transaction delays, before adding ranked rewards.

| Zone | First star | Two more stars |
| --- | --- | --- |
| Carrot Valley | 50 carrots | Farmhand and bag upgrade · 20 customers |
| Potato Hills | 20 potato orders | 50 potatoes · Farmhand and 9 orders |
| Wheat Fields | 60 orders | Both workers · 100 wheat |
| Sunny Coop | 40 eggs | 5 hens · 30 customers |
| Woolly Meadows | 60 wool | 8 sheep · Max pasture |
| Windmill Fields | 50 flour | Second mill · 200 wheat processed |
| Milk Creek | 25 milk orders | 80 milk · Max barn and milking speed |
| Honeybread Village | 40 pastries | Four recipes · 10 cakes |
| Blossom Orchard | 60 honey | 6 hives · All three prime sites occupied |
| Harvest Festival | 100 orders | 10 special orders · Upgrade all four stalls |


Each star grants 250 global XP. Weekly Harvest ranks crystals earned by loading the daily truck from the Adventure backpack. Previous local practice scores are separate.
