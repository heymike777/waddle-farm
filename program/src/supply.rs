use super::{economy::*, *};
#[path = "warehouse.rs"]
mod warehouse;

pub fn rank(zone: u8) -> u8 {
    ROUTE.iter().position(|&i| i == zone).unwrap_or(10) as u8
}
pub fn price(zone: u8) -> u16 {
    LAND[if zone == 8 { 2 } else { zone as usize }]
}

// All entry points, including signed helper visits, use the same production graph.
pub fn allowed(z: u8, op: u8, k: u8) -> bool {
    let work = if op >= 20 { op - 20 } else { op };
    match work {
        0 => matches!(z, 3 | 7 | 8),
        1 => matches!(z, 2 | 3),
        2 => z == 4,
        3 => z == 5,
        4 => z == 6,
        5 => z == 7,
        7 => true,
        8 => match z {
            4 => k != 1,
            5 => k <= 2 || k == 6,
            6 => k == 0 || k == 8,
            8 => matches!(k, 0 | 4),
            9 => k <= 3 || k == 7,
            _ => true,
        },
        10 => z == 8 && matches!(k, 0 | 4),
        11 => z == 7,
        12 | 13 => matches!(z, 2 | 3),
        14 => z == 3,
        15..=17 => matches!(z, 2 | 3),
        _ => false,
    }
}

