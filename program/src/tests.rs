use super::*;
fn initial() -> Field {
    Field {
        position: SALE,
        sales: 1,
        coins: 16,
        ..Field::default()
    }
}
fn action(kind: u8, at: i64) -> Action {
    Action {
        kind,
        at,
        position: if kind == 20 {
            SALE
        } else {
            PLOTS[kind as usize]
        },
    }
}
#[test]
fn wire_layout_and_sales() {
    let mut farm = initial();
    assert_eq!(borsh::object_length(&farm).unwrap(), 199);
    assert!(farm.play(action(20, 100), 100, false, 0).is_err());
    for (kind, at) in [(0, 2000), (1, 2200), (20, 4300), (20, 4480)] {
        farm.play(action(kind, at), at, false, 0).unwrap();
    }
    assert_eq!(
        (farm.coins, farm.inventory, farm.sales, farm.received),
        (24, 0, 2, 0)
    );
    assert!(farm.hire(false, 4480).is_err());
    farm.coins = 304;
    farm.hire(false, 4480).unwrap();
    assert_eq!(farm.coins, 4);
    assert!(farm.hire(false, 4480).is_err());
    farm.play(action(0, 27_000), 27_000, false, 0).unwrap();
    assert_eq!(farm.grow_ms[0], 20_000);
}
#[test]
fn impossible_moves_and_capacity() {
    let mut f = initial();
    assert!(f.play(action(0, 100), 100, false, 0).is_err());
    assert!(f.play(action(0, 3000), 0, false, 0).is_err());
    f.play(action(0, 3000), 3000, false, 0).unwrap();
    assert!(f.play(action(0, 4000), 4000, false, 0).is_err());
    assert!(f.play(action(1, 3050), 3050, false, 0).is_err());
    assert!(f.play(action(20, 3400), 3400, false, 0).is_err());
    f.inventory = 4;
    assert!(f.play(action(1, 4200), 4200, false, 0).is_err());
    assert!(f
        .play(
            Action {
                kind: 255,
                position: SALE,
                at: 9900
            },
            9900,
            false,
            0
        )
        .is_err());
}

#[test]
fn legacy_upgrade_and_travel() {
    let mut v1 = Farm {
        version: 1,
        rev: 19,
        ..Farm::default()
    };
    v1.fields[0] = initial();
    v1.fields[0].sales = 13;
    v1.fields[0].worker = true;

    let mut legacy_bytes = borsh::to_vec(&v1).unwrap();
    legacy_bytes[132..140].copy_from_slice(&901_i64.to_le_bytes());
    assert_eq!(legacy_bytes.len(), PROFILE_SIZE);
    let mut state = Farm::decode(&legacy_bytes[..LEGACY_SIZE]).unwrap();
    assert!(state.travel(1).is_err());
    state.version = 2;
    assert!(state.travel(1).is_err());
    state.fields[0].sales += 1;
    state.progress();
    assert_eq!(state.stars, [3, 0]);
    assert_eq!(state.xp, 51 + 140 + 500);
    assert!(state.travel(1).is_err());
    // An actual pre-ledger profile with the same stars keeps its old access.
    state.fields[0].land.tag = 0;
    state = Farm::decode(&borsh::to_vec(&state).unwrap()).unwrap();
    state.travel(1).unwrap();
    assert_eq!(state.fields[1].coins, 0);
    assert!(state.travel(2).is_err());
    state.fields[1].sales = 20;
    state.fields[1].mixed_sales = 20;
    state.progress();
    assert_eq!(state.stars, [3, 1]);
    state.travel(0).unwrap();
    assert_eq!(state.fields[0].grow_ms[2], 901);
    assert_eq!(state.fields[0].coins, 16);
    assert_eq!(state.rev, 19);
    let encoded = borsh::to_vec(&state).unwrap();
    let short = Farm::decode(&encoded[..LEGACY_SIZE]);
    assert!(short.is_err());
}
#[test]
fn bag_and_helpers_require_coins_and_location() {
    let mut f = initial();
    f.sales = 30;
    f.inventory = 4;
    assert!(f.play(action(1, 3000), 3000, false, 0).is_err());
    let buy = |kind, position| Action {
        kind,
        position,
        at: 4000,
    };
    assert!(f.play(buy(21, (-2100, 1800)), 4000, false, 0).is_err());
    f.coins = 320;
    assert!(f.play(buy(21, SALE), 4000, false, 0).is_err());
    f.play(buy(21, (-2100, 1800)), 4000, false, 0).unwrap();
    assert!(f.play(buy(21, (-2100, 1800)), 4000, false, 0).is_err());
    assert_eq!((f.bag, f.coins), (1, 300));
    f.play(
        Action {
            kind: 24,
            position: (1450, -2720),
            at: 5600,
        },
        5600,
        false,
        0,
    )
    .unwrap();
    assert_eq!((f.worker, f.coins), (true, 0));
}
#[test]
fn hills_accepts_every_plot_but_respects_shared_capacity() {
    let mut f = Field::default();
    for (i, k) in [2, 3, 7].into_iter().enumerate() {
        let t = 3000 + 200 * i as i64;
        f.play(action(k, t), t, true, 1).unwrap();
    }
    assert_eq!(f.grow_ms[2], 29_600);
    assert!(f.play(action(6, 3600), 3600, true, 1).is_err());
    for t in [6000, 6200, 6400] {
        f.play(action(20, t), t, true, 1).unwrap();
    }
    assert!(f.play(action(20, 6600), 6600, true, 1).is_err());
    f.play(action(5, 9000), 9000, true, 1).unwrap();
    f.play(action(20, 12000), 12000, true, 1).unwrap();
    assert_eq!((f.coins, f.sales, f.inventory), (24, 1, 0));
    f.play(action(0, 15000), 15000, true, 1).unwrap();
    assert_eq!(f.grow_ms[0], 30_000);
}
#[test]
fn pooled_coins_move_without_duplication() {
    let mut bytes = vec![0; chapter::LENGTH];
    let start = chapter::range(2).start;
    bytes[start] = 10;
    let key = Pubkey::default();
    let mut lamports = 0;
    let info = AccountInfo::new(&key, false, true, &mut lamports, &mut bytes, &ID, false);
    let mut state = Farm {
        version: 3,
        ..Farm::default()
    };
    state.fields[0].coins = 25;
    state.fields[1].coins = 15;
    for zone in [0, 2, 1, 2, 0] {
        state.active = zone;
        state.pool(&info).unwrap();
        assert_eq!(state.fields[0].coins, if zone == 0 { 50 } else { 0 });
        assert_eq!(state.fields[1].coins, if zone == 1 { 50 } else { 0 });
        assert_eq!(
            info.try_borrow_data().unwrap()[start],
            if zone == 2 { 50 } else { 0 }
        );
    }
}

