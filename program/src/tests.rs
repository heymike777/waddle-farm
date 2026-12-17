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
    assert!(farm.hire().is_err());
    farm.coins = 36;
    farm.hire().unwrap();
    assert_eq!(farm.coins, 4);
    assert!(farm.hire().is_err());
    farm.play(action(0, 7000), 7000, false, 0).unwrap();
    assert_eq!(farm.grow_ms[0], 2200);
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
    f.coins = 52;
    assert!(f.play(buy(21, SALE), 4000, false, 0).is_err());
    f.play(buy(21, (-2100, 1800)), 4000, false, 0).unwrap();
    assert!(f.play(buy(21, (-2100, 1800)), 4000, false, 0).is_err());
    assert_eq!((f.bag, f.coins), (1, 32));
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
    assert_eq!(f.grow_ms[2], 5600);
    assert!(f.play(action(6, 3600), 3600, true, 1).is_err());
    for t in [6000, 6200, 6400] {
        f.play(action(20, t), t, true, 1).unwrap();
    }
    assert!(f.play(action(20, 6600), 6600, true, 1).is_err());
    f.play(action(5, 9000), 9000, true, 1).unwrap();
    f.play(action(20, 12000), 12000, true, 1).unwrap();
    assert_eq!((f.coins, f.sales, f.inventory), (24, 1, 0));
    f.play(action(0, 15000), 15000, true, 1).unwrap();
    assert_eq!(f.grow_ms[0], 6000);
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