// The original 96 retired clock bytes are disjoint from all remaining jobs, shifts,
// shared bag slots and the truck. Layout: 21 bins, 10 settings, 5 routes
// (deadline, next contact, item, amount), two wheat worker clocks & loads.
// Byte 91 marks the extension. Bytes 92..142 hold the five second carts.
// Reuse only retired clocks and the unused dairy counter, never active jobs.
#[derive(Clone)]
struct Stores([u8; 148]);
impl Stores {
    fn copy(&mut self, data: &mut [u8], save: bool) {
        let mut at = 0;
        for [i, k, n] in DEPOTS
            .into_iter()
            .chain(SECOND_ROUTES)
            .chain([WAREHOUSE_SLOTS])
        {
            let start = chapter::range(i as u8).start + k;
            let bytes = &mut data[start..start + n];
            if save {
                bytes.copy_from_slice(&self.0[at..at + n]);
            } else {
                self.0[at..at + n].copy_from_slice(bytes);
            }
            at += n;
        }
        if !save && self.0[91] == 0 {
            self.0[92..].fill(0);
        }
        if !save && self.0[91] != 2 {
            // The former Wheat Fields crew clock is not inventory.
            self.0[144..].fill(0);
            self.0[91] = 2;
        }
    }
    fn get(&self, k: usize) -> u32 {
        u32::from_le_bytes(self.0[k..k + 4].try_into().unwrap())
    }
    fn set(&mut self, k: usize, v: u32) {
        self.0[k..k + 4].copy_from_slice(&v.to_le_bytes());
    }
    fn size(&self, z: usize) -> u8 {
        STORAGE[(self.0[21 + z] & 3) as usize]
    }
    fn reserve(&self, z: usize) -> u8 {
        match self.0[21 + z] >> 4 {
            0 => 0,
            1 => 10,
            _ => self.size(z),
        }
    }
    fn bin(zone: usize, id: usize) -> Result<usize, ProgramError> {
        let j = BINS[zone].iter().position(|&x| x == id).ok_or(INVALID)?;
        Ok(BINS[..zone].iter().map(|b| b.len()).sum::<usize>() + j)
    }
    fn transfer(
        &mut self,
        z: usize,
        id: usize,
        load: &mut u8,
        cap: u8,
        store: bool,
    ) -> ProgramResult {
        let k = Self::bin(z, id)?;
        if store {
            let n = (*load).min(self.size(z).saturating_sub(self.0[k]));
            *load -= n;
            self.0[k] += n;
        } else {
            let n = self.0[k].min(cap.saturating_sub(*load));
            *load += n;
            self.0[k] -= n;
        }
        Ok(())
    }
    fn slot(z: usize, second: bool) -> Result<usize, ProgramError> {
        let index = COURIERS
            .iter()
            .position(|&i| i as usize == z)
            .ok_or(INVALID)?;
        Ok(if second { 92 } else { 31 } + 10 * index)
    }
    // Same coverage comparison as cargo() in the browser. Incoming goods
    // reserve room on the destination shelf until they are unloaded.
    #[inline(never)]
    fn request(&self, z: usize, second: bool, s: &Stage) -> Result<(usize, u8), ProgramError> {
        let other = Self::slot(z, !second)?;
        let mut best = None;
        let mut weight = 0u16;
        let mut stocked = 0u16;
        for (j, &id) in BINS[z].iter().skip(usize::from(z != 9)).enumerate() {
            let from = BINS.iter().position(|b| b[0] == id).ok_or(INVALID)?;
            let available = self.0[Self::bin(from, id)?].saturating_sub(self.reserve(from));
            let incoming = if self.0[other + 8] as usize == id {
                self.0[other + 9]
            } else {
                0
            };
            let here = self.0[Self::bin(z, id)?].saturating_add(incoming);
            let n = available
                .min(self.size(z).saturating_sub(here))
                .min(CART[((self.0[21 + z] >> 2) & 3) as usize]);
            if n == 0 {
                continue;
            }
            let need = u16::from(match z {
                2 => 1,
                4 => 3,
                5 => chapter::DAIRY[j],
                6 => chapter::RECIPES[(s.sales % 4) as usize][[0, 2, 1][j]],
                9 => s.order(9, j)[0].1,
                _ => return Err(INVALID),
            });
            let have =
                u16::from(here) + u16::from((s.assistant[8 + id / 2] >> ((id % 2) * 4)) & 15);
            if best.is_none()
                || (need > 0 && weight == 0)
                || (weight > 0 && have * weight < stocked * need)
                || (need == 0 && weight == 0 && have < stocked)
            {
                best = Some((id, n));
                weight = need;
                stocked = have;
            }
        }
        best.ok_or(INVALID)
    }
    fn route(
        &mut self,
        z: usize,
        op: u8,
        id: usize,
        t: u32,
        second: bool,
        s: &Stage,
    ) -> ProgramResult {
        let k = Self::slot(z, second)?;
        let product = if op == 6 { id } else { self.0[k + 8] as usize };
        let source = BINS.iter().position(|b| b[0] == product).ok_or(INVALID)?;
        check(source != z && rank(source as u8) < rank(z as u8) && self.get(k + 4) <= t)?;
        let src = Self::bin(source, product)?;

        let eta = t
            .checked_add(3 + 3 * u32::from(rank(z as u8).abs_diff(rank(source as u8))))
            .ok_or(INVALID)?;
        if op == 6 {
            check(self.get(k) > t && self.0[k + 9] == 0)?;
            let (item, n) = self.request(z, second, s)?;
            check(item == id)?;
            self.0[src] -= n;
            self.0[k + 8] = id as u8;
            self.0[k + 9] = n;
            self.set(k + 4, eta);
        } else {
            let mut n = self.0[k + 9];
            check(n > 0)?;
            self.transfer(z, product, &mut n, 0, true)?;
            self.0[k + 9] = n;
            if n == 0 {
                self.set(k + 4, eta)
            }
        }
        Ok(())
    }
}
impl Farm {
    #[inline(never)]
    pub(super) fn link(&mut self, data: &mut [u8]) -> ProgramResult {
        if self.version != 3 || self.fields[0].land.tag == 3 {
            return Ok(());
        }
        let l = &mut self.fields[0].land;
        if (2..8).contains(&l.frontier) {
            if l.frontier == 7 {
                let refund = l.paid;
                l.paid = 0;
                self.fields[0].coins = self.fields[0]
                    .coins
                    .checked_add(u32::from(refund))
                    .ok_or(INVALID)?;
            }
            l.frontier += 1;
        }
        l.tag = 3;
        let mut coop = Stage::try_from_slice(&data[chapter::range(2)])?;
        for i in [5, 6, 8, 9] {
            let mut s = Stage::try_from_slice(&data[chapter::range(i)])?;
            s.load_facilities(i, &self.fields);
            for (j, job) in s.jobs.iter_mut().enumerate() {
                if *job == 0 || (i == 6 && j == 3) || (i == 5 && j == 2) {
                    continue;
                }
                let stock = s.stock.get_mut((*job >> 4) as usize).ok_or(INVALID)?;
                *stock = stock.saturating_add(*job & 15);
                *job = 0;
            }
            if i != 9 {
                coop.stalls[1] = coop.stalls[1].saturating_add(
                    u16::from_le_bytes([s.annex[1], s.annex[2]]) + s.site.count_ones() as u16,
                );
                s.stock[0] = s.stock[0].saturating_add(s.annex[0]);
                s.annex[..3].fill(0);
                s.site = 0;
                for (j, k) in [0, 1, 4].into_iter().enumerate() {
                    coop.upgrades[k] = coop.upgrades[k].max(s.level(HENS[i as usize] as usize + j));
                }
            }
            if i == 6 || i == 9 {
                let barn = &mut data[chapter::range(5)];
                for j in 0..3 {
                    barn[32 + j] = barn[32 + j].max(s.level(COWS[i as usize] as usize + j));
                }
            }
            if i == 5 {
                s.stock[2] = s.stock[2].saturating_add(s.delivered[1]);
                s.stock[1] = s.stock[1].saturating_add(s.delivered[2]);
                s.delivered[1..].fill(0)
            }
            if i == 8 {
                let id = if s.sales % 4 == 3 { 2 } else { 6 };
                s.stock[id] = s.stock[id].saturating_add(s.delivered[0]);
                s.delivered.fill(0)
            }
            s.save_facilities(i, &mut self.fields);
            s.serialize(&mut &mut data[chapter::range(i)])?;
        }
        coop.serialize(&mut &mut data[chapter::range(2)])?;
        Stores([0; 148]).copy(data, true);
        Ok(())
    }

