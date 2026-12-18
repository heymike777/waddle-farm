use super::economy::{BONUS, DOCK, GOODS, LOADS, RATES, SHARED};
use super::{chapter, check, near, Action, Farm, ProgramResult, INVALID};
use borsh::BorshDeserialize;

fn week(day: u16) -> u32 {
    (u32::from(day) + 3) / 7 // Unix day zero was Thursday.
}

// Ten four-bit counters. A new shipment can only consume the outstanding
// part of an order from real backpack slots, never timer or helper bytes.
impl Farm {
    #[inline(never)]
    pub(super) fn unload(&mut self, data: &mut [u8], payload: &[u8], now: i64) -> ProgramResult {
        check(self.version == 3 && self.active == 0 && payload.len() == 15)?;
        let action = Action::try_from_slice(&payload[..13])?;
        let day = u16::try_from(now / 86_400_000).map_err(|_| INVALID)?;
        let expected = u16::from_le_bytes([payload[13], payload[14]]);
        let garden = &self.fields[0];
        let last = garden.at.max(garden.hand_at);
        check(
            action.kind == 0
                && near(action.position, (DOCK[0], DOCK[1]), 780)
                && action.at >= now - 20000
                && action.at <= now + 2000
                && action.at >= last
                && near(
                    action.position,
                    garden.position,
                    (action.at - garden.at).min(20000) * 625 / 100 + 30,
                ),
        )?;
        // Never charge a new manifest for an in-flight delivery at midnight.
        if expected != day {
            return check(expected.checked_add(1) == Some(day) && now % 86_400_000 < 20000);
        }
        let ledger = &self.fields[1];
        let old_day = u16::from_le_bytes([ledger.land.tag, ledger.land.frontier]);
        check(day >= old_day)?;
        let mut points = ledger.land.paid;
        let mut previous = u16::from_le_bytes(ledger.checkpoint.reserved);
        if week(day) != week(old_day) {
            previous = if week(day) == week(old_day) + 1 {
                points
            } else {
                0
            };
            points = 0;
        }
        let mut counts = [0u8; 5];
        if old_day == day {
            counts[..4].copy_from_slice(&ledger.checkpoint.revision.to_le_bytes());
            counts[4] = ledger.checkpoint.count;
        }
        let manifest = &LOADS[usize::from(day) % LOADS.len()];
        let mut earned = 0u16;
        let mut full = true;
        for (i, &id) in GOODS.iter().enumerate() {
            let shift = 4 * (i % 2);
            let packed = &mut counts[i / 2];
            let mut due = manifest[i]
                .checked_sub((*packed >> shift) & 15)
                .ok_or(INVALID)?;
            let before = due;
            let mut take = |stock: &mut u8| {
                let n = due.min(*stock);
                *stock -= n;
                due -= n;
            };
            // share_goods has already pooled every carrot into garden zero.
            match id {
                1 => take(&mut self.fields[0].inventory),
                12 => take(&mut self.fields[1].inventory),
                3 => take(&mut data[chapter::range(3).start + 20 + id]),
                10 => take(&mut data[chapter::range(7).start + 20 + id]),
                _ => {
                    for &zone in SHARED[id] {
                        take(&mut data[chapter::range(zone).start + 20 + id]);
                    }
                }
            }
            let moved = before - due;
            *packed += moved << shift;
            earned += u16::from(moved) * RATES[i];
            full &= due == 0;
        }
        check(earned > 0)?;
        if full {
            earned += BONUS;
        }
        let ledger = &mut self.fields[1];
        [ledger.land.tag, ledger.land.frontier] = day.to_le_bytes();
        ledger.land.paid = points.checked_add(earned).ok_or(INVALID)?;
        ledger.checkpoint.reserved = previous.to_le_bytes();
        ledger.checkpoint.revision =
            u32::from_le_bytes(counts[..4].try_into().map_err(|_| INVALID)?);
        ledger.checkpoint.count = counts[4];
        let garden = &mut self.fields[0];
        garden.spare = u32::from_le_bytes(garden.spare)
            .checked_add(u32::from(earned))
            .ok_or(INVALID)?
            .to_le_bytes();
        for timer in &mut garden.grow_ms {
            *timer = timer.saturating_sub((action.at - last).min(65535) as u16);
        }
        garden.position = action.position;
        garden.at = action.at;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{FIELD_TAG, PROFILE_SIZE};

    fn send(f: &mut Farm, data: &mut [u8], day: u16, x: i16) -> ProgramResult {
        let now = i64::from(day) * 86_400_000 + 90000;
        let mut bytes = vec![0];
        bytes.extend(x.to_le_bytes());
        bytes.extend(DOCK[1].to_le_bytes());
        bytes.extend(now.to_le_bytes());
        bytes.extend(day.to_le_bytes());
        f.unload(data, &bytes, now)
    }

    #[test]
    fn full_load_is_capped_once_and_preserves_every_other_record() {
        for day in 21000..21003 {
            let mut f = Farm {
                version: 3,
                ..Farm::default()
            };
            let mut data = vec![0; chapter::LENGTH];
            for g in &mut f.fields {
                g.layout = FIELD_TAG;
                g.inventory = 20;
            }
            f.fields[0].land.tag = 2;
            f.fields[0].land.frontier = 9;
            f.fields[0].checkpoint.revision = 123;
            f.fields[1].until = 123456;
            f.equip(&[1, 2, 2, 1, 1]).unwrap();
            for (id, zone) in [
                (0, 2),
                (2, 5),
                (3, 3),
                (4, 9),
                (5, 6),
                (6, 8),
                (10, 7),
                (11, 9),
            ] {
                data[chapter::range(zone).start + 20 + id] = 20;
            }
            data[chapter::range(3).start + 20] = 19;
            data[chapter::range(2).start + 24] = 111;
            assert!(send(&mut f, &mut data, day, 0).is_err());
            send(&mut f, &mut data, day, DOCK[0]).unwrap();
            assert_eq!(f.fields[1].land.paid, 200);
            assert_eq!(f.fields[0].inventory, 20 - LOADS[day as usize % 3][0]);
            assert_eq!(data[chapter::range(3).start + 20], 19);
            assert_eq!(data[chapter::range(2).start + 24], 111);
            assert!(send(&mut f, &mut data, day, DOCK[0]).is_err());
            data[..PROFILE_SIZE].copy_from_slice(&borsh::to_vec(&f).unwrap());
            assert_eq!(&data[373..375], &day.to_le_bytes());
            assert_eq!(&data[225..229], &200u32.to_le_bytes());
            let saved = Farm::decode(&data).unwrap();
            assert_eq!(saved.fields[0].checkpoint.revision, 123);
            assert_eq!(saved.fields[1].until, 123456);
            assert_eq!(saved.fields[1].spare, *b"WD1\x01");
        }
    }

    #[test]
    fn partial_loads_cross_utc_days_and_monday_once() {
        let mut f = Farm {
            version: 3,
            ..Farm::default()
        };
        let mut data = vec![0; chapter::LENGTH];
        let monday = 21004;
        assert_eq!(week(monday - 1) + 1, week(monday));
        for day in [monday - 2, monday - 1, monday - 1, monday] {
            f.fields[0].inventory = 3;
            send(&mut f, &mut data, day, DOCK[0]).unwrap();
        }
        assert_eq!(f.fields[1].land.paid, 3);
        assert_eq!(u16::from_le_bytes(f.fields[1].checkpoint.reserved), 9);
        assert_eq!(u32::from_le_bytes(f.fields[0].spare), 12);
        assert!(send(&mut f, &mut data, monday - 1, DOCK[0]).is_err());
        f.active = 1;
        assert!(send(&mut f, &mut data, monday, DOCK[0]).is_err());
    }
}
