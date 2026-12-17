#![allow(unexpected_cfgs)]
use borsh::{BorshDeserialize, BorshSerialize};
use ephemeral_rollups_sdk::{
    consts::{EXTERNAL_UNDELEGATE_DISCRIMINATOR, MAGIC_CONTEXT_ID, MAGIC_PROGRAM_ID},
    cpi::{
        delegate_account, undelegate_account, DelegateAccounts, DelegateConfig,
        DELEGATION_PROGRAM_ID,
    },
    ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder},
};
use mpl_core::instructions::{CreateCollectionV2CpiBuilder, CreateV2CpiBuilder};
use solana_program::{
    account_info::AccountInfo,
    clock::Clock,
    entrypoint,
    entrypoint::ProgramResult,
    program::{invoke, invoke_signed},
    program_error::ProgramError,
    pubkey,
    pubkey::Pubkey,
    rent::Rent,
    sysvar::Sysvar,
};
use solana_system_interface::{instruction as system, program::ID as SYSTEM};

solana_program::declare_id!("2s5yq8Yt8ow1G9Wy7wtmH6NeVJoNA1HcJLZDHjTxVnvW");
const EU: Pubkey = pubkey!("MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e");
const DEVNET_SHOP: Pubkey = pubkey!("8NZMiChYeGFhrZPSrVMacVXkgvMhK5RvAgQLBcZJUSLp");
const ORDERS: [u8; 12] = [4, 2, 3, 5, 3, 6, 2, 4, 6, 3, 5, 2];
const SALE: (i16, i16) = (1160, 4740);
const PLOTS: [(i16, i16); 20] = [
    (-4214, -5620),
    (-3745, -4944),
    (-3275, -4268),
    (-2806, -3592),
    (-3520, -6102),
    (-3051, -5426),
    (-2581, -4750),
    (-2112, -4074),
    (-2826, -6584),
    (-2357, -5908),
    (-1887, -5232),
    (-1418, -4556),
    (-2132, -7066),
    (-1663, -6390),
    (-1193, -5714),
    (-724, -5038),
    (-1438, -7548),
    (-969, -6872),
    (-499, -6196),
    (-30, -5520),
];
const INVALID: ProgramError = ProgramError::InvalidInstructionData;
fn check(ok: bool) -> ProgramResult {
    if ok {
        Ok(())
    } else {
        Err(INVALID)
    }
}

#[derive(BorshDeserialize, BorshSerialize, Default)]
struct Farm {
    version: u8,
    owner: [u8; 32],
    session: [u8; 32],
    expires: i64,
    rev: u32,
    coins: u32,
    sales: u32,
    received: u8,
    inventory: u8,
    worker: bool,
    position: (i16, i16),
    at: i64,
    pick_at: i64,
    throw_at: i64,
    ready: [i64; 20],
}

#[derive(BorshDeserialize)]
struct Action {
    kind: u8,
    position: (i16, i16),
    at: i64,
}

fn near(a: (i16, i16), b: (i16, i16), limit: i64) -> bool {
    let delta = |x: i16, y: i16| (i64::from(x) - i64::from(y)).pow(2);
    delta(a.0, b.0) + delta(a.1, b.1) <= limit.pow(2)
}
impl Farm {
    fn load(info: &AccountInfo) -> Result<Self, ProgramError> {
        check(info.owner == &ID && info.is_writable)?;
        let state = Self::try_from_slice(&info.try_borrow_data()?)?;
        check(
            state.version == 1
                && info.key == &Pubkey::find_program_address(&[b"farm", &state.owner], &ID).0,
        )?;
        Ok(state)
    }
    fn save(&mut self, info: &AccountInfo) -> ProgramResult {
        self.rev = self.rev.checked_add(1).ok_or(INVALID)?;
        Ok(self.serialize(&mut &mut info.try_borrow_mut_data()?[..])?)
    }
    fn play(&mut self, action: Action, now: i64) -> ProgramResult {
        let Action { kind, position, at } = action;
        // The chain bounds clock drift and total elapsed time. Millimetres and ms only.
        check(at >= now - 20000 && at <= now + 2000 && at >= self.at)?;
        check(near(
            position,
            self.position,
            (at - self.at).min(20000) * 625 / 100 + 10,
        ))?;
        if kind == 20 {
            check(at >= self.throw_at && self.inventory > 0 && near(position, SALE, 1341))?;
            self.inventory -= 1;
            self.received += 1;
            self.throw_at = at + 146;
            if self.received == ORDERS[self.sales as usize % ORDERS.len()] {
                self.coins = self
                    .coins
                    .checked_add(u32::from(self.received) * 4)
                    .ok_or(INVALID)?;
                self.sales = self.sales.checked_add(1).ok_or(INVALID)?;
                self.received = 0;
                self.throw_at = at + 1460;
            }
        } else {
            let i = kind as usize;
            check(
                i < PLOTS.len()
                    && near(position, PLOTS[i], 1382)
                    && self.inventory < 4 + 2 * (self.sales / 3).min(3) as u8
                    && at >= self.pick_at
                    && at >= self.ready[i],
            )?;
            self.pick_at = at + 108;
            self.ready[i] = at + if self.worker { 2200 } else { 4400 };
            self.inventory += 1;
        }
        self.position = position;
        self.at = at;
        Ok(())
    }
    fn hire(&mut self) -> ProgramResult {
        check(!self.worker)?;
        self.coins = self
            .coins
            .checked_sub(32)
            .ok_or(ProgramError::InsufficientFunds)?;
        self.worker = true;
        Ok(())
    }
}