    #[inline(never)]
    pub(super) fn supply(&mut self, data: &mut [u8], payload: &[u8], now: i64) -> ProgramResult {
        if payload.len() == 19 {
            return self.warehouse(data, payload, now);
        }
        check(payload.len() == 15)?;
        let zone = payload[0];
        let z = zone as usize;
        let Action {
            kind: op,
            position,
            at,
        } = Action::try_from_slice(&payload[1..14])?;
        let second = op >= 14;
        let op = match op {
            14 => 4,
            15 => 6,
            16 => 7,
            _ => op,
        };
        check(
            rank(zone) <= self.fields[0].land.frontier
                && op <= 13
                && at >= now - 20000
                && at <= now + 2000,
        )?;
        let t = u32::try_from(now / 1000).map_err(|_| INVALID)?;
        let mut d = Stores([0; 148]);
        d.copy(data, false);
        d.unify_capacity();
        if !matches!(op, 10 | 13) {
            let site = match op {
                0..=5 => op as usize,
                6 | 8 | 11 => 0,
                _ => 1,
            };
            let [x, y] = if z == 0 || op == 6 && payload[14] == 1 {
                *[[-4500, 2400], [-2650, 2400], [-4500, 4550], [-2650, 4550]]
                    .get(site)
                    .ok_or(INVALID)?
            } else {
                DEPOT_SITES[site]
            };
            check(near(position, (x, y), 650))?;
        }
        let mut s = if zone >= 2 {
            Stage::try_from_slice(&data[chapter::range(zone)])?
        } else {
            Stage::default()
        };
        s.load_facilities(zone, &self.fields);
        if op == 6 || op == 7 {
            d.route(z, op, usize::from(payload[14]), t, second, &s)?;
            d.copy(data, true);
            return Ok(());
        }
        if op < 6 {
            check(zone == self.active)?;
            let bag = capacity(self.fields[0].bag);
            let coins = if z < 2 {
                let f = &mut self.fields[z];
                let last = f.at.max(f.hand_at);
                check(
                    at >= last
                        && near(
                            position,
                            f.position,
                            (at - f.at).min(20000) * 625 / 100 + 30,
                        ),
                )?;
                for timer in &mut f.grow_ms {
                    *timer = timer.saturating_sub((at - last).min(65535) as u16);
                }
                f.position = position;
                f.at = at;
                &mut f.coins
            } else {
                check(
                    at >= s.last
                        && near(
                            position,
                            s.position,
                            (at - s.last).min(20000) * 625 / 100 + 30,
                        ),
                )?;
                s.position = position;
                s.last = at;
                &mut s.coins
            };
            let flags = d.0[21 + z];
            match op {
                0 | 1 => {
                    for &id in BINS[z] {
                        let load = if z < 2 {
                            &mut self.fields[z].inventory
                        } else {
                            &mut s.stock[id]
                        };
                        d.transfer(z, id, load, bag, op == 0)?;
                    }
                }
                3 => d.0[21 + z] = (flags & 15) | ((((flags >> 4) + 1) % 3) << 4),
                2 | 4 | 5 => {
                    let j = match op {
                        2 => 0,
                        5 => 1,
                        _ => 2,
                    };
                    let level = if j == 2 {
                        u8::from(second)
                    } else {
                        (flags >> (2 * j)) & 3
                    };
                    let cost = *SUPPLY_COST[j].get(level as usize).ok_or(INVALID)?;
                    *coins = coins.checked_sub(cost).ok_or(INVALID)?;
                    if j != 0 {
                        let k = Stores::slot(z, second)?;
                        if op == 4 {
                            if second {
                                check(d.get(Stores::slot(z, false)?) > t)?;
                            }
                            check(t >= d.get(k))?;
                            d.set(k, t.checked_add(SHIFT).ok_or(INVALID)?);
                        }
                    }
                    if j < 2 {
                        d.0[21 + z] += 1 << (2 * j);
                    }
                }
                _ => return Err(INVALID),
            }
        } else if op <= 9 {
            let put = op == 8;
            if z < 2 {
                let f = &mut self.fields[z];
                check(put && f.worker && t < f.until)?;
                d.transfer(z, BINS[z][0], &mut f.cargo, 0, true)?;
            } else if z < 4 {
                let r = usize::from(put);
                check(
                    (put || z == 2)
                        && t < self.fields[0].shifts[2 * (z - 2) + r]
                        && t.saturating_sub(s.hand_time(r)) >= 2,
                )?;
                d.transfer(z, if put { z } else { 0 }, &mut s.jobs[r + 1], 6, put)?;
                s.set_hand_time(r, t);
            } else {
                check(HELPERS[z] >= 0)?;
                let end = u32::from_le_bytes(s.assistant[..4].try_into().unwrap());
                let last = u32::from_le_bytes(s.assistant[4..8].try_into().unwrap());
                check(t < end && t.saturating_sub(last) >= 2)?;
                for (j, &id) in BINS[z].iter().enumerate() {
                    if put && (j != 0 || z == 9) || !put && (z == 7 || j == 0 && z != 9) {
                        continue;
                    }
                    let k = 8 + id / 2;
                    let shift = (id % 2) * 4;
                    let mut n = (s.assistant[k] >> shift) & 15;
                    d.transfer(z, id, &mut n, 10, put)?;
                    s.assistant[k] = (s.assistant[k] & !(15 << shift)) | (n << shift);
                }
                s.assistant[4..8].copy_from_slice(&t.to_le_bytes());
            }
        } else {
            let r = usize::from(op >= 12);
            check(
                z == 8
                    && s.flags & (1 << (r * 4)) != 0
                    && t < self.fields[0].shifts[4 + r * 4]
                    && t.saturating_sub(d.get(81 + r * 4)) >= 2,
            )?;
            d.set(81 + r * 4, t);
            let mut n = d.0[89 + r];
            match op {
                10 | 13 => {
                    let old = s.stock[0];
                    s.stock[0] = n;
                    if r == 0 {
                        let pos = s.position;
                        s.position = position;
                        s.double_wheat = data[chapter::range(4).start + 33] != 0
                            || data[chapter::range(6).start + 33] != 0;
                        s.harvest(8, 0, t)?;
                        s.position = pos;
                    } else {
                        check(near(position, SALE, 930))?;
                        s.ship(8, 0)?;
                        s.update_stars(8);
                    }
                    n = s.stock[0];
                    s.stock[0] = old;
                }
                11 => d.transfer(z, 0, &mut n, 0, true)?,
                12 => {
                    let k = Stores::bin(z, 0)?;
                    let take = d.0[k].saturating_sub(d.reserve(z)).min(10 - n);
                    n += take;
                    d.0[k] -= take;
                }
                _ => return Err(INVALID),
            }
            d.0[89 + r] = n;
        }
        if z >= 2 {
            s.save_facilities(zone, &mut self.fields);
            s.serialize(&mut &mut data[chapter::range(zone)])?;
        }
        d.copy(data, true);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn linked_estate_preserves_progress_once() {
        let mut f = Farm {
            version: 3,
            ..Farm::default()
        };
        let l = &mut f.fields[0].land;
        l.frontier = 7;
        l.paid = 607;
        l.tag = 2;
        let mut data = [0; chapter::LENGTH];
        let mut village = Stage::default();
        village.jobs = [0, 0x42, 0x53, 0x61];
        village.upgrades[2] = 2;
        village.site = 3;
        village
            .serialize(&mut &mut data[chapter::range(6)])
            .unwrap();
        f.link(&mut data).unwrap();
        let before = data;
        f.link(&mut data).unwrap();
        assert_eq!(before, data);
        assert_eq!(f.fields[0].land.frontier, 8);
        assert_eq!(f.fields[0].coins, 607);
        let coop = Stage::try_from_slice(&data[chapter::range(2)]).unwrap();
        assert_eq!((coop.upgrades[0], coop.stalls[1]), (2, 2));
        let v = Stage::try_from_slice(&data[chapter::range(6)]).unwrap();
        assert_eq!((v.jobs, v.stock[4], v.stock[5]), ([0, 0, 0, 0x61], 2, 3));
    }

    #[test]
    fn all_routes_respect_time_reserve_and_one_unload() {
        for &dest in &COURIERS {
            let z = dest as usize;
            for &id in BINS[z].iter().skip(usize::from(z != 9)) {
                let src = BINS.iter().position(|b| b[0] == id).unwrap();
                let mut d = Stores([0; 148]);
                d.0[91] = 2;
                let k = Stores::bin(src, id).unwrap();
                d.0[21 + src] = 16;
                d.0[k] = 17;
                assert!(d.route(z, 6, id, 100, false, &Stage::default()).is_err());
                d.set(
                    31 + 10 * COURIERS.iter().position(|&i| i == dest).unwrap(),
                    101,
                );
                d.route(z, 6, id, 100, false, &Stage::default()).unwrap();
                assert_eq!(d.0[k], 12);
                assert!(d.route(z, 7, id, 100, false, &Stage::default()).is_err());
                let mut data = [0; chapter::LENGTH];
                d.copy(&mut data, true);
                let mut next = Stores([0; 148]);
                next.copy(&mut data, false);
                assert_eq!(d.0, next.0);
                next.route(z, 7, id, 150, false, &Stage::default()).unwrap();
                assert!(next.route(z, 7, id, 150, false, &Stage::default()).is_err());
                assert_eq!(next.0[Stores::bin(z, id).unwrap()], 5);
                assert!(next.route(z, 6, id, 200, false, &Stage::default()).is_err());
            }
        }
    }

    #[test]
    fn coverage_routes_match_orders_and_account_for_other_cart() {
        let mut d = Stores([0; 148]);
        let mut s = Stage::default();
        for src in [0, 2, 4, 5, 6, 7, 8] {
            d.0[Stores::bin(src, BINS[src][0]).unwrap()] = 20;
        }
        let w = Stores::bin(5, 0).unwrap();
        let c = Stores::bin(5, 1).unwrap();
        d.0[w] = 7;
        d.0[c] = 4;
        assert_eq!(d.request(5, false, &s).unwrap(), (0, 5));
        s.assistant[8] = 4;
        assert_eq!(d.request(5, false, &s).unwrap(), (1, 5));
        s.assistant[8] = 0;
        for (id, n) in [(4, 5), (2, 4), (5, 3)] {
            d.0[Stores::bin(6, id).unwrap()] = n;
        }
        for (sales, id) in [4, 4, 5, 5].into_iter().enumerate() {
            s.sales = sales as u32;
            assert_eq!(d.request(6, false, &s).unwrap(), (id, 5));
        }
        s.stalls[2] = 9;
        for &id in BINS[9] {
            d.0[Stores::bin(9, id).unwrap()] = if id == 6 { 6 } else { 4 };
        }
        assert_eq!(d.request(9, false, &s).unwrap(), (6, 5));
        assert_eq!(Stores::slot(5, true).unwrap(), 112);
        d.set(Stores::slot(5, false).unwrap(), 160);
        d.set(Stores::slot(5, true).unwrap(), 180);
        d.route(5, 6, 0, 100, false, &s).unwrap();
        assert!(d.route(5, 6, 0, 101, true, &s).is_err());
        d.route(5, 6, 1, 101, true, &s).unwrap();
        d.route(5, 7, 0, 200, true, &s).unwrap();
        d.route(5, 7, 0, 200, false, &s).unwrap();
        assert_eq!((d.0[w], d.0[c]), (12, 9));
    }

    #[test]
    fn second_cart_never_reuses_old_clocks_or_overwrites_a_live_station() {
        let mut data = [0; chapter::LENGTH];
        let mut old = Stores([0; 148]);
        old.0[96..].fill(255);
        old.copy(&mut data, true);
        let mut d = Stores([0; 148]);
        d.copy(&mut data, false);
        assert!(d.0[92..].iter().all(|&b| b == 0));
        for &zone in &COURIERS {
            let z = zone as usize;
            let id = BINS[z][usize::from(z != 9)];
            let src = BINS.iter().position(|b| b[0] == id).unwrap();
            d.0[Stores::bin(src, id).unwrap()] = 20;
            d.0[Stores::bin(z, id).unwrap()] = 13;
            for second in [false, true] {
                d.set(Stores::slot(z, second).unwrap(), 700);
                d.route(z, 6, id, 100, second, &Stage::default()).unwrap();
            }
            assert_eq!(d.0[Stores::slot(z, true).unwrap() + 9], 2);
            d.copy(&mut data, true);
            let mut next = Stores([0; 148]);
            next.copy(&mut data, false);
            assert_eq!(d.0, next.0);
            d.route(z, 7, id, 800, true, &Stage::default()).unwrap();
            assert!(d.route(z, 7, id, 800, true, &Stage::default()).is_err());
            d.route(z, 7, id, 800, false, &Stage::default()).unwrap();
            assert_eq!(d.0[Stores::bin(z, id).unwrap()], 20);
            d.0[Stores::bin(src, id).unwrap()] = 0;
        }
        for (zone, slot) in [(2, 1), (4, 2), (5, 3), (6, 4), (7, 4), (8, 0)] {
            let mut s = Stage::try_from_slice(&data[chapter::range(zone)]).unwrap();
            s.ready[slot] = 1234567;
            s.serialize(&mut &mut data[chapter::range(zone)]).unwrap();
            d.copy(&mut data, true);
            let after = Stage::try_from_slice(&data[chapter::range(zone)]).unwrap();
            assert_eq!(after.ready[slot], 1234567);
        }
    }

    #[test]
    fn supply_wire_debits_once_and_rejects_mismatched_sites() {
        let mut f = Farm {
            version: 3,
            active: 2,
            ..Farm::default()
        };
        f.fields[0].land.frontier = 3;
        let mut data = [0; chapter::LENGTH];
        let mut coop = Stage {
            coins: 1000,
            ..Stage::default()
        };
        coop.stock[0] = 6;
        coop.serialize(&mut &mut data[chapter::range(2)]).unwrap();
        let mut visit = |op: u8, site: usize, t: i64| {
            let mut a = [0u8; 15];
            a[0] = 2;
            a[1] = op;
            let [x, z] = DEPOT_SITES[site];
            a[2..4].copy_from_slice(&x.to_le_bytes());
            a[4..6].copy_from_slice(&z.to_le_bytes());
            a[6..14].copy_from_slice(&t.to_le_bytes());
            f.supply(&mut data, &a, t)
        };
        assert!(visit(4, 0, 5000).is_err());
        visit(4, 4, 5000).unwrap();
        assert!(visit(4, 4, 6000).is_err());
        assert!(visit(14, 0, 6000).is_err());
        visit(14, 4, 6000).unwrap();
        assert!(visit(14, 4, 7000).is_err());
        visit(0, 0, 8000).unwrap();
        visit(1, 1, 10000).unwrap();
        let s = Stage::try_from_slice(&data[chapter::range(2)]).unwrap();
        assert_eq!((s.coins, s.stock[0]), (880, 6));
        for z in [2, 4, 5, 6, 9] {
            assert!(!allowed(z, 0, 0));
            assert!(!allowed(z, 20, 0));
        }
    }
}
