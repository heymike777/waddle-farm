// The web client and the program must quote and charge the same prices.
use std::{env, fs, path::PathBuf};
fn network() {
    let live = env::var_os("CARGO_FEATURE_MAINNET").is_some();
    let name = if live { "mainnet" } else { "devnet" };
    let read = |id: &str| {
        let path = format!("../src/networks/{id}.json");
        println!("cargo:rerun-if-changed={path}");
        serde_json::from_slice::<serde_json::Value>(&fs::read(path).unwrap()).unwrap()
    };
    let dev = read("devnet");
    let profile = read(name);
    assert_eq!(profile["id"], name);
    let required = |field: &str| {
        profile[field]
            .as_str()
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| panic!("{name} profile incomplete: {field}"))
    };
    // Pubkey macros validate all four addresses during compilation.
    let keys = ["program", "validator", "shopAdmin", "treasury"];
    let [program, validator, admin, treasury] = keys.map(|field| {
        let key = required(field);
        if live {
            assert!(
                keys.iter().all(|other| dev[*other] != key),
                "Devnet key in Mainnet profile"
            );
            assert_ne!(key, "11111111111111111111111111111111");
        }
        key
    });
    let metadata = required("metadata");
    assert!(metadata.starts_with("https://") && metadata.ends_with('/'));
    let legacy: Vec<&str> = profile["legacyMetadata"]
        .as_array()
        .unwrap()
        .iter()
        .map(|url| url.as_str().unwrap())
        .collect();
    if live {
        assert!(legacy.is_empty() && dev["metadata"] != metadata);
        assert!(
            required("rollup").starts_with("https://") && !required("rollup").contains("devnet")
        );
    }
    let source = format!(
        r#"
        solana_program::declare_id!({program:?});
        const VALIDATOR: Pubkey = pubkey!({validator:?});
        const SHOP_ADMIN: Pubkey = pubkey!({admin:?});
        const TREASURY: Pubkey = pubkey!({treasury:?});
        const METADATA: &str = {metadata:?};
        const LEGACY_METADATA: &[&str] = &{legacy:?};
    "#
    );
    fs::write(
        PathBuf::from(env::var("OUT_DIR").unwrap()).join("network.rs"),
        source,
    )
    .unwrap();
}

fn main() {
    network();
    let path = "../src/economy.json";
    println!("cargo:rerun-if-changed={path}");
    let cfg: serde_json::Value = serde_json::from_slice(&fs::read(path).unwrap()).unwrap();
    for order in cfg["truckLoads"].as_array().unwrap() {
        for item in order.as_array().unwrap() {
            assert!(
                (1..=127).contains(&item.as_u64().unwrap()),
                "Truck counts use seven bits"
            );
        }
    }
    let mut out = String::new();
    out.push_str("pub const BINS: [&[usize];10] = [");
    for ids in cfg["bins"].as_array().unwrap() {
        out.push_str(&format!("&{ids},"));
    }
    out.push_str("];");
    for (name, key, ty) in [
        ("ROUTE", "route", "[u8;10]"),
        ("DEPOTS", "depots", "[[usize;3];15]"),
        ("SECOND_ROUTES", "secondRoutes", "[[usize;3];5]"),
        ("DOORS", "doors", "[[i16;3];4]"),
        ("SHELVES", "shelves", "[[i16;4];14]"),
        ("WAREHOUSE_PADS", "warehousePads", "[[i16;2];2]"),
        ("WAREHOUSE_SLOTS", "warehouseSlots", "[usize;3]"),
        ("COURIERS", "couriers", "[u8;5]"),
        ("STORAGE", "storageLimits", "[u8;3]"),
        ("CART", "cartLimits", "[u8;3]"),
        ("SUPPLY_COST", "supplyCosts", "[[u32;2];3]"),
        ("DEPOT_SITES", "depotSites", "[[i16;2];6]"),
        ("HENS", "henSlot", "[i8;10]"),
        ("COWS", "cowSlot", "[i8;10]"),
        ("HELPERS", "helperSlot", "[i8;10]"),
        ("FESTIVAL_PRICES", "festivalPrices", "[u32;4]"),
        ("ROUND_BONUS", "roundBonus", "u32"),
        ("SHIFT", "shiftSeconds", "u32"),
        ("DOCK", "truckPad", "[i16;2]"),
        ("GOODS", "truckGoods", "[usize;10]"),
        ("RATES", "truckRates", "[u16;10]"),
        ("LOADS", "truckLoads", "[ [u8;10];3]"),
        ("LEGACY_LOADS", "legacyTruckLoads", "[ [u8;10];3]"),
        ("BONUS", "truckBonus", "u16"),
        ("LAND", "land", "[u16;10]"),
        ("BAG", "bag", "[u32;8]"),
        ("BAG_START", "bagStart", "u8"),
        ("BAG_STEP", "bagStep", "u8"),
        ("GARDEN_HIRE", "gardenHire", "[u32;2]"),
        ("PRICES", "products", "[u32;12]"),
        ("ORDER_MULTIPLIER", "orderMultiplier", "[u32;10]"),
        ("ORDER_BONUS", "orderBonus", "[u32;10]"),
    ] {
        out.push_str(&format!("pub const {name}: {ty} = {};\n", cfg[key]));
    }
    out.push_str("pub const SITES: [&[[i16;2]];10] = [");
    for sites in cfg["buildSites"].as_array().unwrap() {
        out.push_str(&format!("&{sites},"));
    }
    out.push_str("];");
    out.push_str("pub const SHARED: [&[u8];12] = [");
    for zones in cfg["sharedProducts"].as_array().unwrap() {
        out.push_str(&format!("&{zones},"));
    }
    out.push_str("];");
    out.push_str("pub const UPGRADES: [&[&[u32]];10] = [");
    for zone in cfg["upgrades"].as_array().unwrap() {
        out.push_str("&[");
        for prices in zone.as_array().unwrap() {
            out.push_str(&format!("&{prices},"));
        }
        out.push_str("],");
    }
    out.push_str("];");
    // Stable hero numbers, independent of Wardrobe display order.
    let packs_path = "../src/packs.json";
    println!("cargo:rerun-if-changed={packs_path}");
    let packs: serde_json::Value = serde_json::from_slice(&fs::read(packs_path).unwrap()).unwrap();
    out.push_str("pub const PACKS: &[(u8, &[u8], u64)] = &[");
    for pack in packs.as_array().unwrap() {
        out.push_str(&format!(
            "({}, &{}, {}),",
            pack["id"], pack["heroes"], pack["price"]
        ));
    }
    out.push_str("];");
    fs::write(
        PathBuf::from(env::var("OUT_DIR").unwrap()).join("economy.rs"),
        out,
    )
    .unwrap();
}