entrypoint!(process);
fn process(program: &Pubkey, accounts: &[AccountInfo], data: &[u8]) -> ProgramResult {
    check(program == &ID)?;
    if let Some(raw) = data.strip_prefix(&EXTERNAL_UNDELEGATE_DISCRIMINATOR) {
        let [farm, buffer, payer, sys] = accounts else {
            return Err(INVALID);
        };
        check(sys.key == &SYSTEM && buffer.is_signer && buffer.owner == &DELEGATION_PROGRAM_ID)?;
        let seeds: Vec<Vec<u8>> = borsh::from_slice(raw)?;
        check(
            seeds.len() == 2
                && seeds[0] == b"farm"
                && seeds[1].len() == 32
                && farm.key == &Pubkey::find_program_address(&[b"farm", &seeds[1]], program).0,
        )?;
        return undelegate_account(farm, program, buffer, payer, sys, seeds);
    }
    let (&op, args) = data.split_first().ok_or(INVALID)?;
    let [user, farm, rest @ ..] = accounts else {
        return Err(INVALID);
    };
    if !user.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if op == 4 || op == 5 {
        return shop(accounts, op, args);
    }
    let now = Clock::get()?.unix_timestamp * 1000;
    if op == 0 || op == 6 {
        let seeds: &[&[u8]] = &[b"farm", user.key.as_ref()];
        let (key, bump) = Pubkey::find_program_address(seeds, program);
        check(farm.key == &key && farm.is_writable && args.len() == 32 && args != [0; 32])?;
        let mut state = if op == 0 && farm.data_is_empty() {
            let sys = rest.first().ok_or(INVALID)?;
            check(farm.owner == &SYSTEM && sys.key == &SYSTEM)?;
            let initial = Farm {
                version: 1,
                owner: user.key.to_bytes(),
                coins: 16,
                sales: 1,
                position: SALE,
                at: now,
                ..Farm::default()
            };
            let size = borsh::object_length(&initial)?;
            let rent = Rent::get()?
                .minimum_balance(size)
                .saturating_sub(farm.lamports());
            let signer: &[&[&[u8]]] = &[&[b"farm", user.key.as_ref(), &[bump]]];
            if rent > 0 {
                invoke(
                    &system::transfer(user.key, farm.key, rent),
                    &[user.clone(), farm.clone(), sys.clone()],
                )?;
            }
            invoke_signed(
                &system::allocate(farm.key, size as u64),
                &[farm.clone(), sys.clone()],
                signer,
            )?;
            invoke_signed(
                &system::assign(farm.key, program),
                &[farm.clone(), sys.clone()],
                signer,
            )?;
            initial
        } else {
            Farm::load(farm)?
        };
        check(state.owner == user.key.to_bytes())?;
        state.session.copy_from_slice(args);
        state.expires = now + 4 * 3600 * 1000;
        state.save(farm)?;
        if op == 6 {
            return Ok(());
        }
        let [sys, owner, dlp, buffer, record, meta] = rest else {
            return Err(INVALID);
        };
        check(sys.key == &SYSTEM && owner.key == program && dlp.key == &DELEGATION_PROGRAM_ID)?;
        for (tag, account, pid) in [
            (b"buffer".as_slice(), buffer, program),
            (b"delegation", record, dlp.key),
            (b"delegation-metadata", meta, dlp.key),
        ] {
            check(account.key == &Pubkey::find_program_address(&[tag, farm.key.as_ref()], pid).0)?;
        }
        return delegate_account(
            DelegateAccounts {
                payer: user,
                pda: farm,
                owner_program: owner,
                buffer,
                delegation_record: record,
                delegation_metadata: meta,
                delegation_program: dlp,
                system_program: sys,
            },
            seeds,
            DelegateConfig {
                validator: Some(EU),
                commit_frequency_ms: u32::MAX,
            },
        );
    }
    let mut state = Farm::load(farm)?;
    check(
        (state.session == user.key.to_bytes() && now < state.expires)
            || (op == 3 && state.owner == user.key.to_bytes()),
    )?;
    check(args.starts_with(&state.rev.to_le_bytes()))?;
    let payload = &args[4..];
    match op {
        1 => {
            check(!payload.is_empty() && payload.len() <= 32 * 13 && payload.len() % 13 == 0)?;
            for bytes in payload.chunks_exact(13) {
                state.play(Action::try_from_slice(bytes)?, now)?;
            }
        }
        2 if payload.is_empty() => state.hire()?,
        3 if payload.is_empty() => {
            let [ctx, magic] = rest else {
                return Err(INVALID);
            };
            check(ctx.key == &MAGIC_CONTEXT_ID && magic.key == &MAGIC_PROGRAM_ID)?;
            state.session = [0; 32];
            state.expires = 0;
            state.save(farm)?;
            return MagicIntentBundleBuilder::new(user.clone(), ctx.clone(), magic.clone())
                .commit_and_undelegate(&[farm.clone()])
                .build_and_invoke();
        }
        _ => return Err(INVALID),
    }
    state.save(farm)
}

