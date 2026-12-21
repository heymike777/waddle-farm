use super::{check, ProgramResult, Stage, BREAD, CAKE, EGG, FLOUR, INVALID, MILK, RECIPES};

#[derive(Clone, Copy, Default)]
struct Batch {
    recipe: u8,
    quantity: u8,
    speed: u8,
}
impl Batch {
    fn interval(self) -> u32 {
        u32::from(5 + self.recipe - self.speed)
    }
    fn duration(self) -> u32 {
        self.interval() * u32::from(self.quantity)
    }
}

impl Stage {
    // Keep the first batch in its original form. The other three use the
    // retired Honeybread feed and egg bytes (FD1 460..463), with two bits
    // per speed upgrade in jobs[2]. ready[0..4] belongs to the supply network.
    #[inline(never)]
    pub(super) fn oven_queue(&mut self, arg: u8, now: u32) -> ProgramResult {
        let mut queue = [Batch::default(); 4];
        let mut start = now;
        let mut count = 0;
        if self.jobs[3] != 0 {
            check(self.jobs[0] != 0 && self.jobs[1] != 0)?;
            let recipe = (self.jobs[3] >> 4)
                .checked_sub(BREAD as u8)
                .ok_or(INVALID)?;
            check(recipe < 4)?;
            queue[0] = Batch {
                recipe,
                quantity: self.jobs[0],
                speed: (5 + recipe).checked_sub(self.jobs[1]).ok_or(INVALID)?,
            };
            start = self.ready[4]
                .checked_sub(queue[0].interval())
                .ok_or(INVALID)?;
            count = 1;
            for j in 0..3 {
                let code = self.annex[j];
                if code == 0 {
                    break;
                }
                queue[count] = Batch {
                    recipe: code & 3,
                    quantity: code >> 2,
                    speed: (self.jobs[2] >> (2 * j)) & 3,
                };
                count += 1;
            }
        }
        let mut end = start;
        let mut kept = 0;
        let mut remaining = 0;
        let mut collected = false;
        for i in 0..count {
            let mut batch = queue[i];
            let finish = end.checked_add(batch.duration()).ok_or(INVALID)?;
            if arg == 0 {
                let item = BREAD + usize::from(batch.recipe);
                let ready = now.saturating_sub(end) / batch.interval();
                let n = u32::from(batch.quantity.min(self.room(item))).min(ready) as u8;
                if n != 0 {
                    self.add(item, n)?;
                    self.flags |= 1 << batch.recipe;
                    if item == CAKE {
                        self.extra = self.extra.checked_add(u32::from(n)).ok_or(INVALID)?;
                    }
                    batch.quantity -= n;
                    collected = true;
                }
            }
            if batch.quantity > 0 {
                queue[kept] = batch;
                kept += 1;
                remaining += batch.duration();
            }
            end = finish;
        }
        if arg == 0 {
            check(collected)?;
            // Removing any ready items shortens only the elapsed part of the
            // schedule, even if a different product was blocked by a full bag.
            start = end.checked_sub(remaining).ok_or(INVALID)?;
        } else {
            check(arg >= 4 && kept < 4)?;
            let batch = Batch {
                recipe: arg & 3,
                quantity: arg >> 2,
                speed: self.upgrades[0],
            };
            check(self.room(BREAD + usize::from(batch.recipe)) > 0)?;
            let [f, m, e] = RECIPES[usize::from(batch.recipe)];
            self.take(FLOUR, f * batch.quantity)?;
            self.take(MILK, m * batch.quantity)?;
            self.take(EGG, e * batch.quantity)?;
            // No idle credit when appending to a finished queue.
            start = end.max(now).checked_sub(remaining).ok_or(INVALID)?;
            end.max(now).checked_add(batch.duration()).ok_or(INVALID)?;
            queue[kept] = batch;
            kept += 1;
        }
        self.jobs = [0; 4];
        self.ready[4] = 0;
        self.annex[..3].fill(0);
        if kept > 0 {
            let head = queue[0];
            self.jobs[0] = head.quantity;
            self.jobs[1] = head.interval() as u8;
            self.jobs[3] = ((BREAD as u8 + head.recipe) << 4) | 1;
            self.ready[4] = start.checked_add(head.interval()).ok_or(INVALID)?;
            for j in 0..kept - 1 {
                let batch = queue[j + 1];
                self.annex[j] = (batch.quantity << 2) | batch.recipe;
                self.jobs[2] |= batch.speed << (2 * j);
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use borsh::BorshDeserialize;

    #[test]
    fn mixed_queue_roundtrips_and_full_bread_does_not_block_cake() {
        let mut s = Stage {
            bag: 5,
            ..Stage::default()
        };
        s.stock[FLOUR] = 35;
        s.stock[EGG] = 10;
        s.stock[MILK] = 10;
        s.stock[BREAD] = 34;
        s.annex[3] = 0x12;
        s.oven_queue(40, 100).unwrap();
        s.oven_queue(23, 103).unwrap();
        assert_eq!([s.stock[FLOUR], s.stock[MILK], s.stock[EGG]], [0; 3]);
        let mut fields = [crate::Field::default(), crate::Field::default()];
        s.save_facilities(6, &mut fields);
        let mut s = Stage::try_from_slice(&borsh::to_vec(&s).unwrap()).unwrap();
        s.load_facilities(6, &fields);
        s.bag = 5;
        assert_eq!(s.annex, [23, 0, 0, 0x12]);
        s.oven_queue(0, 158).unwrap();
        assert_eq!((s.stock[BREAD], s.stock[CAKE], s.extra), (35, 1, 1));
        assert!(s.oven_queue(0, 165).is_err());
        s.oven_queue(0, 190).unwrap();
        assert_eq!((s.stock[CAKE], s.extra, s.jobs[0]), (5, 5, 9));
        s.stock[BREAD] = 0;
        s.oven_queue(0, 192).unwrap();
        assert_eq!((s.stock[BREAD], s.flags, s.jobs), (9, 9, [0; 4]));
        assert_eq!(s.annex, [0, 0, 0, 0x12]);
    }

    #[test]
    fn appending_caps_at_four_and_never_credits_idle_time() {
        let mut s = Stage {
            bag: 3,
            ..Stage::default()
        };
        s.stock[FLOUR] = 25;
        s.stock[EGG] = 5;
        s.stock[MILK] = 5;
        s.oven_queue(5, 100).unwrap();
        s.upgrades[0] = 1;
        s.oven_queue(6, 160).unwrap();
        s.upgrades[0] = 2;
        s.oven_queue(8, 160).unwrap();
        s.oven_queue(12, 160).unwrap();
        assert!(s.oven_queue(4, 160).is_err());
        assert_eq!(s.stock[FLOUR], 12);
        s.oven_queue(0, 160).unwrap();
        assert_eq!(s.ready[4], 166);
        assert!(s.oven_queue(0, 165).is_err());
        s.oven_queue(0, 181).unwrap();
        assert_eq!(&s.stock[BREAD..=CAKE], &[5, 1, 1, 0]);
        assert_eq!(s.flags, 7);
    }
}
