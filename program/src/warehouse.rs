use super::*;

impl Stores {
    pub(super) fn unify_capacity(&mut self) -> usize {
        let flags = &mut self.0[21..31];
        let tier = flags.iter().map(|b| b & 3).max().unwrap_or(0);
        for b in flags {
            *b = (*b & !3) | tier;
        }
        usize::from(tier)
    }

    fn shelf(id: usize, source: usize) -> Result<usize, ProgramError> {
        match id {
            7..=9 => Ok(144 + id - 7),
            13 => Ok(147),
            _ => Self::bin(source, id),
        }
    }

    fn cycle(&mut self) {
        let flags = &mut self.0[21..31];
        let first = flags[0] >> 4;
        // Don't release a legacy reserve without an explicit second visit.
        let next = if flags.iter().all(|b| b >> 4 == first) {
            (first + 1) % 3
        } else {
            2
        };
        for b in flags {
            *b = (*b & 15) | (next << 4);
        }
    }
}

impl Farm {
    // Movement stays anchored to the outdoor entrance. The final two i16
    // coordinates identify the pad inside the hall, never a farm destination.
    #[inline(never)]
    pub(super) fn warehouse(&mut self, data: &mut [u8], payload: &[u8], now: i64) -> ProgramResult {
        let zone = payload[0];
        let Action { kind, position, at } = Action::try_from_slice(&payload[1..14])?;
        let id = payload[14] as usize;
        let inside = (
            i16::from_le_bytes([payload[15], payload[16]]),
            i16::from_le_bytes([payload[17], payload[18]]),
        );
        let [_, x, z] = *DOORS
            .iter()
            .find(|p| p[0] == i16::from(zone))
            .ok_or(INVALID)?;
        let frontier = self.fields[0].land.frontier;
        check(
            zone == self.active
                && rank(zone) <= frontier
                && near(position, (x, z), 700)
                && at >= now - 20000
                && at <= now + 2000,
        )?;
        let mut d = Stores([0; 148]);
        d.copy(data, false);
        let tier = d.unify_capacity();
        let mut cost = 0;
        let mut product = None;
        match kind {
            17 | 18 | 21 => {
                let [_, source, sx, sz] = *SHELVES
                    .iter()
                    .find(|p| p[0] as usize == id)
                    .ok_or(INVALID)?;
                check(
                    rank(source as u8) <= frontier
                        && near(
                            inside,
                            (sx + if kind == 17 { -1050 } else { 1050 }, sz),
                            700,
                        ),
                )?;
                product = Some((source as u8, Stores::shelf(id, source as usize)?));
            }
            19 | 20 => {
                let [px, pz] = WAREHOUSE_PADS[(kind - 19) as usize];
                check(id == 0 && near(inside, (px, pz), 700))?;
                if kind == 19 {
                    cost = *SUPPLY_COST[0].get(tier).ok_or(INVALID)?;
                    for flags in &mut d.0[21..31] {
                        *flags += 1;
                    }
                } else {
                    d.cycle();
                }
            }
            _ => return Err(INVALID),
        }
        // Save the outdoor coordinates before accessing the shared bag, which
        // can occupy slots in this very stage.
        if zone == 0 {
            let f = &mut self.fields[0];
            let last = f.at.max(f.hand_at);
            check(
                at >= last
                    && near(
                        position,
                        f.position,
                        (at - f.at).min(20000) * 625 / 100 + 30,
                    ),
            )?;
            f.coins = f.coins.checked_sub(cost).ok_or(INVALID)?;
            for timer in &mut f.grow_ms {
                *timer = timer.saturating_sub((at - last).min(65535) as u16);
            }
            f.position = position;
            f.at = at;
        } else {
            let mut s = Stage::try_from_slice(&data[chapter::range(zone)])?;
            check(
                at >= s.last
                    && near(
                        position,
                        s.position,
                        (at - s.last).min(20000) * 625 / 100 + 30,
                    ),
            )?;
            s.coins = s.coins.checked_sub(cost).ok_or(INVALID)?;
            s.position = position;
            s.last = at;
            s.serialize(&mut &mut data[chapter::range(zone)])?;
        }
        if let Some((source, k)) = product {
            let only = [source];
            let zones = SHARED
                .get(id)
                .copied()
                .filter(|v| !v.is_empty())
                .unwrap_or(&only);
            let slot = if id == 13 { 0 } else { id };
            let cap = capacity(self.fields[0].bag);
            let mut room = if kind == 17 {
                d.size(0).saturating_sub(d.0[k])
            } else {
                cap
            };
            for &i in zones {
                let load = if i < 2 {
                    &mut self.fields[i as usize].inventory
                } else {
                    &mut data[chapter::range(i).start + 20 + slot]
                };
                let n = room.min(*load);
                room -= n;
                if kind == 17 {
                    *load -= n;
                    d.0[k] += n;
                }
            }
            if kind != 17 {
                // A separate Recall action cannot accidentally drain a delivery
                // if a courier emptied the shelf after the player stepped on Take.
                let n = if kind == 18 {
                    let n = room.min(d.0[k]);
                    d.0[k] -= n;
                    n
                } else {
                    let mut moved = 0;
                    for z in COURIERS {
                        if z == source {
                            continue;
                        }
                        if let Ok(j) = Stores::bin(z as usize, id) {
                            let take = (room - moved).min(d.0[j]);
                            d.0[j] -= take;
                            moved += take;
                        }
                    }
                    moved
                };
                if source < 2 {
                    self.fields[source as usize].inventory += n
                } else {
                    data[chapter::range(source).start + 20 + slot] += n
                }
            }
        }
        d.copy(data, true);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn visit(zone: u8, op: u8, id: u8, x: i16, z: i16) -> [u8; 19] {
        let [_, dx, dz] = *DOORS.iter().find(|p| p[0] == zone as i16).unwrap();
        let mut a = [0u8; 19];
        a[0] = zone;
        a[1] = op;
        a[2..4].copy_from_slice(&dx.to_le_bytes());
        a[4..6].copy_from_slice(&dz.to_le_bytes());
        a[6..14].copy_from_slice(&20000i64.to_le_bytes());
        a[14] = id;
        a[15..17].copy_from_slice(&x.to_le_bytes());
        a[17..].copy_from_slice(&z.to_le_bytes());
        a
    }

    #[test]
    fn all_shelves_round_trip_between_entrances() {
        let mut f = Farm {
            version: 3,
            ..Farm::default()
        };
        f.fields[0].land.frontier = 9;
        let mut data = [0; chapter::LENGTH];
        let mut d = Stores([0; 148]);
        d.0[91] = 1;
        d.0[144..].fill(130);
        d.0[101] = 3;
        d.copy(&mut data, true);
        for (i, [id, source, x, z]) in SHELVES.into_iter().enumerate() {
            let slot = if id == 13 { 0 } else { id as usize };
            let index = source as usize;
            if index < 2 {
                f.fields[index].inventory = 8
            } else {
                data[chapter::range(source as u8).start + 20 + slot] = 8
            }
            f.active = DOORS[i % 4][0] as u8;
            f.supply(
                &mut data,
                &visit(f.active, 17, id as u8, x - 1050, z),
                20000,
            )
            .unwrap();
            d.copy(&mut data, false);
            let bin = Stores::shelf(id as usize, index).unwrap();
            assert_eq!(d.0[bin], 8);
            f.active = DOORS[(i + 1) % 4][0] as u8;
            f.supply(
                &mut data,
                &visit(f.active, 18, id as u8, x + 1050, z),
                20000,
            )
            .unwrap();
            d.copy(&mut data, false);
            assert_eq!(d.0[bin], 0);
            let restored = if index < 2 {
                f.fields[index].inventory
            } else {
                data[chapter::range(source as u8).start + 20 + slot]
            };
            assert_eq!(restored, 8);
        }
        assert_eq!(d.0[101], 3);
        assert_eq!(d.0[91], 2);
    }

    #[test]
    fn check_door_pad_unlock_cost_and_legacy_settings() {
        let mut f = Farm {
            version: 3,
            ..Farm::default()
        };
        let mut data = [0; chapter::LENGTH];
        let mut d = Stores([0; 148]);
        d.0[23] = 0x19;
        d.0[3] = 12;
        d.copy(&mut data, true);
        assert!(f
            .supply(&mut data, &visit(0, 18, 0, -2480, -5250), 20000)
            .is_err());
        f.fields[0].land.frontier = 9;
        let [x, z] = WAREHOUSE_PADS[0];
        let pay = visit(0, 19, 0, x, z);
        assert!(f.supply(&mut data, &pay, 20000).is_err());
        f.fields[0].coins = 500;
        let mut invalid = pay;
        invalid[2..6].fill(0);
        assert!(f.supply(&mut data, &invalid, 20000).is_err());
        assert!(f.supply(&mut data, &visit(0, 19, 0, 0, 0), 20000).is_err());
        f.supply(&mut data, &pay, 20000).unwrap();
        assert_eq!(f.fields[0].coins, 20);
        assert!(f.supply(&mut data, &pay, 20000).is_err());
        d.copy(&mut data, false);
        assert!(d.0[21..31].iter().all(|b| b & 3 == 2));
        assert_eq!(d.0[23], 0x1a);
        let [x, z] = WAREHOUSE_PADS[1];
        f.supply(&mut data, &visit(0, 20, 0, x, z), 20000).unwrap();
        f.supply(&mut data, &visit(0, 21, 0, -2480, -5250), 20000)
            .unwrap();
        d.copy(&mut data, false);
        assert_eq!(d.0[23], 0x2a);
        assert_eq!(d.0[3], 2);
        assert_eq!(data[chapter::range(8).start + 20], 10);
    }
}
