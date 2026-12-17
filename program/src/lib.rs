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
    fields: [Field; 2],
    active: u8,
    stars: [u8; 2],
    xp: u64,
}

mod chapter;
use chapter::Stage;
const LEGACY_SIZE: usize = 276;
const PROFILE_SIZE: usize = 486;

#[derive(BorshDeserialize, BorshSerialize, Default)]
struct Field {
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
    #[inline(never)]
    fn decode(bytes: &[u8]) -> Result<Self, ProgramError> {
        // The entire v1 account is the prefix of v2. Never reinterpret truncated v2 data as v1.
        let mut data = [0; PROFILE_SIZE];
        check(
            (bytes.first() == Some(&1) && bytes.len() == LEGACY_SIZE)
                || (bytes.first() == Some(&2) && bytes.len() == PROFILE_SIZE)
                || (bytes.first() == Some(&3) && bytes.len() == chapter::LENGTH),
        )?;
        let len = bytes.len().min(PROFILE_SIZE);
        data[..len].copy_from_slice(&bytes[..len]);
        let state = Self::try_from_slice(&data)?;
        check(state.active < if state.version == 3 { 10 } else { 2 })?;
        Ok(state)
    }
    fn load(info: &AccountInfo) -> Result<Self, ProgramError> {
        check(info.owner == &ID && info.is_writable)?;
        let state = Self::decode(&info.try_borrow_data()?)?;
        check(info.key == &Pubkey::find_program_address(&[b"farm", &state.owner], &ID).0)?;
        Ok(state)
    }
    fn progress(&mut self) {
        self.xp = 0;
        for (index, f) in self.fields.iter().enumerate() {
            let (sold, potatoes) = f.totals(index == 1);
            let goals = if index == 0 {
                [sold >= 50, f.worker && f.sales >= 3, f.sales >= 20]
            } else {
                [f.sales >= 20, potatoes >= 50, f.worker && f.sales >= 9]
            };
            let mask = u8::from(goals[0]) | (u8::from(goals[1]) << 1) | (u8::from(goals[2]) << 2);
            self.stars[index] = mask;
            self.xp +=
                sold + potatoes + 10 * u64::from(f.sales) + 250 * u64::from(mask.count_ones());
        }
    }
    fn visit_island(&mut self, info: &AccountInfo, target: u8) -> ProgramResult {
        if self.version != 3 {
            return self.travel(target);
        }
        check(target < 10 && target != self.active)?;
        self.progress();
        let unlocked = match target {
            0 => true,
            1 | 2 => self.stars[target as usize - 1] & 1 != 0,
            _ => {
                Stage::try_from_slice(&info.try_borrow_data()?[chapter::range(target - 1)])?.stars
                    & 1
                    != 0
            }
        };
        check(unlocked)?;
        self.active = target;
        Ok(())
    }
    fn travel(&mut self, target: u8) -> ProgramResult {
        check(self.version == 2 && target <= 1 && target != self.active)?;
        check(target == 0 || self.fields[0].totals(false).0 >= 50)?;
        self.active = target;
        Ok(())
    }
    fn save(&mut self, info: &AccountInfo) -> ProgramResult {
        self.rev = self.rev.checked_add(1).ok_or(INVALID)?;
        self.progress();
        if self.version == 3 {
            let bytes = info.try_borrow_data()?;
            for i in 2..10 {
                let stage = Stage::try_from_slice(&bytes[chapter::range(i)])?;
                self.xp += u64::from(stage.xp) + 250 * u64::from(stage.stars.count_ones());
            }
        }
        let data = borsh::to_vec(self)?;
        let len = if self.version == 1 {
            LEGACY_SIZE
        } else {
            PROFILE_SIZE
        };
        check(
            info.data_len()
                == if self.version == 3 {
                    chapter::LENGTH
                } else {
                    len
                }
                && data.len() == PROFILE_SIZE,
        )?;
        info.try_borrow_mut_data()?[..len].copy_from_slice(&data[..len]);
        Ok(())
    }
}
impl Field {
    // Every other order in Potato Hills requests potatoes, starting with the first.
    fn totals(&self, hills: bool) -> (u64, u64) {
        let mut sold = 0;
        let mut potatoes = 0;
        for (i, &count) in ORDERS.iter().enumerate() {
            let repeats = self.sales as usize / ORDERS.len()
                + usize::from(i < (self.sales as usize % ORDERS.len()));
            let n = u64::from(count) * repeats as u64;
            sold += n;
            if hills && i % 2 == 0 {
                potatoes += n;
            }
        }
        (sold, potatoes)
    }
    fn play(&mut self, action: Action, now: i64, hills: bool) -> ProgramResult {
        let potatoes = hills && self.sales.is_multiple_of(2);
        let order = ORDERS[self.sales as usize % ORDERS.len()];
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
            if self.received == order {
                self.coins = self
                    .coins
                    .checked_add(u32::from(self.received) * if potatoes { 6 } else { 4 })
                    .ok_or(INVALID)?;
                self.sales = self.sales.checked_add(1).ok_or(INVALID)?;
                self.received = 0;
                self.throw_at = at + 1460;
            }
        } else {
            let i = kind as usize;
            if hills {
                check((i % 4 < 2) == potatoes && self.inventory + self.received < order)?;
            }
            check(
                i < PLOTS.len()
                    && near(position, PLOTS[i], 1382)
                    && self.inventory < 4 + 2 * (self.sales / 3).min(3) as u8
                    && at >= self.pick_at
                    && at >= self.ready[i],
            )?;
            self.pick_at = at + 108;
            self.ready[i] =
                at + (if potatoes { 6000 } else { 4400 }) / if self.worker { 2 } else { 1 };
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
    if matches!(op, 0 | 6 | 8 | 9) {
        let seeds: &[&[u8]] = &[b"farm", user.key.as_ref()];
        let (key, bump) = Pubkey::find_program_address(seeds, program);
        check(farm.key == &key && farm.is_writable && args.len() == 32 && args != [0; 32])?;
        let (version, size) = match op {
            9 => (3, chapter::LENGTH),
            8 => (2, PROFILE_SIZE),
            _ => (1, LEGACY_SIZE),
        };
        let mut state = if op != 6 && farm.data_is_empty() {
            let sys = rest.first().ok_or(INVALID)?;
            check(farm.owner == &SYSTEM && sys.key == &SYSTEM)?;
            let initial = Farm {
                version,
                owner: user.key.to_bytes(),
                fields: [
                    Field {
                        coins: 16,
                        sales: 1,
                        position: SALE,
                        at: now,
                        ..Field::default()
                    },
                    Field::default(),
                ],
                ..Farm::default()
            };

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
        // Only a wallet-signed L1 delegation can fund and resize a legacy account.
        if version > state.version {
            let sys = rest.first().ok_or(INVALID)?;
            check(sys.key == &SYSTEM)?;
            let extra = Rent::get()?
                .minimum_balance(size)
                .saturating_sub(farm.lamports());
            if extra > 0 {
                invoke(
                    &system::transfer(user.key, farm.key, extra),
                    &[user.clone(), farm.clone(), sys.clone()],
                )?;
            }
            let initial_len = farm.data_len();
            farm.resize(size)?;
            farm.try_borrow_mut_data()?[initial_len..size].fill(0);
            state.version = version;
        }
        check(op == 6 || state.version == version)?;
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
        1 if state.active < 2 => {
            check(!payload.is_empty() && payload.len() <= 32 * 13 && payload.len() % 13 == 0)?;
            for bytes in payload.chunks_exact(13) {
                state.fields[state.active as usize].play(
                    Action::try_from_slice(bytes)?,
                    now,
                    state.active == 1,
                )?;
            }
        }
        2 if state.active < 2 && payload.is_empty() => {
            state.fields[state.active as usize].hire()?
        }
        7 if payload.len() == 1 => state.visit_island(farm, payload[0])?,
        10 if state.version == 3 && state.active >= 2 => {
            let range = chapter::range(state.active);
            let mut bytes = farm.try_borrow_mut_data()?;
            let mut stage = Stage::try_from_slice(&bytes[range.clone()])?;
            stage.visit(state.active, payload, now)?;
            stage.serialize(&mut &mut bytes[range])?;
        }
        3 if payload.is_empty() => {
            let [ctx, magic] = rest else {
                return Err(INVALID);
            };
            check(ctx.key == &MAGIC_CONTEXT_ID && magic.key == &MAGIC_PROGRAM_ID)?;
            state.session = [0; 32];
            state.expires = 0;
            state.save(farm)?;
            return MagicIntentBundleBuilder::new(user.clone(), ctx.clone(), magic.clone())
                .commit_and_undelegate(std::slice::from_ref(farm))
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
mod tests;
