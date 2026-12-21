use super::{check, ProgramResult, Stage, EGG, GRAIN, HENS, INVALID};
use crate::Field;

// Each worker owns a deadline, last contact and twelve four-bit counts.
// Positions in each field's existing 44-byte reserve (profile bytes 229 and 428).
fn worker(zone: u8) -> Option<(usize, usize)> {
    match zone {
        4 => Some((0, 0)),
        5 => Some((0, 14)),
        6 => Some((0, 28)),
        7 => Some((1, 0)),
        9 => Some((1, 14)),
        _ => None,
    }
}
fn facilities(zone: u8) -> Option<usize> {
    match zone {
        5 => Some(28),
        6 => Some(32),
        8 => Some(36),
        9 => Some(40),
        _ => None,
    }
}
impl Stage {
    pub fn load_facilities(&mut self, i: u8, fields: &[Field; 2]) {
        if let Some((j, p)) = worker(i) {
            self.assistant
                .copy_from_slice(&fields[j].reserved.as_flattened()[p..p + 14]);
        }
        if let Some(p) = facilities(i) {
            self.annex
                .copy_from_slice(&fields[1].reserved.as_flattened()[p..p + 4]);
        }
    }
    pub fn save_facilities(&self, i: u8, fields: &mut [Field; 2]) {
        if let Some((j, p)) = worker(i) {
            fields[j].reserved.as_flattened_mut()[p..p + 14].copy_from_slice(&self.assistant);
        }
        if let Some(p) = facilities(i) {
            fields[1].reserved.as_flattened_mut()[p..p + 4].copy_from_slice(&self.annex);
        }
    }
    pub(crate) fn level(&self, k: usize) -> u8 {
        if k < 6 {
            self.upgrades[k]
        } else {
            (self.annex[3] >> ((k - 6) * 4)) & 15
        }
    }
    // Project the mixed farm's feed and storage into the ordinary hen clock.
    // The parent stage keeps its own crop timers, recipe flags and stall orders.
    #[inline(never)]
    pub(super) fn mixed_coop(&mut self, i: u8, op: u8, k: usize, t: u32) -> ProgramResult {
        let j = HENS[i as usize] as usize;
        let mut pen = Stage::default();
        pen.upgrades[0] = self.level(j);
        pen.upgrades[1] = self.level(j + 1);
        pen.upgrades[4] = self.level(j + 2);
        pen.stalls[0] = self.annex[0] as u16;
        pen.stalls[1] = u16::from_le_bytes([self.annex[1], self.annex[2]]);
        pen.site = self.site;
        pen.ready[1] = self.ready[1];
        pen.jobs[0] = self.jobs[0];
        pen.settle_pen(false, t)?;
        if op == 8 {
            self.buy(i, k)?;
            pen.upgrades[1] = self.level(j + 1);
            pen.upgrades[4] = self.level(j + 2);
        }
        if op == 12 || op == 9 {
            for n in 0..6 {
                if (op == 9 || k == n) && pen.site & (1 << n) != 0 && self.room(EGG) > 0 {
                    pen.site &= !(1 << n);
                    self.add(EGG, 1)?;
                } else if op == 12 && k == n {
                    return Err(INVALID);
                }
            }
        }
        if op == 13 || op == 9 {
            let take = pen.stalls[1].min(self.room(EGG).into());
            check(take > 0 || op == 9)?;
            pen.stalls[1] -= take;
            self.add(EGG, take as u8)?;
        }
        if op == 1 || op == 9 {
            let space = 600u16
                .saturating_sub(pen.stalls[1] + u16::from(pen.jobs[0] & 15))
                .min(60)
                .saturating_sub(pen.stalls[0]);
            let feed = self.stock[GRAIN]
                .min(space as u8)
                .min(if op == 9 { 3 } else { 60 });
            check(feed > 0 || op == 9)?;
            self.take(GRAIN, feed)?;
            pen.stalls[0] += u16::from(feed);
        }
        if pen.pen_space(false, 0) == 0 && pen.jobs[0] == 0 {
            pen.ready[1] = 0;
        } else if pen.ready[1] == 0 && pen.stalls[0] > 0 {
            pen.ready[1] = t.checked_add(pen.pen_delay(false)).ok_or(INVALID)?;
        }
        self.annex[0] = pen.stalls[0] as u8;
        self.annex[1..3].copy_from_slice(&pen.stalls[1].to_le_bytes());
        self.site = pen.site;
        self.ready[1] = pen.ready[1];
        self.jobs[0] = pen.jobs[0];
        Ok(())
    }
    #[inline(never)]
    pub(super) fn assist(&mut self, i: u8, payload: &[u8], now: i64) -> ProgramResult {
        let mut a = [0u8; 14];
        a.copy_from_slice(payload);
        a[0] -= 20;
        check(matches!(a[0], 0..=7 | 12 | 13))?;
        if i == 6 && a[0] == 4 {
            check(a[13] < 4 && self.jobs[0] == 0)?;
        }
        let t = i64::from_le_bytes(a[5..13].try_into().unwrap());
        let at = u32::try_from(t / 1000).map_err(|_| INVALID)?;
        let end = u32::from_le_bytes(self.assistant[..4].try_into().unwrap());
        let last = u32::from_le_bytes(self.assistant[4..8].try_into().unwrap());
        check(
            t >= self.last
                && at.saturating_sub(last) >= 2
                && at < end
                && now / 1000 < i64::from(end),
        )?;
        // Never swap the bytes used for packed crop cooldowns.
        let products: &[usize] = match i {
            4 => &[0, 4],
            5 => &[0, 1, 2, 5],
            6 => &[0, 2, 4, 5, 6, 7, 8, 9],
            7 => &[10, 11],
            9 => &[0, 1, 4, 5, 6, 11],
            _ => return Err(INVALID),
        };
        let (stock, bag, pos, last_time) = (self.stock, self.bag, self.position, self.last);
        self.bag = 0;
        for &k in products {
            self.stock[k] = (self.assistant[8 + k / 2] >> (4 * (k % 2))) & 15;
        }
        self.last = 0;
        self.visit(i, &a, now)?;
        self.assistant[4..8].copy_from_slice(&at.to_le_bytes());
        self.assistant[8..].fill(0);
        for &k in products {
            check(self.stock[k] <= 10)?;
            self.assistant[8 + k / 2] |= self.stock[k] << (4 * (k % 2));
            self.stock[k] = stock[k];
        }
        self.position = pos;
        self.last = last_time;
        self.bag = bag;
        Ok(())
    }
}
