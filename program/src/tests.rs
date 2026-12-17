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
    assert!(farm.hire().is_err());
    farm.coins = 36;
    farm.hire().unwrap();
    assert_eq!(farm.coins, 4);
    assert!(farm.hire().is_err());
    farm.play(action(0, 7000), 7000, false).unwrap();
    assert_eq!(farm.ready[0], 9200);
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
    f.inventory = 4;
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
    v1.fields[0].ready[2] = 901;
    let legacy_bytes = borsh::to_vec(&v1).unwrap();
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
    state.progress();
    assert_eq!(state.stars, [3, 1]);
    state.travel(0).unwrap();
    assert_eq!(state.fields[0].ready[2], 901);
    assert_eq!(state.fields[0].coins, 16);
    assert_eq!(state.rev, 19);
    let encoded = borsh::to_vec(&state).unwrap();
    let short = Farm::decode(&encoded[..LEGACY_SIZE]);
    assert!(short.is_err());
}
#[test]
fn hills_enforces_crop_quantity_and_price() {
    let mut f = Field::default();
    assert!(f.play(action(2, 3000), 3000, true).is_err());
    let plots = [0, 1, 5, 4];
    for (i, kind) in plots.into_iter().enumerate() {
        let t = 3000 + 200 * i as i64;
        f.play(action(kind, t), t, true).unwrap();
    }
    assert_eq!(f.ready[0], 9000);
    for t in [6000, 6200, 6400, 6600] {
        f.play(action(20, t), t, true).unwrap();
    }
    assert_eq!((f.coins, f.sales, f.inventory), (24, 1, 0));
    assert!(f.play(action(0, 10000), 10000, true).is_err());
    f.play(action(2, 10000), 10000, true).unwrap();
    f.play(action(3, 10200), 10200, true).unwrap();
    assert!(f.play(action(7, 10400), 10400, true).is_err());
}