// Immutable SKU order. Only the collection authority PDA can issue wardrobe items.
const ITEMS: [(&str, &str, u64); 11] = [
    ("sprout", "Sprout Cap", 1),
    ("beanie", "Snow Puff", 2),
    ("wizard", "Stardust", 4),
    ("crown", "Royal Gold", 8),
    ("ladybug", "Ladybug", 1),
    ("jet", "Jetpack", 4),
    ("reef", "Mini Reef", 8),
    ("shades", "Cool Blue", 2),
    ("hearts", "Lovebug", 4),
    ("wings", "Butterflies", 2),
    ("rainbow", "Rainbow", 10),
];
fn shop(accounts: &[AccountInfo], op: u8, args: &[u8]) -> ProgramResult {
    let [payer, collection, authority, core, sys, rest @ ..] = accounts else {
        return Err(INVALID);
    };
    let (coll, cb) = Pubkey::find_program_address(&[b"collection"], &ID);
    let (auth, ab) = Pubkey::find_program_address(&[b"authority"], &ID);
    check(
        collection.key == &coll
            && authority.key == &auth
            && core.key == &mpl_core::ID
            && sys.key == &SYSTEM
            && payer.is_signer,
    )?;
    let uri = |id: &str| format!("https://pocket-harvest-tau.vercel.app/nft/{id}.json");
    if op == 4 {
        check(args.is_empty() && collection.data_is_empty())?;
        return CreateCollectionV2CpiBuilder::new(core)
            .collection(collection)
            .payer(payer)
            .update_authority(Some(authority))
            .system_program(sys)
            .name("Pocket Harvest".into())
            .uri(uri("collection"))
            .invoke_signed(&[&[b"collection", &[cb]]]);
    }
    let [treasury, asset] = rest else {
        return Err(INVALID);
    };
    check(
        treasury.key == &DEVNET_SHOP
            && collection.owner == core.key
            && args.len() == 9
            && asset.data_is_empty(),
    )?;
    let (id, name, price) = *ITEMS.get(args[0] as usize).ok_or(INVALID)?;
    let (item, bump) = Pubkey::find_program_address(&[b"item", payer.key.as_ref(), args], &ID);
    check(asset.key == &item)?;
    invoke(
        &system::transfer(payer.key, treasury.key, price * 1_000_000),
        &[payer.clone(), treasury.clone(), sys.clone()],
    )?;
    CreateV2CpiBuilder::new(core)
        .asset(asset)
        .collection(Some(collection))
        .authority(Some(authority))
        .payer(payer)
        .owner(Some(payer))
        .system_program(sys)
        .name(name.into())
        .uri(uri(id))
        .invoke_signed(&[
            &[b"authority", &[ab]],
            &[b"item", payer.key.as_ref(), args, &[bump]],
        ])
}

#[cfg(test)]
mod tests {
    use super::*;
    fn initial() -> Farm {
        Farm {
            position: SALE,
            sales: 1,
            coins: 16,
            ..Farm::default()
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
        assert_eq!(borsh::object_length(&farm).unwrap(), 276);
        assert!(farm.play(action(20, 100), 100).is_err());
        for (kind, at) in [(0, 2000), (1, 2200), (20, 4300), (20, 4480)] {
            farm.play(action(kind, at), at).unwrap();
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
        farm.play(action(0, 7000), 7000).unwrap();
        assert_eq!(farm.ready[0], 9200);
    }
    #[test]
    fn impossible_moves_and_capacity() {
        let mut f = initial();
        assert!(f.play(action(0, 100), 100).is_err());
        assert!(f.play(action(0, 3000), 0).is_err());
        f.play(action(0, 3000), 3000).unwrap();
        assert!(f.play(action(0, 4000), 4000).is_err());
        assert!(f.play(action(1, 3050), 3050).is_err());
        assert!(f.play(action(20, 3400), 3400).is_err());
        f.inventory = 4;
        assert!(f.play(action(1, 4200), 4200).is_err());
        assert!(f
            .play(
                Action {
                    kind: 255,
                    position: SALE,
                    at: 9900
                },
                9900
            )
            .is_err());
    }
}