#[test]
fn farmhand_shares_harvest_and_queue_but_not_player_inventory() {
    let mut field = Field {
        coins: 460,
        inventory: 1,
        received: 2,
        position: SALE,
        ..Field::default()
    };
    let worker = |kind: u8, at| Action {
        kind: 46 + kind,
        at,
        position: if kind == 20 {
            SALE
        } else {
            PLOTS[kind as usize]
        },
    };
    assert!(field.play(worker(3, 2000), 2000, true, 0).is_err());
    field.hire(true, 0).unwrap();
    assert!(field.play(worker(3, 2000), 2000, false, 0).is_err());
    assert!(field.play(worker(20, 2000), 2000, true, 0).is_err());
    field.play(worker(3, 2000), 2000, true, 0).unwrap();
    assert_eq!(
        (field.inventory, field.cargo, field.position, field.at),
        (1, 1, SALE, 0)
    );
    assert!(field.play(action(3, 2000), 2000, true, 0).is_err());
    assert!(field.play(worker(20, 2300), 2300, true, 0).is_err());
    field.play(action(20, 2400), 2400, true, 0).unwrap();
    assert_eq!((field.coins, field.received, field.cargo), (0, 3, 1));
    field.play(worker(20, 5000), 5000, true, 0).unwrap();
    assert_eq!(
        (
            field.coins,
            field.sales,
            field.received,
            field.inventory,
            field.cargo
        ),
        (24, 1, 0, 0, 0)
    );
    assert!(field.play(worker(20, 7000), 7000, true, 0).is_err());
    assert_eq!(field.coins, 24);
}

#[test]
fn helper_cargo_and_field_clock_survive_save() {
    let mut farm = Farm {
        version: 3,
        ..Farm::default()
    };
    let f = &mut farm.fields[0];
    f.layout = FIELD_TAG;
    f.worker = true;
    f.until = 600;
    f.play(
        Action {
            kind: 25,
            at: 4000,
            position: PLOTS[0],
        },
        4000,
        false,
        0,
    )
    .unwrap();
    let mut bytes = borsh::to_vec(&farm).unwrap();
    bytes.resize(chapter::LENGTH, 0);
    let restored = Farm::decode(&bytes).unwrap();
    let f = &restored.fields[0];
    assert_eq!(
        (f.hand_at, f.hand_position, f.cargo, f.grow_ms[0]),
        (4000, PLOTS[0], 1, 20_000)
    );
}

#[test]
fn garden_regrowth_is_per_plot_and_shared_with_the_farmhand() {
    for (hills, worker, delay) in [
        (false, false, 25_000),
        (false, true, 20_000),
        (true, false, 30_000),
        (true, true, 24_000),
    ] {
        for early in [true, false] {
            let mut f = initial();
            f.worker = worker;
            f.until = 600;
            f.play(action(0, 3000), 3000, hills, 0).unwrap();
            f.play(action(1, 3300), 3300, hills, 0).unwrap();
            let at = 3000 + delay - i64::from(early);
            assert_eq!(f.play(action(0, at), at, hills, 0).is_ok(), !early);
            if !early {
                assert_eq!(f.grow_ms[1], 300);
            }
        }
    }
}

