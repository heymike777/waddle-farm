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
    assert!(farm.play(action(20, 100), 100, false).is_err());
    for (kind, at) in [(0, 2000), (1, 2200), (20, 4300), (20, 4480)] {
        farm.play(action(kind, at), at, false).unwrap();
    }
    assert_eq!(
        (farm.coins, farm.inventory, farm.sales, farm.received),
        (24, 0, 2, 0)
    );
    assert!(farm.hire(false, 4480).is_err());
    farm.coins = 504;
    farm.hire(false, 4480).unwrap();
    assert_eq!(farm.coins, 4);
    assert!(farm.hire(false, 4480).is_err());
    farm.play(action(0, 27_000), 27_000, false).unwrap();
    assert_eq!(farm.grow_ms[0], 20_000);
}
#[test]
fn impossible_moves_and_capacity() {
    let mut f = initial();
    assert!(f.play(action(0, 100), 100, false).is_err());
    assert!(f.play(action(0, 3000), 0, false).is_err());
    f.play(action(0, 3000), 3000, false).unwrap();
    assert!(f.play(action(0, 4000), 4000, false).is_err());
    assert!(f.play(action(1, 3050), 3050, false).is_err());
    assert!(f.play(action(20, 3400), 3400, false).is_err());
    f.inventory = 10;
    assert!(f.play(action(1, 4200), 4200, false).is_err());
    assert!(f
        .play(
            Action {
                kind: 255,
                position: SALE,
                at: 9900
            },
            9900,
            false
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
    f.inventory = 10;
    assert!(f.play(action(1, 3000), 3000, false).is_err());
    let buy = |kind, position| Action {
        kind,
        position,
        at: 4000,
    };
    assert!(f.play(buy(21, WORKSHOP), 4000, false).is_err());
    f.coins = 519;
    assert!(f.play(buy(21, SALE), 4000, false).is_err());
    assert!(f.play(buy(21, (-2100, 1800)), 4000, false).is_err());
    assert!(f.play(buy(21, WORKSHOP), 4000, true).is_err());
    f.play(buy(21, WORKSHOP), 4000, false).unwrap();
    assert!(f.play(buy(21, WORKSHOP), 4000, false).is_err());
    assert_eq!((f.bag, f.coins), (1, 499));
    assert_eq!(f.hire(false, 6200), Err(ProgramError::InsufficientFunds));
    assert_eq!((f.worker, f.coins), (false, 499));
    f.coins = 500;
    f.play(
        Action {
            kind: 24,
            position: (1450, -2720),
            at: 6200,
        },
        6200,
        false,
    )
    .unwrap();
    assert_eq!((f.worker, f.coins), (true, 0));
}
#[test]
fn hills_accepts_every_plot_with_independent_capacity() {
    let mut f = Field::default();
    for (i, k) in [2, 3, 7].into_iter().enumerate() {
        let t = 3000 + 200 * i as i64;
        f.play(action(k, t), t, true).unwrap();
    }
    assert_eq!(f.grow_ms[2], 29_600);
    f.play(action(6, 3600), 3600, true).unwrap();
    for t in [6000, 6200, 6400] {
        f.play(action(20, t), t, true).unwrap();
    }
    assert_eq!(f.inventory, 1);
    f.play(action(20, 12000), 12000, true).unwrap();
    assert_eq!((f.coins, f.sales, f.inventory), (24, 1, 0));
    f.play(action(0, 15000), 15000, true).unwrap();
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
        coins: 675,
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
    assert!(field.play(worker(3, 2000), 2000, true).is_err());
    field.hire(true, 0).unwrap();
    assert!(field.play(worker(3, 2000), 2000, false).is_err());
    assert!(field.play(worker(20, 2000), 2000, true).is_err());
    field.play(worker(3, 2000), 2000, true).unwrap();
    assert_eq!(
        (field.inventory, field.cargo, field.position, field.at),
        (1, 1, SALE, 0)
    );
    assert!(field.play(action(3, 2000), 2000, true).is_err());
    assert!(field.play(worker(20, 2300), 2300, true).is_err());
    field.play(action(20, 2400), 2400, true).unwrap();
    assert_eq!((field.coins, field.received, field.cargo), (0, 3, 1));
    field.play(worker(20, 5000), 5000, true).unwrap();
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
    assert!(field.play(worker(20, 7000), 7000, true).is_err());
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
            f.play(action(0, 3000), 3000, hills).unwrap();
            f.play(action(1, 3300), 3300, hills).unwrap();
            let at = 3000 + delay - i64::from(early);
            assert_eq!(f.play(action(0, at), at, hills).is_ok(), !early);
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
    state.fields[0].coins = economy::ROUTE
        .iter()
        .map(|&v| u32::from(supply::price(v)))
        .sum();
    for target in economy::ROUTE.into_iter().skip(1) {
        while state.fields[0].land.frontier < supply::rank(target) {
            state.expand(&info, deposit(target), 3000).unwrap();
        }
        assert!(state.expand(&info, deposit(target), 3000).is_err());
        state.travel(target).unwrap();
        state.save(&info).unwrap();
        state = Farm::decode(&info.try_borrow_data().unwrap()).unwrap();
        assert_eq!(state.fields[0].land.frontier, supply::rank(target));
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
        f.play(pick(0, 1_595_000), 1_595_000, hills).unwrap();
        assert!(f.play(pick(1, 1_600_000), 1_600_000, hills).is_err());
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

#[test]
fn independent_limits_and_every_bag_opcode() {
    let mut f = Farm::default();
    f.fields[0].coins = 5100;
    for field in &mut f.fields {
        field.inventory = 9;
        field.play(action(0, 3000), 3000, false).unwrap();
        assert!(field.play(action(1, 3700), 3700, false).is_err());
        assert_eq!(field.inventory, 10);
    }
    for (tier, &cost) in BAG.iter().enumerate() {
        let at = 10000 + 3000 * tier as i64;
        let kind = if tier < 3 { 21 + tier } else { 64 + tier } as u8;
        let pad = || Action {
            kind,
            position: WORKSHOP,
            at,
        };
        let field = &mut f.fields[0];
        assert_eq!(cost, 20 << tier);
        let balance = field.coins;
        field.play(pad(), at, false).unwrap();
        assert_eq!(field.coins, balance - cost);
        assert!(!field.worker);
        assert!(field.play(pad(), at, false).is_err());
        f.share_bag();
        assert_eq!(capacity(f.fields[1].bag), 15 + 5 * tier as u8);
    }
    assert_eq!(f.fields[0].coins, 0);
}

#[test]
fn shared_goods_preserve_legacy_excess_and_reserved_bytes() {
    let mut profile = Farm {
        version: 3,
        active: 6,
        ..Farm::default()
    };
    let mut data = vec![0; chapter::LENGTH];
    let slot = |i: u8, k: usize| chapter::range(i).start + 20 + k;
    data[slot(2, 0)] = 180;
    data[slot(6, 0)] = 100;
    data[slot(3, 0)] = 10;
    data[slot(2, 4)] = 234;
    data[slot(6, 1)] = 243;
    data[slot(9, 2)] = 192;
    data[slot(2, 2)] = 10;
    profile.fields[0].inventory = 10;
    profile.share_goods(&mut data);
    assert_eq!((data[slot(6, 0)], data[slot(2, 0)]), (255, 25));
    assert_eq!((data[slot(6, 2)], data[slot(2, 2)]), (10, 0));
    profile.active = 5;
    profile.share_goods(&mut data);
    assert_eq!((data[slot(5, 1)], profile.fields[0].inventory), (10, 0));
    profile.active = 0;
    profile.share_goods(&mut data);
    assert_eq!((data[slot(5, 1)], profile.fields[0].inventory), (0, 10));
    assert_eq!(
        (
            data[slot(3, 0)],
            data[slot(2, 4)],
            data[slot(6, 1)],
            data[slot(9, 2)]
        ),
        (10, 234, 243, 192)
    );
}

#[test]
fn checkpoint_is_idempotent_and_preserves_wire_layout_and_gameplay() {
    let mut farm = Farm {
        version: 3,
        rev: 77,
        ..Farm::default()
    };
    farm.fields[0].layout = FIELD_TAG;
    farm.fields[0].coins = 234;
    farm.fields[0].until = 0xaabbccdd;
    let before = borsh::to_vec(&farm).unwrap();
    let marker = &mut farm.fields[0].checkpoint;
    marker.open(false, 76);
    assert!(marker.request(77).unwrap());
    assert!(!marker.request(77).unwrap());
    let after = borsh::to_vec(&farm).unwrap();
    assert_eq!(after.len(), PROFILE_SIZE);
    assert_eq!(&after[..178], &before[..178]);
    assert_eq!(&after[178..185], &[77, 0, 0, 0, 1, 0, 0]);
    assert_eq!(&after[185..], &before[185..]);
    let mut bytes = before;
    farm.fields[0]
        .checkpoint
        .serialize(&mut &mut bytes[CHECKPOINT_OFFSET..CHECKPOINT_OFFSET + 7])
        .unwrap();
    assert_eq!(bytes, after);
}

#[test]
fn checkpoint_budget_survives_reconnect_but_resets_on_delegation() {
    let mut marker = Checkpoint::default();
    for rev in 1..=10 {
        assert!(marker.request(rev).unwrap());
        marker.open(true, rev);
    }
    assert!(marker.request(11).is_err());
    assert!(!marker.request(10).unwrap());
    assert_eq!(marker.count, 10);
    marker.open(false, 12);
    assert_eq!(marker.count, 0);
    assert!(marker.request(13).unwrap());
}

#[test]
fn wardrobe_updates_only_revision_and_selected_preset() {
    let mut farm = Farm {
        version: 3,
        rev: 77,
        ..Farm::default()
    };
    farm.fields[0].shifts = [777; 9];
    farm.fields[0].checkpoint.open(false, 76);
    farm.fields[1].until = 900;
    farm.fields[1].inventory = 7;
    farm.fields[1].reserved = [[33; 11]; 4];
    for field in &mut farm.fields {
        field.layout = FIELD_TAG;
    }
    let mut bytes = borsh::to_vec(&farm).unwrap();
    farm.equip(&[1, 2, 3, 4, 1]).unwrap();
    farm.equip(&[2, 6, 7, 4, 4]).unwrap();
    farm.equip(&[9, 1, 1, 1, 1]).unwrap();
    farm.equip(&[10, 4, 3, 1, 2]).unwrap();
    farm.equip(&[11, 6, 2, 4, 3]).unwrap();
    farm.equip(&[12, 2, 3, 4, 1]).unwrap();
    farm.equip(&[13, 5, 6, 2, 3]).unwrap();
    farm.equip(&[14, 4, 7, 1, 2]).unwrap();
    farm.equip(&[15, 2, 4, 3, 1]).unwrap();
    farm.equip(&[16, 5, 2, 1, 4]).unwrap();
    farm.equip(&[17, 3, 6, 4, 2]).unwrap();
    farm.equip(&[18, 4, 7, 2, 1]).unwrap();
    farm.equip(&[1, 3, 1, 2, 4]).unwrap();
    bytes[73] = 90;
    bytes[388..392].copy_from_slice(&[0x13, 0x42, 0x76, 0x44]);
    bytes[404..414].copy_from_slice(&[0x11, 0x11, 0x34, 0x21, 0x26, 0x34, 0x32, 0x14, 0x65, 0x32]);
    bytes[414..424].copy_from_slice(&[0x74, 0x21, 0x42, 0x13, 0x25, 0x41, 0x63, 0x24, 0x74, 0x12]);
    bytes[424..428].copy_from_slice(b"WD1\x01");
    assert_eq!(borsh::to_vec(&farm).unwrap(), bytes);
    bytes.resize(chapter::LENGTH, 0);
    let restored = Farm::decode(&bytes).unwrap();
    assert_eq!(restored.fields[1].shifts, farm.fields[1].shifts);
    assert_eq!(restored.fields[1].spare, farm.fields[1].spare);
    for bad in [
        &[1, 1, 1, 1][..],
        &[1, 1, 1, 1, 1, 1],
        &[0, 1, 1, 1, 1],
        &[27, 1, 1, 1, 1],
        &[1, 7, 1, 1, 1],
        &[1, 1, 8, 1, 1],
        &[1, 1, 1, 5, 1],
        &[1, 1, 1, 1, 5],
    ] {
        assert!(farm.equip(bad).is_err());
    }
    assert_eq!(borsh::to_vec(&farm).unwrap(), bytes[..PROFILE_SIZE]);
    // Hero 20 may be the first WD2 choice, leaving hero 19 empty.
    let mut kumeka = Farm::decode(&bytes).unwrap();
    kumeka.equip(&[20, 2, 4, 2, 3]).unwrap();
    assert_eq!(kumeka.fields[1].shifts[6], 0x262 << 10);
    assert_eq!(kumeka.fields[1].spare, *b"WD2\x14");
    kumeka.equip(&[19, 1, 2, 1, 1]).unwrap();
    assert_eq!(kumeka.fields[1].shifts[6], (0x262 << 10) | 17);
    assert_eq!(kumeka.fields[1].shifts[0], 0x34b | (0x3fe << 10));
    // Superteam fills the highest slot without disturbing its neighbours.
    kumeka.equip(&[21, 6, 7, 4, 4]).unwrap();
    assert_eq!(kumeka.fields[1].spare, *b"WD2\x15");
    assert_eq!(
        kumeka.fields[1].shifts[6],
        (0x3fe << 20) | (0x262 << 10) | 17
    );
    // Simon starts a fresh word, even if none of heroes 19–21 are equipped.
    let mut simon = Farm::decode(&bytes).unwrap();
    simon.equip(&[22, 2, 4, 2, 3]).unwrap();
    assert_eq!(simon.fields[1].spare, *b"WD2\x16");
    assert_eq!(simon.fields[1].shifts[6], 0);
    assert_eq!(simon.fields[1].shifts[7], 0x262);
    // Honey Bear shares the word with Simon without overwriting his outfit.
    simon.equip(&[23, 1, 2, 1, 1]).unwrap();
    assert_eq!(simon.fields[1].spare, *b"WD2\x17");
    assert_eq!(simon.fields[1].shifts[7], 0x262 | (17 << 10));
    // Banana Scout uses the last slot in the same word.
    simon.equip(&[24, 6, 7, 4, 4]).unwrap();
    assert_eq!(simon.fields[1].spare, *b"WD2\x18");
    assert_eq!(
        simon.fields[1].shifts[7],
        0x262 | (17 << 10) | (0x3fe << 20)
    );
    assert_eq!(
        simon.fields[1].shifts[5],
        0x315 | (0x1f3 << 10) | (0x07c << 20)
    );
    // PENGU starts the final word immediately before the WD2 marker.
    let mut pengu = Farm::decode(&bytes).unwrap();
    pengu.equip(&[25, 2, 4, 2, 3]).unwrap();
    assert_eq!(pengu.fields[1].shifts[8], 0x262);
    assert_eq!(pengu.fields[1].spare, *b"WD2\x19");
    pengu.equip(&[24, 6, 7, 4, 4]).unwrap();
    assert_eq!(pengu.fields[1].shifts[7], 0x3fe << 20);
    assert_eq!(pengu.fields[1].shifts[8], 0x262);
    // Meteora shares the final word with PENGU.
    pengu.equip(&[26, 1, 2, 1, 1]).unwrap();
    assert_eq!(pengu.fields[1].shifts[8], 0x262 | (17 << 10));
    assert_eq!(pengu.fields[1].spare, *b"WD2\x1a");
    // Saving hero 19 migrates all 18 slots, including gaps. No other profile
    // bytes may change, especially the adjacent worker and truck ledgers.
    farm.equip(&[19, 6, 7, 4, 4]).unwrap();
    bytes[73] += 1;
    for (i, chunk) in bytes[388..424].chunks_exact_mut(4).enumerate() {
        let word: u32 = match i {
            0 => 0x34b | (0x3fe << 10),
            2 => 0x009 << 20,
            3 => 0x11c | (0x2d6 << 10) | (0x0da << 20),
            4 => 0x275 | (0x13c << 10) | (0x0a2 << 20),
            5 => 0x315 | (0x1f3 << 10) | (0x07c << 20),
            6 => 0x3fe,
            _ => 0,
        };
        chunk.copy_from_slice(&word.to_le_bytes());
    }
    bytes[424..428].copy_from_slice(b"WD2\x13");
    assert_eq!(borsh::to_vec(&farm).unwrap(), bytes[..PROFILE_SIZE]);
    let mut compact = Farm::decode(&bytes).unwrap();
    compact.equip(&[2, 1, 1, 1, 1]).unwrap();
    assert_eq!(compact.fields[1].shifts[0], 0x34b | (9 << 10));
    assert_eq!(compact.fields[1].shifts[6], 0x3fe);
    assert_eq!(compact.fields[1].spare, *b"WD2\x02");
    farm.version = 1;
    assert!(farm.equip(&[1; 5]).is_err());
    farm.version = 2;
    farm.equip(&[1; 5]).unwrap();
    farm.rev = u32::MAX;
    assert!(farm.equip(&[1; 5]).is_err());
}
