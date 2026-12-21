use super::{check, near, BorshDeserialize, BorshSerialize, ProgramResult, INVALID};

pub const SIZE: usize = 88;
pub const LENGTH: usize = super::PROFILE_SIZE + 8 * SIZE;
const FIELD_SECONDS: u32 = 25;
// Two grass plots per pasture level. Keep in sync with pastureRows in src/coop.js.
const PASTURE: [(i16, i16); 4] = [
    (-5060, -3320),
    (-4240, -3320),
    (-5060, -4150),
    (-4240, -4150),
];
const GRAIN: usize = 0;
const ROOT: usize = 1;
const EGG: usize = 2;
const WOOL: usize = 3;
const FLOUR: usize = 4;
const MILK: usize = 5;
const BREAD: usize = 6;
const CAKE: usize = 9;
const APPLE: usize = 10;
const HONEY: usize = 11;
use super::economy::{
    FESTIVAL_PRICES, ORDER_BONUS, ORDER_MULTIPLIER, PRICES, ROUND_BONUS, SHIFT, UPGRADES,
};
pub const ROLES: [(u8, usize, usize); 9] = [
    (2, 2, 0),
    (2, 3, 1),
    (3, 3, 2),
    (3, 4, 3),
    (8, 0, 4),
    (8, 1, 5),
    (8, 2, 6),
    (8, 3, 7),
    (8, 4, 8),
];
pub(super) const DAIRY: [u8; 2] = [2, 1];
pub(super) const RECIPES: [[u8; 3]; 4] = [[2, 0, 0], [2, 1, 0], [1, 1, 1], [3, 2, 2]];
use super::economy::{COWS, HELPERS, HENS, SITES};
#[path = "facilities.rs"]
mod facilities;
fn build_site(zone: u8, k: usize) -> Option<(i16, i16)> {
    SITES.get(zone as usize)?.get(k).map(|p| (p[0], p[1]))
}
// Slot zero is the field cooldown. The other slots hold parallel production jobs.
#[derive(BorshDeserialize, BorshSerialize, Default, Clone, Debug, PartialEq)]
pub struct Stage {
    pub coins: u32,
    pub sales: u32,
    pub units: u32,
    pub extra: u32,
    pub xp: u32,
    pub stock: [u8; 12],
    pub upgrades: [u8; 6],
    pub ready: [u32; 5],
    pub jobs: [u8; 4],
    pub delivered: [u8; 3],
    pub stalls: [u16; 4],
    pub position: (i16, i16),
    pub last: i64,
    pub site: u8,
    pub stars: u8,
    pub flags: u8,
    // Derived from the profile. Keep the 88-byte on-chain stage layout.
    #[borsh(skip)]
    pub bag: u8,
    #[borsh(skip)]
    pub double_wheat: bool,
    #[borsh(skip)]
    pub outside: [u8; 12],
    // Loaded from the reserved FD1 bytes for the zone being processed.
    #[borsh(skip)]
    pub annex: [u8; 4],
    #[borsh(skip)]
    pub assistant: [u8; 14],
}
pub fn range(i: u8) -> std::ops::Range<usize> {
    let offset = super::PROFILE_SIZE + (usize::from(i) - 2) * SIZE;
    offset..offset + SIZE
}
impl Stage {
    pub fn goals(&self, i: u8) -> [bool; 3] {
        let u = self.upgrades;
        match i {
            2 => [self.units >= 40, u[0] >= 3, self.sales >= 30],
            3 => [self.units >= 60, u[0] >= 5, u[1] >= 2],
            4 => [self.units >= 50, u[0] > 0, self.extra >= 200],
            5 => [self.sales >= 25, self.units >= 80, u[0] >= 2 && u[1] >= 2],
            6 => [self.units >= 40, self.flags & 15 == 15, self.extra >= 10],
            7 => [
                self.units >= 60,
                self.site.count_ones() >= 6,
                self.site & 0b100101 == 0b100101,
            ],
            8 => [self.sales >= 60, u[0] > 0 && u[4] > 0, self.units >= 100],
            9 => [
                self.sales >= 100,
                self.extra >= 10,
                u[..4].iter().all(|v| *v >= 2),
            ],
            _ => [false; 3],
        }
    }
    fn room(&self, id: usize) -> u8 {
        super::capacity(self.bag)
            .saturating_sub(self.stock[id])
            .saturating_sub(self.outside[id])
    }
    fn add(&mut self, k: usize, n: u8) -> ProgramResult {
        self.stock[k] = self.stock[k].checked_add(n).ok_or(INVALID)?;
        Ok(())
    }
    fn take(&mut self, k: usize, n: u8) -> ProgramResult {
        self.stock[k] = self.stock[k].checked_sub(n).ok_or(INVALID)?;
        Ok(())
    }
    fn buy(&mut self, i: u8, k: usize) -> ProgramResult {
        check(k < 8)?;
        let price = *UPGRADES
            .get(usize::from(i))
            .and_then(|zone| zone.get(k))
            .and_then(|levels| levels.get(usize::from(self.level(k))))
            .ok_or(INVALID)?;
        if i == 7 {
            check(self.site & (1 << k) == 0)?;
            self.site |= 1 << k;
        }
        self.coins = self.coins.checked_sub(price).ok_or(INVALID)?;
        if k < 6 {
            self.upgrades[k] += 1;
        } else {
            self.annex[3] += 1 << ((k - 6) * 4);
        }
        if i == 8 && k < 5 {
            self.flags |= 1 << k;
        }
        Ok(())
    }
    pub(super) fn order(&self, i: u8, k: usize) -> [(usize, u8); 3] {
        let empty = (0, 0);
        let q = 2 + (self.sales % 3) as u8;
        match i {
            2 => [(EGG, q), empty, empty],
            3 => [(WOOL, q + 1), empty, empty],
            4 => [(FLOUR, 2 + (self.sales % 2) as u8), empty, empty],
            5 => [(MILK, q), empty, empty],
            6 => [(BREAD + (self.sales % 4) as usize, 1), empty, empty],
            7 => [(HONEY, q), (APPLE, 2), empty],
            8 => [(GRAIN, q + 2), empty, empty],
            9 => [
                (
                    [ROOT, MILK, BREAD, HONEY][k],
                    if self.stalls[k] % 10 == 9 { 4 } else { 2 },
                ),
                empty,
                empty,
            ],
            _ => [empty; 3],
        }
    }
    pub(super) fn ship(&mut self, i: u8, k: usize) -> ProgramResult {
        check(k == 0 || (i == 9 && k < 4))?;
        let order = self.order(i, k);
        let mut any = false;
        let mut done = true;
        let mut value = 0u32;
        for (j, &(kind, amount)) in order.iter().enumerate() {
            let n = self.stock[kind].min(amount.checked_sub(self.delivered[j]).ok_or(INVALID)?);
            self.take(kind, n)?;
            self.delivered[j] += n;
            any |= n > 0;
            done &= self.delivered[j] == amount;
            value = value
                .checked_add(
                    (if i == 9 {
                        FESTIVAL_PRICES[k]
                    } else {
                        PRICES[kind]
                    })
                    .checked_mul(u32::from(amount))
                    .ok_or(INVALID)?,
                )
                .ok_or(INVALID)?;
        }
        // Independent festival queues accept complete deliveries only.
        check(any && (done || i != 9))?;
        if !done {
            return Ok(());
        }
        self.delivered = [0; 3];
        self.sales = self.sales.checked_add(1).ok_or(INVALID)?;
        let (kind, n) = order[0];
        if kind != ROOT {
            self.units = self.units.checked_add(n.into()).ok_or(INVALID)?;
        }
        let round = i == 9
            && self
                .stalls
                .iter()
                .enumerate()
                .all(|(j, &v)| j == k || v > self.stalls[k]);
        if i == 9 {
            self.stalls[k] = self.stalls[k].checked_add(1).ok_or(INVALID)?;
            if self.stalls[k].is_multiple_of(10) {
                self.extra += 1;
                value = value.checked_mul(2).ok_or(INVALID)?;
            }
            value = value
                .checked_add(
                    value
                        .checked_mul(u32::from(self.upgrades[k]))
                        .ok_or(INVALID)?
                        / 4,
                )
                .ok_or(INVALID)?;
        }
        value = value
            .checked_mul(ORDER_MULTIPLIER[i as usize])
            .and_then(|v| v.checked_add(ORDER_BONUS[i as usize]))
            .and_then(|v| v.checked_add(if round { ROUND_BONUS } else { 0 }))
            .ok_or(INVALID)?;
        self.coins = self.coins.checked_add(value).ok_or(INVALID)?;
        self.xp = self.xp.checked_add(10 + value / 2).ok_or(INVALID)?;
        Ok(())
    }
    // Windmill Fields only. Reuse idle hen/cow slots for waiting and
    // finished sacks. Preserve the batch and deadline of older saves.
    fn mill(&mut self, t: u32, upgrading: bool) -> ProgramResult {
        let rate = 1 + self.upgrades[0];
        let mut queue = self.jobs[0];
        let mut batch = self.jobs[1] & 15;
        let mut ready = self.jobs[2];
        let mut next = self.ready[2];
        if batch != 0 && t >= next {
            let elapsed = t - next;
            let finished = u32::from(queue).min(elapsed / 5 * u32::from(rate)) as u8;
            ready = ready
                .checked_add(batch)
                .and_then(|n| n.checked_add(finished))
                .ok_or(INVALID)?;
            queue -= finished;
            batch = queue.min(rate);
            queue -= batch;
            next = if batch > 0 {
                t.checked_add(5 - elapsed % 5).ok_or(INVALID)?
            } else {
                0
            };
        }
        // Settle at the old speed before adding a mill. Only visits transfer goods.
        if !upgrading {
            let pickup = ready.min(self.room(FLOUR));
            let room = (255u8 - (ready - pickup))
                .checked_sub(queue)
                .and_then(|n| n.checked_sub(batch))
                .ok_or(INVALID)?;
            let load = room.min(self.stock[GRAIN] / 3);
            check(load > 0 || pickup > 0)?;
            self.add(FLOUR, pickup)?;
            self.extra = self
                .extra
                .checked_add(u32::from(pickup) * 3)
                .ok_or(INVALID)?;
            ready -= pickup;
            self.take(GRAIN, load * 3)?;
            queue += load;
            if batch == 0 && queue > 0 {
                batch = queue.min(rate);
                queue -= batch;
                next = t.checked_add(5).ok_or(INVALID)?;
            }
        }
        self.jobs[0] = queue;
        self.jobs[1] = if batch > 0 { 0x40 | batch } else { 0 };
        self.jobs[2] = ready;
        self.ready[2] = next;
        Ok(())
    }
    fn produce(&mut self, i: u8, op: u8, k: usize, t: u32) -> ProgramResult {
        let slot = match op {
            1 => 1,
            2 => 2,
            3 => 3,
            4 | 5 => 4,
            _ => return Err(INVALID),
        };
        if self.jobs[slot - 1] != 0 {
            if i == 6 && op == 4 {
                check(k == 0)?;
            }
            check(t >= self.ready[slot])?;
            let job = self.jobs[slot - 1];
            check((op == 5) == (usize::from(job >> 4) == HONEY))?;
            let product = usize::from(job >> 4);
            check(product < 12)?;
            // Honeybread's retired hen and mill bytes store the uncollected
            // quantity and seconds per item. ready[4] is the first unclaimed
            // finish time, so travel and partial pickups never reset the clock.
            let queued = i == 6 && op == 4 && self.jobs[0] > 0;
            let available = if queued {
                check(self.jobs[1] > 0)?;
                let elapsed = (t - self.ready[4]) / u32::from(self.jobs[1]);
                u32::from(self.jobs[0]).min(elapsed.saturating_add(1)) as u8
            } else {
                job & 15
            };
            let n = available.min(self.room(product));
            check(n > 0)?;
            self.add(product, n)?;
            if queued {
                self.jobs[0] -= n;
                if self.jobs[0] == 0 {
                    self.jobs[1] = 0;
                    self.jobs[3] = 0;
                    self.ready[4] = 0;
                } else {
                    self.ready[4] = self.ready[4]
                        .checked_add(u32::from(n) * u32::from(self.jobs[1]))
                        .ok_or(INVALID)?;
                }
            } else {
                self.jobs[slot - 1] = if n == job & 15 { 0 } else { job - n };
            }
            if i == 6 && op == 4 {
                let recipe = (job >> 4) as usize - BREAD;
                self.flags |= 1 << recipe;
                if (job >> 4) as usize == CAKE {
                    self.extra = self.extra.checked_add(u32::from(n)).ok_or(INVALID)?;
                }
            }
            return Ok(());
        }
        let u = self.upgrades;
        let (item, count, seconds) = match op {
            2 if matches!(i, 6 | 8 | 9) => {
                self.take(GRAIN, 6)?;
                (FLOUR, 2, 5)
            }
            3 if i == 5 || i == 6 || i == 9 => {
                self.take(GRAIN, DAIRY[0])?;
                if i == 5 {
                    self.take(ROOT, DAIRY[1])?;
                }
                (
                    MILK,
                    3 + self.level(COWS[i as usize] as usize)
                        + 3 * self.level(COWS[i as usize] as usize + 2),
                    7 - u32::from(self.level(COWS[i as usize] as usize + 1)),
                )
            }
            4 if i == 6 || ((i == 8 || i == 9) && k == 0) => {
                // Low two bits select the pastry. Zero quantity preserves the
                // original single-item instructions used by older clients and helpers.
                let recipe = k & 3;
                let quantity = (k >> 2) as u8;
                let n = quantity.max(1);
                let [f, m, e] = RECIPES[recipe];
                self.take(FLOUR, f * n)?;
                self.take(MILK, m * n)?;
                self.take(EGG, e * n)?;
                let seconds = 5 + recipe as u32 - if i == 6 { u32::from(u[0]) } else { 0 };
                if quantity > 0 {
                    self.jobs[0] = quantity;
                    self.jobs[1] = seconds as u8;
                }
                (BREAD + recipe, 1, seconds)
            }
            5 if i == 7 => {
                self.take(APPLE, 1)?;
                (
                    HONEY,
                    1 + self.site.count_ones() as u8,
                    9 - 2 * (self.site & 0b100101).count_ones(),
                )
            }
            5 if i == 9 => (HONEY, 3, 7),
            _ => return Err(INVALID),
        };
        check(self.room(item) > 0)?;
        self.ready[slot] = t.checked_add(seconds).ok_or(INVALID)?;
        self.jobs[slot - 1] = (item as u8) << 4 | count;
        Ok(())
    }
    // Legacy fixtures only. Linked farms require explicit worker visits.
    #[cfg(test)]
    // Settle at most eight elapsed shifts on a zone change. Unused time
    // cannot be banked by disabling the crew, blocking the oven or idling.
    pub fn away(&mut self, t: u32) -> ProgramResult {
        if self.flags == 0 || self.jobs[3] != 0 {
            return Ok(());
        }
        if self.ready[4] == 0 {
            self.ready[4] = t.checked_add(8).ok_or(INVALID)?;
            return Ok(());
        }
        for _ in 0..8 {
            let at = self.ready[4];
            if at > t {
                break;
            }
            if self.flags & 8 == 0
                && self.stock[BREAD] == 0
                && self.stock[FLOUR] >= 2
                && self.sales % 4 != 3
            {
                break;
            }
            let mut next = self.clone();
            if next.crew(at).is_err() {
                // If the crew had nothing else to do, resume at the next harvest.
                let ripe = self.ready[0];
                if self.flags & 1 == 0 || ripe <= at || ripe > t || next.crew(ripe).is_err() {
                    break;
                }
            }
            *self = next;
        }
        if self.ready[4] <= t {
            self.ready[4] = t.checked_add(8).ok_or(INVALID)?;
        }
        self.update_stars(8);
        Ok(())
    }
    #[cfg(test)]
    fn crew(&mut self, t: u32) -> ProgramResult {
        check(self.flags != 0 && t >= self.ready[4] && self.jobs[3] == 0)?;
        let active = |k: u8| self.flags & (1 << k) != 0;
        let [farmer, rancher, carrier, baker, seller] =
            [active(0), active(1), active(2), active(3), active(4)];
        let before = self.stock;
        if farmer && self.room(GRAIN) > 0 && t >= self.ready[0] {
            self.add(GRAIN, self.room(GRAIN).min(9))?;
            self.ready[0] = t + FIELD_SECONDS;
            self.save_clocks(8, [0; 10]);
        }
        if rancher {
            self.mixed_coop(8, 9, 0, t)?;
        }
        if carrier && self.stock[GRAIN] >= 6 && self.room(FLOUR) >= 2 {
            self.take(GRAIN, 6)?;
            self.add(FLOUR, 2)?;
        }
        if baker && self.stock[FLOUR] >= 2 && self.room(BREAD) > 0 {
            self.take(FLOUR, 2)?;
            self.add(BREAD, 1)?;
        }
        let (kind, n) = self.order(8, 0)[0];
        if seller && self.stock[kind] >= n {
            self.ship(8, 0)?;
            if farmer && carrier && baker && kind == BREAD {
                self.extra = 1;
            }
        } else {
            check(self.stock != before)?;
        }
        self.ready[4] = t + 8;
        Ok(())
    }
    // Pens never stock flour through honey. Use those eight bytes for two
    // last-action times in seconds. jobs[1..=2] hold the two independent loads.
    pub(super) fn hand_time(&self, role: usize) -> u32 {
        let start = 4 + 4 * role;
        u32::from_le_bytes(self.stock[start..start + 4].try_into().unwrap())
    }
    pub(super) fn set_hand_time(&mut self, role: usize, t: u32) {
        let start = 4 + 4 * role;
        self.stock[start..start + 4].copy_from_slice(&t.to_le_bytes());
    }
    fn pen_delay(&self, sheep: bool) -> u32 {
        if sheep {
            8 - u32::from(self.upgrades[1] + self.upgrades[2])
        } else {
            6 - u32::from(self.upgrades[1])
        }
    }
    // Number of whole feed portions whose output fits. Existing goods above
    // the new limits remain collectible. The next cycle waits for space.
    fn pen_space(&self, sheep: bool, pending: u16) -> u16 {
        if sheep {
            let capacity: u16 = match self.upgrades[5] {
                0 => 16,
                1 => 48,
                _ => 600,
            };
            capacity.saturating_sub(self.stalls[1] + pending) / (3 + u16::from(self.upgrades[0]))
        } else {
            let nests = if self.upgrades[4] == 0 { 7 } else { 63 };
            let room = if self.upgrades[4] == 2 {
                600u16.saturating_sub(self.stalls[1])
            } else {
                0
            };
            (room + (nests & !self.site).count_ones() as u16).saturating_sub(pending)
        }
    }
    fn settle_pen(&mut self, sheep: bool, t: u32) -> ProgramResult {
        const BASKET: u16 = 600;
        let delay = self.pen_delay(sheep);
        if self.ready[1] == 0 && self.stalls[0] > 0 && self.pen_space(sheep, 0) > 0 {
            // Previous full pens paused the clock. Resume from the last visit.
            let start = if !sheep && self.site == 63 && self.last >= 1000 {
                u32::try_from(self.last / 1000).map_err(|_| INVALID)?
            } else {
                t
            };
            self.ready[1] = start.checked_add(delay).ok_or(INVALID)?;
        }
        let next = self.ready[1];
        if next != 0 && t >= next {
            let cycles = 1 + (t - next) / delay;
            let legacy = self.jobs[0] & 15;
            self.jobs[0] = 0;
            let used = (cycles - u32::from(legacy != 0))
                .saturating_mul(if sheep {
                    1
                } else {
                    2 + u32::from(self.upgrades[0])
                })
                .min(u32::from(
                    self.stalls[0].min(self.pen_space(sheep, u16::from(legacy))),
                )) as u16;
            self.stalls[0] -= used;
            let mut output =
                used * (if sheep {
                    3 + u16::from(self.upgrades[0])
                } else {
                    1
                }) + u16::from(legacy);
            let nests = if self.upgrades[4] == 0 { 3 } else { 6 };
            for j in 0..nests {
                if !sheep && output > 0 && self.site & (1 << j) == 0 {
                    self.site |= 1 << j;
                    output -= 1;
                }
            }
            self.stalls[1] = self.stalls[1].checked_add(output).ok_or(INVALID)?;
            check(self.stalls[1] <= BASKET)?;
            self.ready[1] = if self.stalls[0] > 0 {
                next.checked_add(cycles * delay).ok_or(INVALID)?
            } else {
                0
            };
        }
        if self.pen_space(sheep, 0) == 0 && self.jobs[0] == 0 {
            self.ready[1] = 0;
        }
        Ok(())
    }
    // Pens use extra for cut plots, site for occupied nests and stalls for feed and output.
    fn pen(&mut self, i: u8, a: &super::Action, k: usize, t: u32) -> ProgramResult {
        const LIMIT: u16 = 60;
        const BASKET: u16 = 600;
        let sheep = i == 3;
        let product = if sheep { WOOL } else { EGG };
        let hand = matches!(a.kind, 14..=17);
        let role = usize::from(a.kind >= 16);
        let item = if role == 0 { GRAIN } else { product };
        let hire = usize::from(i);
        for r in 0..2 {
            if self.upgrades[hire + r] != 0 {
                check(t >= self.hand_time(r))?;
            }
        }
        let kind = if hand {
            check(self.upgrades[hire + role] == 1 && t.saturating_sub(self.hand_time(role)) >= 2)?;
            let load = self.jobs[role + 1];
            let task = match a.kind {
                14 if load == 0 => 0,
                15 if load > 0 => 1,
                16 if load < 6 && k < 6 => 12,
                16 if load < 6 && k == 6 => 13,
                17 if load > 0 => 7,
                _ => return Err(INVALID),
            };
            // Share the normal contact, stock and order checks, with only the
            // worker's own basket available for delivery.
            std::mem::swap(&mut self.stock[item], &mut self.jobs[role + 1]);
            self.set_hand_time(role, t);
            task
        } else {
            a.kind
        };
        // One grass bundle feeds the whole flock. Reserve for future sheep upgrades too.
        let reserve = if sheep { 8 } else { 1 };
        if self.flags == 0 {
            // Previous carrot orders can no longer be filled. Recover partial deposits as feed.
            if !sheep && self.sales % 3 == 2 {
                self.stalls[0] = self.delivered[0].into();
                self.delivered[0] = 0;
            }
            self.flags = 1;
        }
        self.settle_pen(sheep, t)?;
        match kind {
            0 if k == 0 => {
                // Pen format 2 keeps the 88-byte layout. Each cut plot expires
                // 0..31 seconds before ready[0]. Pack six offsets per u32,
                // using stalls[2..4] for plots 18–23. Existing offsets stay in place.
                let end = self.ready[0]
                    .max(t + u32::from(a.at % 1000 != 0) + if sheep { 20 } else { FIELD_SECONDS });
                let old = [
                    self.ready[2],
                    self.ready[3],
                    self.ready[4],
                    u32::from(self.stalls[2]) | (u32::from(self.stalls[3]) << 16),
                ];
                let mut offsets = [0u32; 4];
                let before = self.stock[GRAIN];
                let mut cut = 0;
                let extra = if sheep {
                    usize::from(self.upgrades[1]) * 2
                } else {
                    0
                };
                for (j, &plot) in super::PLOTS
                    .iter()
                    .chain(PASTURE.iter().take(extra))
                    .enumerate()
                {
                    let shift = (j % 6) * 5;
                    let delta = if self.flags == 2 {
                        (old[j / 6] >> shift) & 31
                    } else {
                        0
                    };
                    let expiry = self.ready[0].saturating_sub(delta);
                    if self.extra & (1 << j) != 0 && expiry > t {
                        cut |= 1 << j;
                        offsets[j / 6] |= (end - expiry) << shift;
                    } else if self.room(GRAIN) > 0
                        && near(a.position, plot, if sheep { 680 } else { 950 })
                    {
                        cut |= 1 << j;
                        self.stock[GRAIN] += 1;
                    }
                }
                self.extra = cut;
                self.flags = 2;
                self.ready[0] = end;
                self.ready[2..].copy_from_slice(&offsets[..3]);
                self.stalls[2] = offsets[3] as u16;
                self.stalls[3] = (offsets[3] >> 16) as u16;
                check(before < self.stock[GRAIN])?;
            }
            1 if k == 0 => {
                check(near(a.position, (-2320, -1840), 870))?;
                let before = self.stalls[0];
                // Every accepted portion has a guaranteed place, even with full nests.
                let pending = u16::from(self.jobs[0] & 15);
                let limit = LIMIT.min(BASKET.saturating_sub(self.stalls[1] + pending) / reserve);
                for item in [GRAIN, ROOT] {
                    if (sheep || hand) && item == ROOT {
                        break;
                    }
                    let amount = self.stock[item].min(limit.saturating_sub(self.stalls[0]) as u8);
                    self.stock[item] -= amount;
                    self.stalls[0] += u16::from(amount);
                }
                check(before < self.stalls[0])?;
            }
            12 if !sheep => {
                let nest = (
                    -2350 + 1320 * (k as i16 % 3),
                    if k < 3 { 550 } else { 1880 },
                );
                check(near(a.position, nest, 605) && self.site & (1 << k) != 0)?;
                check(self.room(EGG) > 0)?;
                self.site &= !(1 << k);
                self.add(EGG, 1)?;
            }
            13 if k == 0 || (hand && k == 6) => {
                // Match the oval pickup area at the basket rim in coop.js.
                let rim = (a.position.0.clamp(-1560, -840), 3730);
                check(near(a.position, rim, 1240))?;
                let limit = if hand { 6 } else { super::capacity(self.bag) };
                let amount =
                    self.stalls[1].min(u16::from(limit.saturating_sub(self.stock[product])));
                check(amount > 0)?;
                self.stalls[1] -= amount;
                self.add(product, amount as u8)?;
            }
            7 if k == 0 => {
                check(near(a.position, super::SALE, 975))?;
                self.ship(i, 0)?;
            }
            8 => {
                self.buy(i, k)?;
                if (hire..hire + 2).contains(&k) {
                    // Preserve worker cargo across shifts.
                    self.set_hand_time(k - hire, t);
                }
            }
            _ => return Err(INVALID),
        }
        if hand {
            std::mem::swap(&mut self.stock[item], &mut self.jobs[role + 1]);
        }
        if self.pen_space(sheep, 0) == 0 && self.jobs[0] == 0 {
            self.ready[1] = 0;
        } else if self.ready[1] == 0 && self.stalls[0] > 0 {
            self.ready[1] = t.checked_add(self.pen_delay(sheep)).ok_or(INVALID)?;
        }
        Ok(())
    }
    pub fn expire_crew(&mut self, ends: &[u32; 9], now: u32) {
        for j in 0..5 {
            if ends[4 + j] <= now {
                self.flags &= !(1 << j);
            }
        }
    }