#[test]
fn land_deposits_persist_and_only_open_the_next_zone() {
    let mut bytes = vec![0; chapter::LENGTH];
    let key = Pubkey::default();
    let mut lamports = 0;
    let info = AccountInfo::new(&key, false, true, &mut lamports, &mut bytes, &ID, false);
    let mut state = Farm {
        version: 3,
        ..Farm::default()
    };
    for f in &mut state.fields {
        f.layout = FIELD_TAG;
    }
    state.fields[0].coins = 234;
    state.fields[0].sales = 100;
    state.save(&info).unwrap();
    let deposit = |kind| Action {
        kind,
        position: (-4720, 340),
        at: 3000,
    };
    assert!(state.expand(&info, deposit(2), 3000).is_err());
    assert!(state.expand(&info, action(1, 3000), 3000).is_err());
    assert!(state.expand(&info, deposit(1), 30000).is_err());
    state.expand(&info, deposit(1), 3000).unwrap();
    assert!(state.expand(&info, deposit(1), 3000).is_err());
    state.save(&info).unwrap();
    state = Farm::decode(&info.try_borrow_data().unwrap()).unwrap();
    assert_eq!(state.fields[0].land.paid, 234);
    assert!(state.travel(1).is_err());
    state.fields[0].coins = LAND.iter().map(|&v| u32::from(v)).sum();
    for target in 1..=9 {
        while state.fields[0].land.frontier < target {
            state.expand(&info, deposit(target), 3000).unwrap();
        }
        assert!(state.expand(&info, deposit(target), 3000).is_err());
        state.travel(target).unwrap();
        state.save(&info).unwrap();
        state = Farm::decode(&info.try_borrow_data().unwrap()).unwrap();
        assert_eq!(state.fields[0].land.frontier, target);
    }
    assert!(state.expand(&info, deposit(10), 3000).is_err());
    state.travel(0).unwrap();
    state.pool(&info).unwrap();
    assert_eq!(state.fields[0].coins, 234);
}

#[test]
fn garden_contracts_stop_on_deadline_and_preserve_cargo() {
    for hills in [false, true] {
        let cost = GARDEN_HIRE[usize::from(hills)];
        let mut f = Field {
            coins: 2 * cost,
            ..Field::default()
        };
        f.hire(hills, 1_000_000).unwrap();
        assert_eq!(f.until, 1600);
        assert!(f.hire(hills, 1_599_999).is_err());
        let pick = |j: u8, at| Action {
            kind: 25 + 21 * u8::from(hills) + j,
            position: PLOTS[j as usize],
            at,
        };
        f.play(pick(0, 1_595_000), 1_595_000, hills, 0).unwrap();
        assert!(f.play(pick(1, 1_600_000), 1_600_000, hills, 0).is_err());
        assert_eq!((f.coins, f.cargo), (cost, 1));
        f.hire(hills, 1_600_000).unwrap();
        assert_eq!((f.coins, f.cargo, f.until), (0, 1, 2200));
    }
}

#[test]
fn old_deposits_only_migrate_once_and_deadlines_use_reserved_bytes() {
    let mut farm = Farm {
        version: 3,
        ..Farm::default()
    };
    for f in &mut farm.fields {
        f.layout = FIELD_TAG;
    }
    farm.fields[0].land = Land {
        tag: 1,
        frontier: 0,
        paid: 800,
    };
    farm.fields[0].until = 99;
    farm.fields[1].until = 100;
    farm.fields[0].shifts = std::array::from_fn(|i| 101 + i as u32);
    let mut bytes = borsh::to_vec(&farm).unwrap();
    bytes.resize(chapter::LENGTH, 0);
    for (offset, expected) in [(185, 99), (384, 100), (189, 101), (221, 109)] {
        assert_eq!(
            u32::from_le_bytes(bytes[offset..offset + 4].try_into().unwrap()),
            expected
        );
    }
    for _ in 0..2 {
        let restored = Farm::decode(&bytes).unwrap();
        let f = &restored.fields[0];
        assert_eq!(
            (f.land.tag, f.land.frontier, f.land.paid, f.coins),
            (2, 1, 0, 320)
        );
        bytes[..PROFILE_SIZE].copy_from_slice(&borsh::to_vec(&restored).unwrap());
    }
    farm.fields[0].land = Land {
        tag: 1,
        frontier: 7,
        paid: 123,
    };
    bytes[..PROFILE_SIZE].copy_from_slice(&borsh::to_vec(&farm).unwrap());
    assert_eq!(
        LAND[8] - Farm::decode(&bytes).unwrap().fields[0].land.paid,
        3877
    );
}