    pub fn timed_visit(
        &mut self,
        i: u8,
        payload: &[u8],
        now: i64,
        ends: &mut [u32; 9],
    ) -> ProgramResult {
        check(payload.len() == 14)?;
        let seconds = u32::try_from(now / 1000).map_err(|_| INVALID)?;
        let op = payload[0];
        let k = usize::from(payload[13]);
        if op >= 20 {
            return self.assist(i, payload, now);
        }
        if i == 8 {
            self.expire_crew(ends, seconds);
        }
        let slot = if matches!(op, 14..=17) {
            usize::from(i) + usize::from(op >= 16)
        } else {
            k
        };
        let role = ROLES.iter().find(|&&(zone, j, _)| zone == i && j == slot);
        if matches!(op, 14..=17) || (i == 8 && op == 10) {
            let &(_, _, index) = role.ok_or(INVALID)?;
            // A signed move already in flight may settle under the normal timestamp window.
            let at = i64::from_le_bytes(payload[5..13].try_into().map_err(|_| INVALID)?);
            check(at / 1000 < i64::from(ends[index]) && (op != 10 || seconds < ends[index]))?;
        }
        if op == 8 && HELPERS[i as usize] >= 0 && k == HELPERS[i as usize] as usize {
            let end = u32::from_le_bytes(self.assistant[..4].try_into().unwrap());
            check(seconds >= end)?;
            self.visit(i, payload, now)?;
            self.assistant[..4]
                .copy_from_slice(&seconds.checked_add(SHIFT).ok_or(INVALID)?.to_le_bytes());
            self.assistant[4..8].copy_from_slice(&seconds.to_le_bytes());
            return Ok(());
        }
        if op == 8 {
            if let Some(&(_, _, index)) = role {
                check(seconds >= ends[index])?;
                self.upgrades[k] = 0;
                self.visit(i, payload, now)?;
                ends[index] = seconds.checked_add(SHIFT).ok_or(INVALID)?;
                // Grain shifts use Stores deadlines. The retired ready[4] is warehouse stock.
                return Ok(());
            }
        }
        self.visit(i, payload, now)
    }
    fn visit(&mut self, i: u8, payload: &[u8], now: i64) -> ProgramResult {
        check(payload.len() == 14)?;
        let a = super::Action::try_from_slice(&payload[..13])?;
        let k = usize::from(payload[13]);
        let t = u32::try_from(a.at / 1000).map_err(|_| INVALID)?;
        check(
            (k < 6
                || (i == 6 && a.kind == 4)
                || (a.kind == 8 && build_site(i, k).is_some())
                || (a.kind == 16 && k == 6))
                && a.at >= now - 20000
                && a.at <= now + 2000
                && a.at >= self.last,
        )?;
        let hand = matches!(a.kind, 14..=17);
        if !hand && a.kind != 9 {
            check(near(
                a.position,
                self.position,
                (a.at - self.last).min(20000) * 625 / 100 + 30,
            ))?;
            if matches!(a.kind, 8 | 10 | 11) {
                let point = build_site(i, k).ok_or(INVALID)?;
                check(near(a.position, point, 620))?;
            }
        }
        if matches!(i, 2 | 3) {
            self.pen(i, &a, k, t)?;
        }
        if !hand && a.kind != 9 {
            self.position = a.position;
            self.last = a.at;
        }
        if matches!(i, 2 | 3) {
            self.update_stars(i);
            return Ok(());
        }
        let point = match a.kind {
            0 | 6 | 8..=11 => None,
            1 => Some((-2100, -1840)),
            12 if k < 6 => Some((-2950 + 920 * (k as i16 % 3), if k < 3 { -520 } else { 390 })),
            13 => Some((-740, 1750)),
            2 if i == 4
                && self.upgrades[0] > 0
                && near(a.position, build_site(4, 0).ok_or(INVALID)?, 760) =>
            {
                None
            }
            2 => Some((1000, -4230)),
            3 => Some((1940, -2040)),
            4 if i == 9 => Some((-430, 2080)),
            4 => Some((-1980, 3180)),
            5 if i == 9 => Some((-2950, 1750)),
            5 => Some((-1950, 3640)),
            7 if k < 4 => Some([super::SALE, (-1600, 3450), (1000, 700), (-2150, -2400)][k]),
            _ => return Err(INVALID),
        };
        if let Some(q) = point {
            check(near(
                a.position,
                q,
                match a.kind {
                    7 => 930,
                    12 => 445,
                    13 => 925,
                    _ => 760,
                },
            ))?;
        }
        if a.kind == 8 && HELPERS[i as usize] >= 0 && k == HELPERS[i as usize] as usize {
            let cost = UPGRADES[i as usize][k][0];
            self.coins = self.coins.checked_sub(cost).ok_or(INVALID)?;
            return Ok(());
        }
        self.act(i, a.kind, k, t)
    }
    // Keep the 88-byte account. Two 4-bit deadlines per byte, relative to
    // ready[0] in two-second ticks. Zeroed legacy data is a shared deadline.
    // Outside Festival the four stall counts and two unused products are free.
    // Festival uses the idle hen timer and six unused products instead.
    fn crop_clocks(&self, i: u8) -> [u8; 10] {
        let mut clocks = [0; 10];
        if i == 9 {
            clocks[..4].copy_from_slice(&self.ready[1].to_le_bytes());
            for (j, id) in [EGG, WOOL, 7, 8, CAKE, APPLE].into_iter().enumerate() {
                clocks[4 + j] = self.stock[id];
            }
        } else {
            for j in 0..4 {
                clocks[j * 2..j * 2 + 2].copy_from_slice(&self.stalls[j].to_le_bytes());
            }
            clocks[8] = self.stock[WOOL];
            clocks[9] = self.stock[if i == 5 { 7 } else { ROOT }];
        }
        clocks
    }
    fn save_clocks(&mut self, i: u8, clocks: [u8; 10]) {
        if i == 9 {
            self.ready[1] = u32::from_le_bytes([clocks[0], clocks[1], clocks[2], clocks[3]]);
            for (j, id) in [EGG, WOOL, 7, 8, CAKE, APPLE].into_iter().enumerate() {
                self.stock[id] = clocks[4 + j];
            }
        } else {
            for j in 0..4 {
                self.stalls[j] = u16::from_le_bytes([clocks[j * 2], clocks[j * 2 + 1]]);
            }
            self.stock[WOOL] = clocks[8];
            self.stock[if i == 5 { 7 } else { ROOT }] = clocks[9];
        }
    }
    pub(super) fn harvest(&mut self, i: u8, op: u8, t: u32) -> ProgramResult {
        let end = t.checked_add(if i == 7 { 30 } else { 26 }).ok_or(INVALID)? & !1;
        let old = self.crop_clocks(i);
        let mut next = [255; 10];
        let mut picked = false;
        for (j, &p) in super::PLOTS.iter().enumerate() {
            let shift = 4 * (j % 2);
            let d = (old[j / 2] >> shift) & 15;
            let expiry = self.ready[0].saturating_sub(2 * u32::from(d));
            let offset = if d != 15 && expiry > t {
                ((end.saturating_sub(expiry) / 2).min(14)) as u8
            } else {
                let item = if i == 7 {
                    if j % 2 != 0 || (j / 4) % 2 != 0 {
                        continue;
                    }
                    APPLE
                } else if matches!(i, 5 | 9) && j % 4 >= 2 {
                    ROOT
                } else {
                    GRAIN
                };
                if self.room(item) == 0 || !near(self.position, p, if i == 7 { 1050 } else { 880 })
                {
                    continue;
                }
                picked |= (op == 6) == (item == ROOT);
                let bonus = item == APPLE && self.site & 37 & (1 << (j / 4 + j % 4 / 2)) != 0;
                let n = 1 + u8::from(
                    bonus || self.double_wheat || (matches!(i, 4 | 6) && self.upgrades[1] > 0),
                );
                self.stock[item] += n.min(self.room(item));
                0
            };
            next[j / 2] = (next[j / 2] & !(15 << shift)) | (offset << shift);
        }
        check(picked)?;
        self.ready[0] = end;
        self.save_clocks(i, next);
        Ok(())
    }
    fn act(&mut self, i: u8, op: u8, k: usize, t: u32) -> ProgramResult {
        check(
            (4..10).contains(&i)
                && (k < 6
                    || (i == 6 && op == 4 && k <= 255)
                    || (op == 8 && build_site(i, k).is_some())),
        )?;
        check(k == 0 || matches!(op, 4 | 7 | 8 | 10 | 11 | 12))?;
        let u = self.upgrades;
        match op {
            0 | 6 => self.harvest(i, op, t)?,
            2 if i == 4 => self.mill(t, false)?,
            1 | 12 | 13 if HENS[i as usize] >= 0 => self.mixed_coop(i, op, k, t)?,
            2..=5 if i != 4 => self.produce(i, op, k, t)?,
            8 if i == 4 => {
                self.mill(t, true)?;
                self.buy(i, k)?;
            }
            7 => self.ship(i, k)?,

            8 => self.buy(i, k)?,
            #[cfg(test)]
            9 if i == 8 => self.crew(t)?,
            10 if i == 8 && k < 5 && u[k] > 0 => {
                self.flags ^= 1 << k;
            }
            11 if i == 7 && self.site & (1 << k) != 0 => {
                let free = (0..6).find(|j| self.site & (1 << j) == 0).ok_or(INVALID)?;
                self.site ^= (1 << free) | (1 << k);
                self.upgrades.swap(free, k);
            }
            _ => return Err(INVALID),
        }
        self.update_stars(i);
        Ok(())
    }
    pub(super) fn update_stars(&mut self, i: u8) {
        let [a, b, c] = self.goals(i);
        self.stars |= u8::from(a) | u8::from(b) << 1 | u8::from(c) << 2;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn background_shifts_are_bounded_and_do_not_replay() {
        let mut s = Stage {
            flags: 1,
            ..Stage::default()
        };
        s.away(100).unwrap();
        s.away(116).unwrap();
        assert_eq!(s.stock[GRAIN], 9);
        s.away(116).unwrap();
        assert_eq!(s.stock[GRAIN], 9);
        s.away(133).unwrap();
        assert_eq!(s.stock[GRAIN], 10);
        s.away(10000).unwrap();
        s.away(10000).unwrap();
        assert_eq!(s.stock[GRAIN], 10);
    }
    fn act(s: &mut Stage, i: u8, op: u8, k: usize) {
        let t = s
            .ready
            .iter()
            .enumerate()
            .filter(|(j, _)| i != 9 || *j != 1)
            .map(|(_, v)| v)
            .max()
            .unwrap()
            + 10;
        if op == 0 || op == 6 {
            s.position = super::super::PLOTS[if op == 6 { 3 } else { 0 }];
        }
        s.act(i, op, k, t).unwrap();
    }
    fn supply(s: &mut Stage, i: u8, item: usize, n: u8) {
        // A transfer from another production zone, followed by local processing.
        while s.stock[item] < n {
            let op = match (i, item) {
                (8, GRAIN) | (7, APPLE) => 0,
                (5, MILK) => {
                    s.stock[GRAIN] = 2;
                    s.stock[ROOT] = 1;
                    3
                }
                (4, FLOUR) => {
                    s.stock[GRAIN] = 6;
                    2
                }
                (7, HONEY) => {
                    supply(s, i, APPLE, 1);
                    5
                }
                (6, BREAD..=CAKE) => {
                    let [f, m, e] = RECIPES[item - BREAD];
                    s.stock[FLOUR] = f;
                    s.stock[MILK] = m;
                    s.stock[EGG] = e;
                    4
                }
                _ => {
                    s.stock[item] = n;
                    return;
                }
            };
            act(s, i, op, item.saturating_sub(BREAD) * usize::from(op == 4));
            if op != 0 && op != 6 {
                act(s, i, op, 0);
            }
        }
    }
    #[test]
    fn three_stars_from_empty_stock() {
        assert_eq!(borsh::object_length(&Stage::default()).unwrap(), SIZE);
        for i in 4..10 {
            let mut s = Stage::default();
            let upgrades: &[usize] = match i {
                4 => &[0],
                5 => &[0, 0, 1, 1],
                6 => &[0],
                7 => &[0, 2, 5, 3, 4, 1],
                8 => &[0, 4],
                _ => &[0, 1, 2, 3, 0, 1, 2, 3],
            };
            let mut bought = 0;
            for step in 0..240 {
                if bought < upgrades.len()
                    && s.coins
                        >= UPGRADES[i as usize][upgrades[bought]]
                            [s.upgrades[upgrades[bought]] as usize]
                {
                    act(&mut s, i, 8, upgrades[bought]);
                    bought += 1;
                }
                {
                    let k = if i == 9 { step % 4 } else { 0 };
                    for (item, n) in s.order(i, k) {
                        supply(&mut s, i, item, n);
                    }
                    act(&mut s, i, 7, k);
                }
                if s.stars == 7 {
                    break;
                }
            }
            assert_eq!(s.stars, 7, "island {i} {s:?}");
        }
    }
    fn visit(s: &mut Stage, kind: u8, k: u8, p: (i16, i16), t: i64) -> ProgramResult {
        pen_visit(s, 2, kind, k, p, t)
    }
    fn pen_visit(s: &mut Stage, zone: u8, kind: u8, k: u8, p: (i16, i16), t: i64) -> ProgramResult {
        let bytes = borsh::to_vec(&(kind, p, t * 1000, k)).unwrap();
        let mut copy = s.clone();
        copy.visit(zone, &bytes, t * 1000)?;
        *s = copy;
        Ok(())
    }
    const FEED: (i16, i16) = (-2320, -1840);
    const FIELD: (i16, i16) = (-2100, -5300);
    const FIRST: (i16, i16) = (-2350, 550);
    const BASKET_POINT: (i16, i16) = (-1200, 3730);
    #[test]
    fn independent_pen_clocks_survive_other_cuts_and_feeding() {
        for (zone, delay) in [(2, 25), (3, 20)] {
            let mut s = Stage::default();
            let plots = super::super::PLOTS;
            pen_visit(&mut s, zone, 0, 0, plots[19], 10).unwrap();
            pen_visit(&mut s, zone, 0, 0, plots[0], 14).unwrap();
            pen_visit(&mut s, zone, 1, 0, FEED, 16).unwrap();
            assert!(pen_visit(&mut s, zone, 0, 0, plots[19], 9 + delay).is_err());
            pen_visit(&mut s, zone, 0, 0, plots[19], 10 + delay).unwrap();
            assert!(pen_visit(&mut s, zone, 0, 0, plots[0], 13 + delay).is_err());
            pen_visit(&mut s, zone, 0, 0, plots[0], 14 + delay).unwrap();
        }
    }
    #[test]
    fn production_upgrades_require_their_own_platform_and_funds() {
        for (zone, count) in [
            (2, 5),
            (3, 6),
            (4, 2),
            (5, 3),
            (6, 2),
            (7, 6),
            (8, 5),
            (9, 4),
        ] {
            for j in 0..count {
                let mut s = Stage::default();
                let p = build_site(zone, j).unwrap();
                assert!(pen_visit(&mut s, zone, 8, j as u8, p, 5).is_err());
                s.coins = 2000;
                assert!(pen_visit(&mut s, zone, 8, j as u8, (0, 810), 5).is_err());
                pen_visit(&mut s, zone, 8, j as u8, p, 5).unwrap();
                assert_eq!(s.upgrades[j], 1);
                assert!(s.coins < 2000);
                assert_eq!(s.position, p);
            }
        }
    }
    #[test]
    fn independent_production_crops_preserve_stalls_and_queued_jobs() {
        for zone in 4..10 {
            let mut s = Stage::default();
            let plots = super::super::PLOTS;
            let second = if zone == 7 { 16 } else { 19 };
            let mixed = matches!(zone, 5 | 9);
            let op = if mixed { 6 } else { 0 };
            s.jobs[3] = 0x61;
            s.ready[4] = 120;
            if zone == 9 {
                s.stalls = [12, 78, 9, 65];
            }
            assert!(pen_visit(&mut s, zone, 0, 0, (0, 0), 10).is_err());
            if mixed {
                assert!(pen_visit(&mut s, zone, 6, 0, plots[0], 10).is_err());
            }
            pen_visit(&mut s, zone, 0, 0, plots[0], 10).unwrap();
            assert!(pen_visit(&mut s, zone, 0, 0, plots[0], 11).is_err());
            pen_visit(&mut s, zone, op, 0, plots[second], 20).unwrap();
            let mut restored = Stage::try_from_slice(&borsh::to_vec(&s).unwrap()).unwrap();
            assert!(pen_visit(&mut restored, zone, op, 0, plots[second], 40).is_err());
            pen_visit(&mut restored, zone, 0, 0, plots[0], 40).unwrap();
            assert_eq!(restored.jobs[3], 0x61);
            assert_eq!(restored.ready[4], 120);
            if zone == 9 {
                assert_eq!(restored.stalls, [12, 78, 9, 65]);
            }
        }
    }
    #[test]
    fn flour_keeps_milling_between_visits_and_reserves_bag_space() {
        let mut s = Stage::default();
        s.upgrades[0] = 1;
        s.stock[GRAIN] = 37;
        let point = (1000, -4230);
        pen_visit(&mut s, 4, 2, 0, point, 10).unwrap();
        assert_eq!((s.stock[GRAIN], s.jobs[0]), (1, 10));
        assert!(s.act(4, 1, 0, 11).is_err());
        assert!(s.act(4, 3, 0, 11).is_err());
        pen_visit(&mut s, 4, 2, 0, point, 39).unwrap();
        assert_eq!((s.stock[FLOUR], s.ready[2]), (10, 40));
        assert!(pen_visit(&mut s, 4, 2, 0, point, 40).is_err());
        s.bag = 1;
        pen_visit(&mut s, 4, 2, 0, point, 40).unwrap();
        assert_eq!((s.stock[FLOUR], s.extra), (12, 36));
        assert!(pen_visit(&mut s, 4, 2, 0, point, 41).is_err());
        s.stock[FLOUR] = 254;
        s.stock[GRAIN] = 9;
        s.act(4, 2, 0, 42).unwrap();
        assert!(s.act(4, 2, 0, 5000).is_err());
        assert_eq!((s.stock[GRAIN], s.stock[FLOUR]), (0, 254));
        s.stock[FLOUR] = 14;
        s.act(4, 2, 0, 5001).unwrap();
        assert_eq!((s.stock[FLOUR], s.jobs[2]), (15, 2));
    }
    #[test]
    fn second_mill_does_not_speed_up_elapsed_batches() {
        let mut s = Stage::default();
        s.coins = 480;
        s.stock[GRAIN] = 30;
        s.act(4, 2, 0, 10).unwrap();
        s.act(4, 8, 0, 22).unwrap();
        assert_eq!((s.jobs[2], s.ready[2]), (2, 25));
        s.act(4, 2, 0, 30).unwrap();
        assert_eq!(s.stock[FLOUR], 5);
    }
    #[test]
    fn walking_to_mill_processes_and_sells_an_upgraded_batch() {
        let mut s = Stage {
            coins: 480,
            ..Stage::default()
        };
        pen_visit(&mut s, 4, 0, 0, super::super::PLOTS[0], 10).unwrap();
        pen_visit(&mut s, 4, 0, 0, super::super::PLOTS[19], 12).unwrap();
        assert_eq!(s.stock[GRAIN], 6);
        let pad = build_site(4, 0).unwrap();
        assert!(pen_visit(&mut s, 4, 2, 0, pad, 14).is_err());
        pen_visit(&mut s, 4, 8, 0, pad, 14).unwrap();
        pen_visit(&mut s, 4, 2, 0, pad, 15).unwrap();
        assert_eq!(s.stock[GRAIN], 0);
        assert!(pen_visit(&mut s, 4, 2, 0, (1000, -4230), 19).is_err());
        pen_visit(&mut s, 4, 2, 0, (1000, -4230), 20).unwrap();
        assert!(pen_visit(&mut s, 4, 7, 0, pad, 22).is_err());
        pen_visit(&mut s, 4, 7, 0, super::super::SALE, 22).unwrap();
        assert_eq!((s.coins, s.units, s.sales), (48, 2, 1));
    }
    #[test]
    fn production_fields_respect_harvest_timers() {
        for (i, op, delay) in [(4, 0, 26), (5, 6, 26), (7, 0, 30), (8, 0, 26), (9, 6, 26)] {
            let mut s = Stage::default();
            let point = super::super::PLOTS[if op == 6 { 3 } else { 0 }];
            pen_visit(&mut s, i, op, 0, point, 10).unwrap();
            assert!(pen_visit(&mut s, i, op, 0, point, 9 + delay).is_err());
            pen_visit(&mut s, i, op, 0, point, 10 + delay).unwrap();
        }
    }
    #[test]
    fn pen_workers_require_payment_and_consume_real_produce_once() {
        for zone in [2, 3] {
            let mut s = Stage {
                coins: 31,
                ..Stage::default()
            };
            s.stock[..4].copy_from_slice(&[11, 2, 4, 5]);
            let player = s.stock[..4].to_vec();
            assert!(pen_visit(&mut s, zone, 14, 0, FIELD, 2).is_err());
            assert!(pen_visit(
                &mut s,
                zone,
                8,
                zone,
                build_site(zone, zone as usize).unwrap(),
                2
            )
            .is_err());
            s.coins = if zone == 2 { 550 } else { 880 };
            pen_visit(
                &mut s,
                zone,
                8,
                zone,
                build_site(zone, zone as usize).unwrap(),
                2,
            )
            .unwrap();
            assert!(pen_visit(
                &mut s,
                zone,
                8,
                zone,
                build_site(zone, zone as usize).unwrap(),
                3
            )
            .is_err());
            assert!(pen_visit(&mut s, zone, 14, 0, FIELD, 3).is_err());
            assert!(pen_visit(&mut s, zone, 14, 0, FEED, 4).is_err());
            pen_visit(&mut s, zone, 14, 0, FIELD, 4).unwrap();
            let food = s.jobs[1];
            assert!(food > 0);
            assert!(pen_visit(&mut s, zone, 15, 0, FEED, 5).is_err());
            pen_visit(&mut s, zone, 15, 0, FEED, 6).unwrap();
            assert_eq!(s.stalls[0], u16::from(food));
            assert!(pen_visit(&mut s, zone, 15, 0, FEED, 8).is_err());
            assert!(pen_visit(&mut s, zone, 16, 0, FIRST, 13).is_err());
            pen_visit(
                &mut s,
                zone,
                8,
                zone + 1,
                build_site(zone, zone as usize + 1).unwrap(),
                13,
            )
            .unwrap();
            assert_eq!(s.coins, 0);
            if zone == 2 {
                pen_visit(&mut s, zone, 16, 0, FIRST, 15).unwrap();
                assert!(pen_visit(&mut s, zone, 16, 0, FIRST, 17).is_err());
                pen_visit(&mut s, zone, 16, 1, (-1030, 550), 17).unwrap();
            } else {
                pen_visit(&mut s, zone, 16, 6, BASKET_POINT, 16).unwrap();
            }
            assert!(pen_visit(&mut s, zone, 17, 0, FIELD, 20).is_err());
            let mut restored = Stage::try_from_slice(&borsh::to_vec(&s).unwrap()).unwrap();
            pen_visit(&mut restored, zone, 17, 0, super::super::SALE, 20).unwrap();
            assert_eq!(restored.coins, if zone == 2 { 24 } else { 27 });
            assert_eq!(restored.units, u32::from(zone));
            assert_eq!(restored.sales, 1);
            assert_eq!(&restored.stock[..4], player.as_slice());
            assert_eq!(
                (restored.position, restored.last),
                (build_site(zone, zone as usize + 1).unwrap(), 13000)
            );
            assert!(pen_visit(&mut restored, zone, 17, 0, super::super::SALE, 22).is_err());
        }
    }

    #[test]
    fn seller_finishes_partial_orders_and_keeps_surplus() {
        let mut s = Stage {
            coins: 320,
            ..Stage::default()
        };
        s.stalls[1] = 9;
        s.stock[EGG] = 1;
        visit(&mut s, 8, 3, build_site(2, 3).unwrap(), 1).unwrap();
        visit(&mut s, 7, 0, super::super::SALE, 3).unwrap();
        visit(&mut s, 16, 6, BASKET_POINT, 5).unwrap();
        assert_eq!((s.jobs[2], s.stalls[1]), (6, 3));
        visit(&mut s, 17, 0, super::super::SALE, 7).unwrap();
        assert_eq!((s.jobs[2], s.coins, s.units), (5, 24, 2));
        assert!(visit(&mut s, 17, 0, super::super::SALE, 8).is_err());
        visit(&mut s, 17, 0, super::super::SALE, 9).unwrap();
        assert_eq!((s.jobs[2], s.coins, s.units), (2, 60, 5));
    }
    #[test]
    fn pasture_checks_contact_cooldown_and_old_jobs() {
        let mut s = Stage::default();
        s.sales = 2;
        s.delivered[0] = 1;
        s.jobs[0] = 0x34;
        s.ready[1] = 12;
        assert!(pen_visit(&mut s, 3, 0, 0, FEED, 6).is_err());
        pen_visit(&mut s, 3, 0, 0, FIELD, 6).unwrap();
        assert_eq!(s.delivered[0], 1);
        assert!(pen_visit(&mut s, 3, 0, 0, FIELD, 7).is_err());
        pen_visit(&mut s, 3, 1, 0, FEED, 8).unwrap();
        assert!(pen_visit(&mut s, 3, 13, 0, BASKET_POINT, 11).is_err());
        assert!(pen_visit(&mut s, 3, 12, 0, FIRST, 12).is_err());
        pen_visit(&mut s, 3, 13, 0, BASKET_POINT, 12).unwrap();
        assert_eq!(s.stock[WOOL], 4);
        assert!(pen_visit(&mut s, 3, 13, 0, BASKET_POINT, 13).is_err());
        pen_visit(&mut s, 3, 7, 0, super::super::SALE, 14).unwrap();
        assert_eq!((s.sales, s.units, s.stock[WOOL]), (3, 5, 0));
        pen_visit(&mut s, 3, 13, 0, BASKET_POINT, 20).unwrap();
        assert_eq!(s.stock[WOOL], 3);
    }
    #[test]
    fn pasture_upgrades_unlock_real_grass_and_improve_the_flock() {
        let mut s = Stage {
            coins: 870,
            ..Stage::default()
        };
        for zone in [2, 3] {
            assert!(pen_visit(&mut s, zone, 0, 0, PASTURE[0], 5).is_err());
        }
        let buy = |s: &mut Stage, k: u8, t| {
            pen_visit(s, 3, 8, k, build_site(3, k as usize).unwrap(), t).unwrap()
        };
        buy(&mut s, 1, 6);
        pen_visit(&mut s, 3, 0, 0, PASTURE[0], 8).unwrap();
        assert!(pen_visit(&mut s, 3, 0, 0, PASTURE[3], 10).is_err());
        buy(&mut s, 1, 11);
        pen_visit(&mut s, 3, 0, 0, PASTURE[3], 12).unwrap();
        pen_visit(&mut s, 3, 0, 0, FIELD, 18).unwrap();
        assert!(pen_visit(&mut s, 3, 0, 0, PASTURE[3], 31).is_err());
        pen_visit(&mut s, 3, 0, 0, PASTURE[3], 32).unwrap();
        buy(&mut s, 0, 35);
        buy(&mut s, 2, 37);
        assert_eq!(s.coins, 0);
        pen_visit(&mut s, 3, 1, 0, FEED, 40).unwrap();
        assert_eq!(s.ready[1], 45);
        pen_visit(&mut s, 3, 13, 0, BASKET_POINT, 45).unwrap();
        assert_eq!(s.stock[WOOL], 4);
    }
    #[test]
    fn pasture_three_stars_by_walking() {
        let mut s = Stage::default();
        for n in 1..=90 {
            let t = n * 40;
            if s.stock[WOOL] < 5 {
                pen_visit(&mut s, 3, 0, 0, FIELD, t).unwrap();
                pen_visit(&mut s, 3, 1, 0, FEED, t + 2).unwrap();
                pen_visit(&mut s, 3, 13, 0, BASKET_POINT, t + 24).unwrap();
            }
            pen_visit(&mut s, 3, 7, 0, super::super::SALE, t + 25).unwrap();
            if s.upgrades[0] < 5 && s.coins >= UPGRADES[3][0][s.upgrades[0] as usize] {
                pen_visit(&mut s, 3, 8, 0, build_site(3, 0).unwrap(), t + 27).unwrap();
            } else if s.upgrades[1] < 2 && s.coins >= UPGRADES[3][1][s.upgrades[1] as usize] {
                pen_visit(&mut s, 3, 8, 1, build_site(3, 1).unwrap(), t + 27).unwrap();
            }
            if s.stars == 7 {
                break;
            }
        }
        assert_eq!(s.stars, 7);
    }
    #[test]
    fn coop_contacts_time_and_partial_sales() {
        let mut s = Stage::default();
        assert!(visit(&mut s, 0, 0, FEED, 2).is_err());
        assert!(visit(&mut s, 1, 0, FEED, 2).is_err());
        visit(&mut s, 0, 0, FIELD, 2).unwrap();
        let picked = s.stock[GRAIN];
        assert!(picked >= 2);
        assert!(visit(&mut s, 0, 0, FIELD, 3).is_err());
        assert!(visit(&mut s, 1, 0, FEED, 2).is_err());
        visit(&mut s, 1, 0, FEED, 3).unwrap();
        assert_eq!(s.stalls[0], u16::from(picked));
        assert!(visit(&mut s, 12, 0, FIRST, 8).is_err());
        assert!(visit(&mut s, 12, 1, FIRST, 9).is_err());
        assert!(visit(&mut s, 12, 6, FIRST, 9).is_err());
        visit(&mut s, 12, 0, FIRST, 9).unwrap();
        assert!(visit(&mut s, 12, 0, FIRST, 10).is_err());
        visit(&mut s, 7, 0, super::super::SALE, 11).unwrap();
        assert_eq!((s.coins, s.delivered[0]), (0, 1));
        visit(&mut s, 12, 1, (-1030, 550), 12).unwrap();
        visit(&mut s, 7, 0, super::super::SALE, 13).unwrap();
        assert_eq!((s.coins, s.units, s.sales), (24, 2, 1));
    }
    #[test]
    fn collect_only_within_reach_of_the_oval_basket() {
        for zone in [2, 3] {
            for (inside, outside) in [
                ((400, 3730), (401, 3730)),
                ((-2800, 3730), (-2801, 3730)),
                ((-1200, 2490), (-1200, 2489)),
                ((-1200, 4970), (-1200, 4971)),
            ] {
                let mut s = Stage::default();
                s.stalls[1] = 4;
                assert!(pen_visit(&mut s, zone, 13, 0, outside, 10).is_err());
                pen_visit(&mut s, zone, 13, 0, inside, 10).unwrap();
                assert_eq!(s.stock[zone as usize], 4);
                assert_eq!(s.stalls[1], 0);
            }
        }
    }
    #[test]
    fn paid_storage_preserves_waiting_feed_and_worker_clocks() {
        for zone in [2, 3] {
            let mut s = Stage::default();
            let slot = usize::from(zone) + 2;
            let pad = build_site(zone, slot).unwrap();
            s.coins = 320;
            s.stock[GRAIN] = 60;
            s.jobs[2] = 2;
            s.set_hand_time(1, 8);
            pen_visit(&mut s, zone, 1, 0, FEED, 10).unwrap();
            pen_visit(&mut s, zone, 8, slot as u8, pad, 900).unwrap();
            assert_eq!(s.coins, 240);
            assert_eq!((s.jobs[2], s.hand_time(1)), (2, 8));
            if zone == 2 {
                assert_eq!(
                    (s.site, s.stalls[1], s.stalls[0], s.ready[1]),
                    (7, 0, 57, 906)
                );
            } else {
                assert_eq!((s.stalls[1], s.stalls[0], s.ready[1]), (15, 55, 908));
            }
            pen_visit(&mut s, zone, 8, slot as u8, pad, 1800).unwrap();
            assert_eq!(s.coins, 0);
            if zone == 2 {
                assert_eq!((s.site, s.stalls[1], s.stalls[0]), (63, 0, 54));
            } else {
                assert_eq!((s.stalls[1], s.stalls[0]), (48, 44));
            }
            pen_visit(&mut s, zone, 13, 0, BASKET_POINT, 2700).unwrap();
            assert_eq!(s.stock[usize::from(zone)], 10);
            assert_eq!(s.stalls[1], if zone == 2 { 44 } else { 170 });
            assert_eq!(s.stalls[0], 0);
            s.coins = 1000;
            assert!(pen_visit(&mut s, zone, 8, slot as u8, pad, 2800).is_err());
        }
    }
    #[test]
    fn extra_cow_and_wheat_only_boost_future_work() {
        let mut s = Stage::default();
        s.coins = 950;
        s.stock[GRAIN] = 4;
        s.stock[ROOT] = 2;
        s.act(5, 3, 0, 10).unwrap();
        s.act(5, 8, 2, 11).unwrap();
        s.act(5, 3, 0, 17).unwrap();
        assert_eq!(s.stock[MILK], 3);
        s.act(5, 3, 0, 18).unwrap();
        s.act(5, 3, 0, 25).unwrap();
        assert_eq!(s.stock[MILK], 9);
        for zone in [4, 6] {
            let mut field = Stage::default();
            field.coins = if zone == 4 { 720 } else { 1100 };
            field.act(zone, 8, 1, 1).unwrap();
            pen_visit(&mut field, zone, 0, 0, super::super::PLOTS[0], 10).unwrap();
            assert_eq!(field.stock[GRAIN], 6);
        }
    }
    #[test]
    fn coop_full_pen_fills_basket_and_collects_only_once() {
        let mut s = Stage::default();
        s.upgrades[4] = 2;
        let basket = (-1200, 3730);
        s.stock[GRAIN] = 65;
        visit(&mut s, 1, 0, FEED, 3).unwrap();
        assert_eq!(s.stock[GRAIN], 5);
        assert!(visit(&mut s, 13, 0, basket, 21).is_err());
        assert!(visit(&mut s, 13, 0, FEED, 27).is_err());
        visit(&mut s, 13, 0, basket, 27).unwrap();
        assert_eq!((s.stock[EGG], s.site, s.stalls[0]), (2, 63, 52));
        visit(&mut s, 13, 0, basket, 10000).unwrap();
        assert_eq!(
            (s.stalls[0], s.stalls[1], s.stock[EGG], s.ready[1]),
            (0, 44, 10, 0)
        );
        assert!(visit(&mut s, 13, 0, basket, 10001).is_err());
    }
    #[test]
    fn coop_legacy_clock_reservation_and_partial_pickup() {
        let mut s = Stage::default();
        s.upgrades[4] = 2;
        s.site = 63;
        s.last = 10000;
        s.stalls[0] = 12;
        s.stock[GRAIN] = 60;
        visit(&mut s, 1, 0, FEED, 46).unwrap();
        assert_eq!(s.stalls[1], 12);
        s.stalls[1] = 540;
        s.stock[GRAIN] = 3;
        assert!(visit(&mut s, 1, 0, FEED, 500).is_err());
        s.stock[EGG] = 254;
        assert!(visit(&mut s, 13, 0, (-1200, 3730), 501).is_err());
        assert_eq!(s.stock[EGG], 254);
        s.stock[EGG] = 9;
        visit(&mut s, 13, 0, (-1200, 3730), 501).unwrap();
        assert_eq!((s.stock[EGG], s.stalls[1]), (10, 599));
        visit(&mut s, 1, 0, FEED, 503).unwrap();
        assert_eq!((s.stock[GRAIN], s.stalls[0]), (2, 1));
    }
    #[test]
    fn coop_three_stars_from_empty_stock() {
        let mut s = Stage::default();
        for n in 1..=90 {
            let t = n * 40;
            visit(&mut s, 0, 0, FIELD, t).unwrap();
            visit(&mut s, 1, 0, FEED, t + 2).unwrap();
            for k in 0..2 {
                visit(
                    &mut s,
                    12,
                    k,
                    (-2350 + 1320 * i16::from(k), 550),
                    t + 22 + i64::from(k),
                )
                .unwrap();
            }
            visit(&mut s, 7, 0, super::super::SALE, t + 25).unwrap();
            if s.upgrades[0] < 3 && s.coins >= UPGRADES[2][0][s.upgrades[0] as usize] {
                visit(&mut s, 8, 0, build_site(2, 0).unwrap(), t + 27).unwrap();
            }
            if s.stars == 7 {
                break;
            }
        }
        assert_eq!(s.stars, 7);
    }
    #[test]
    fn invalid_actions_and_partial_shipments() {
        let mut dairy = Stage::default();
        dairy.stock[MILK] = 1;
        act(&mut dairy, 5, 7, 0);
        assert_eq!(
            (dairy.delivered, dairy.coins, dairy.sales),
            ([1, 0, 0], 0, 0)
        );
        dairy.stock[MILK] = 1;
        act(&mut dairy, 5, 7, 0);
        assert_eq!((dairy.delivered, dairy.coins, dairy.sales), ([0; 3], 48, 1));
    }

    #[test]
    fn all_hires_require_a_new_payment_after_ten_minutes() {
        for (zone, k, index) in ROLES {
            let mut ends = [0; 9];
            let price = UPGRADES[zone as usize][k][0];
            let mut s = Stage {
                coins: 2 * price,
                ..Stage::default()
            };
            let hire = |s: &mut Stage, ends: &mut [u32; 9], at: i64| {
                let p = borsh::to_vec(&(8u8, build_site(zone, k).unwrap(), at, k as u8)).unwrap();
                s.timed_visit(zone, &p, at, ends)
            };
            hire(&mut s, &mut ends, 1_000_000).unwrap();
            assert_eq!(ends[index], 1600);
            assert_eq!(ends.iter().filter(|&&e| e != 0).count(), 1);
            assert!(hire(&mut s, &mut ends, 1_599_999).is_err());
            assert_eq!(s.coins, price);
            if zone == 8 {
                s.expire_crew(&ends, 1600);
                assert_eq!(s.flags, 0);
                let before = s.clone();
                s.away(50_000).unwrap();
                assert_eq!(s, before);
            } else if k == zone as usize {
                let p = borsh::to_vec(&(14u8, super::super::PLOTS[0], 1_600_000i64, 0u8)).unwrap();
                assert!(s.timed_visit(zone, &p, 1_600_000, &mut ends).is_err());
            }
            hire(&mut s, &mut ends, 1_600_000).unwrap();
            assert_eq!((s.coins, ends[index], s.upgrades[k]), (0, 2200, 1));
        }
    }

    #[test]
    fn festival_round_reward_needs_all_four_stalls() {
        let mut s = Stage {
            stock: [10; 12],
            ..Stage::default()
        };
        for (k, coins) in [(0, 48), (0, 96), (1, 160), (3, 208), (2, 808), (2, 1108)] {
            s.ship(9, k).unwrap();
            assert_eq!(s.coins, coins);
        }
    }

    #[test]
    fn capacity_applies_to_part_batches_and_crew_catchup() {
        let mut s = Stage::default();
        s.stock[MILK] = 9;
        s.jobs[2] = 0x53;
        s.act(5, 3, 0, 10).unwrap();
        assert_eq!((s.stock[MILK], s.jobs[2]), (10, 0x52));
        assert!(s.act(5, 3, 0, 11).is_err());
        s.stock[MILK] = 8;
        s.act(5, 3, 0, 12).unwrap();
        assert_eq!((s.stock[MILK], s.jobs[2]), (10, 0));
        let mut crew = Stage {
            flags: 1,
            ..Stage::default()
        };
        crew.outside[GRAIN] = 8;
        crew.away(10).unwrap();
        crew.away(1000).unwrap();
        assert_eq!(crew.stock[GRAIN], 2);
        crew.bag = 1;
        crew.away(2000).unwrap();
        assert_eq!(crew.stock[GRAIN], 7);
        assert_eq!(borsh::to_vec(&crew).unwrap().len(), SIZE);
    }
    #[test]
    fn mixed_egg_storage_and_barn_levels_survive_reloads() {
        let mut fields = [crate::Field::default(), crate::Field::default()];
        for i in [5, 6, 8] {
            assert!(!crate::supply::allowed(i, 1, 0));
            assert!(!crate::supply::allowed(i, 12, 0));
        }
        for i in [5] {
            let mut s = Stage::default();
            s.coins = 12000;
            s.stock[GRAIN] = 4;
            s.stock[ROOT] = 2;
            let k = COWS[i as usize] as usize;
            let p = (1940, -2040);
            pen_visit(&mut s, i, 3, 0, p, 100).unwrap();
            for j in k..k + 3 {
                pen_visit(
                    &mut s,
                    i,
                    8,
                    j as u8,
                    build_site(i, j).unwrap(),
                    105 + 5 * (j - k) as i64,
                )
                .unwrap();
            }
            pen_visit(&mut s, i, 3, 0, p, 120).unwrap();
            assert_eq!(s.stock[MILK], 3);
            pen_visit(&mut s, i, 3, 0, p, 121).unwrap();
            pen_visit(&mut s, i, 3, 0, p, 127).unwrap();
            assert_eq!(s.stock[MILK], 10);
        }
    }

    #[test]
    fn oven_batch_survives_reload_partial_collection_and_a_full_bag() {
        let oven = (-1980, 3180);
        let mut s = Stage {
            bag: 2,
            ..Stage::default()
        };
        s.stock[FLOUR] = 20;
        s.stock[BREAD] = 13;
        assert!(pen_visit(&mut s, 6, 4, 44, oven, 100).is_err());
        assert!(pen_visit(&mut s, 6, 4, 40, FIELD, 100).is_err());
        pen_visit(&mut s, 6, 4, 40, oven, 100).unwrap();
        assert_eq!(s.stock[FLOUR], 0);
        assert!(pen_visit(&mut s, 6, 4, 0, oven, 104).is_err());
        let data = borsh::to_vec(&s).unwrap();
        assert_eq!(data.len(), SIZE);
        let mut s = Stage::try_from_slice(&data).unwrap();
        s.bag = 2;
        s.assistant[..4].copy_from_slice(&500u32.to_le_bytes());
        let helper = borsh::to_vec(&(24u8, oven, 113000i64, 0u8)).unwrap();
        assert!(s.timed_visit(6, &helper, 113000, &mut [0; 9]).is_err());
        assert!(pen_visit(&mut s, 6, 4, 40, oven, 113).is_err());
        pen_visit(&mut s, 6, 4, 0, oven, 113).unwrap();
        assert_eq!((s.stock[BREAD], s.jobs[0], s.ready[4]), (15, 8, 115));
        pen_visit(&mut s, 6, 4, 0, oven, 150).unwrap();
        assert_eq!((s.stock[BREAD], s.jobs[0]), (20, 3));
        assert!(pen_visit(&mut s, 6, 4, 0, oven, 151).is_err());
        s.stock[BREAD] = 0;
        pen_visit(&mut s, 6, 4, 0, oven, 300).unwrap();
        assert_eq!((s.stock[BREAD], s.jobs, s.ready[4]), (3, [0; 4], 0));
        assert!(pen_visit(&mut s, 6, 4, 0, oven, 301).is_err());
    }

    #[test]
    fn oven_charges_all_inputs_and_counts_every_cake_at_the_original_speed() {
        let oven = (-1980, 3180);
        let mut s = Stage::default();
        s.stock[FLOUR] = 9;
        s.stock[MILK] = 6;
        s.stock[EGG] = 4;
        s.upgrades[0] = 1;
        assert!(pen_visit(&mut s, 6, 4, 15, oven, 100).is_err());
        pen_visit(&mut s, 6, 4, 11, oven, 100).unwrap();
        assert_eq!([s.stock[FLOUR], s.stock[MILK], s.stock[EGG]], [3, 2, 0]);
        s.upgrades[0] = 2;
        pen_visit(&mut s, 6, 4, 0, oven, 114).unwrap();
        assert_eq!((s.stock[CAKE], s.extra, s.sales), (2, 2, 0));
    }

    #[test]
    fn oven_accepts_each_recipe_independently_of_the_customer() {
        let oven = (-1980, 3180);
        for sales in 0..4 {
            for (k, &[flour, milk, eggs]) in RECIPES.iter().enumerate() {
                let mut s = Stage {
                    sales,
                    ..Stage::default()
                };
                s.stock[FLOUR] = flour;
                s.stock[MILK] = milk;
                s.stock[EGG] = eggs;
                let order = s.order(6, 0);
                assert!(crate::supply::allowed(6, 4, k as u8));
                pen_visit(&mut s, 6, 4, k as u8, oven, 100).unwrap();
                assert_eq!([s.stock[FLOUR], s.stock[MILK], s.stock[EGG]], [0; 3]);
                let ready = 105 + k as i64;
                assert!(pen_visit(&mut s, 6, 4, 0, oven, ready - 1).is_err());
                pen_visit(&mut s, 6, 4, 0, oven, ready).unwrap();
                assert_eq!(s.stock[BREAD + k], 1);
                assert_eq!(s.order(6, 0), order);
            }
        }
    }

    #[test]
    fn baker_needs_paid_shift_and_own_wheat_and_cannot_replay_or_overrun() {
        let mut s = Stage::default();
        s.coins = 2000;
        s.stock[GRAIN] = 6;
        let mut ends = [0; 9];
        let mut run = |s: &mut Stage, kind: u8, p: (i16, i16), t: i64| {
            let k = if kind == 8 { 8u8 } else { 0 };
            let payload = borsh::to_vec(&(kind, p, t * 1000, k)).unwrap();
            let mut copy = s.clone();
            copy.timed_visit(6, &payload, t * 1000, &mut ends)?;
            *s = copy;
            ProgramResult::Ok(())
        };
        let hire = build_site(6, 8).unwrap();
        let mill = (1000, -4230);
        let oven = (-1980, 3180);
        assert!(run(&mut s, 20, FIELD, 98).is_err());
        run(&mut s, 8, hire, 100).unwrap();
        assert_eq!(s.coins, 2000 - UPGRADES[6][8][0]);
        assert!(run(&mut s, 8, hire, 101).is_err());
        assert!(run(&mut s, 22, mill, 104).is_err());
        run(&mut s, 20, FIELD, 106).unwrap();
        assert!(run(&mut s, 20, FIELD, 106).is_err());
        s.assistant[8] = 6;
        run(&mut s, 22, mill, 110).unwrap();
        assert!(run(&mut s, 22, mill, 114).is_err());
        run(&mut s, 22, mill, 115).unwrap();
        assert!(run(&mut s, 24, mill, 118).is_err());
        run(&mut s, 24, oven, 118).unwrap();
        run(&mut s, 24, oven, 123).unwrap();
        assert_eq!(s.assistant[11], 1);
        assert!(run(&mut s, 27, super::super::SALE, 700).is_err());
        run(&mut s, 27, super::super::SALE, 130).unwrap();
        assert_eq!(
            (s.coins, s.sales, s.stock[GRAIN], s.stock[BREAD]),
            (2120 - UPGRADES[6][8][0], 1, 6, 0)
        );
        assert_eq!(s.position, hire);
        run(&mut s, 8, hire, 700).unwrap();
    }
}
