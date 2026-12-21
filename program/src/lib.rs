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
const WORKSHOP: (i16, i16) = (13450, -660);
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
mod skins;
mod supply;
mod truck;
use chapter::Stage;
const LEGACY_SIZE: usize = 276;
const PROFILE_SIZE: usize = 486;

#[derive(BorshDeserialize, BorshSerialize, Default)]
struct Land {
    tag: u8,
    frontier: u8,
    paid: u16,
}
mod economy {
    include!(concat!(env!("OUT_DIR"), "/economy.rs"));
}
use economy::{BAG, GARDEN_HIRE, LAND, SHIFT};
fn capacity(tier: u8) -> u8 {
    economy::BAG_START + economy::BAG_STEP * tier.min(BAG.len() as u8)
}

const MAX_CHECKPOINTS: u8 = 10;
const CHECKPOINT_OFFSET: usize = 178;
#[derive(BorshDeserialize, BorshSerialize, Default)]
struct Checkpoint {
    revision: u32,
    count: u8,
    reserved: [u8; 2],
}

impl Checkpoint {
    // A wallet can rotate the gameplay signer without starting a new delegation.
    fn open(&mut self, resume: bool, revision: u32) {
        if !resume {
            *self = Self {
                revision,
                reserved: self.reserved, // lifetime trucks survive undelegation
                count: 0,
            };
        }
    }

    fn request(&mut self, revision: u32) -> Result<bool, ProgramError> {
        if revision <= self.revision {
            return Ok(false);
        }
        check(self.count < MAX_CHECKPOINTS)?;
        self.revision = revision;
        self.count += 1;
        Ok(true)
    }
}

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
    // Keep each 199-byte record and the v1-v3 profile offsets. Plant timers
    // are milliseconds remaining at the latest player or farmhand action.
    grow_ms: [u16; 20],
    bag: u8,
    mixed_sales: u32,
    hand_position: (i16, i16),
    hand_at: i64,
    cargo: u8,
    // Field zero holds the land ledger. Field one's unused land + checkpoint
    // bytes store the daily truck ledger (373..384), see truck.rs.
    land: Land,
    // First field only. Former FD1 padding, profile offsets 178..185.
    checkpoint: Checkpoint,
    // Ten u32 deadlines in the former padding at field offset 108.
    // Each garden owns its own hand. Field zero also stores 2+2 pen roles and 5 crew.
    until: u32,
    // Field one uses bytes 388..428 for WD1 or WD2 outfit preferences.
    shifts: [u32; 9],
    spare: [u8; 4], // Field zero stores lifetime crystals, field one the wardrobe tag and hero.
    reserved: [[u8; 11]; 4],
    layout: [u8; 3],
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
        let mut state = Self::try_from_slice(&data)?;
        for (i, field) in state.fields.iter_mut().enumerate() {
            if field.layout != FIELD_TAG {
                let start = 116 + 199 * i;
                field.upgrade(&data[start..start + 160], i == 1)?;
            }
        }
        state.share_bag();
        let limit = state.zone_count();
        check(state.active < limit)?;
        let land = &mut state.fields[0].land;
        if land.tag == 0 {
            // Grandfather the old star-based route once, before applying new actions.
            land.tag = 1;
            land.paid = 0;
            land.frontier = state.active;
            while land.frontier + 1 < limit {
                let i = land.frontier;
                let mask = if i < 2 {
                    state.stars[i as usize]
                } else {
                    bytes[chapter::range(i).start + 86]
                };
                if mask & 1 == 0 {
                    break;
                }
                land.frontier += 1;
            }
        }
        if land.tag == 3 {
            check(
                state.version == 3
                    && land.frontier < 10
                    && supply::rank(state.active) <= land.frontier
                    && (land.paid == 0
                        || (land.frontier < 9
                            && land.paid
                                < supply::price(economy::ROUTE[land.frontier as usize + 1]))),
            )?;
            return Ok(state);
        }
        check(state.active <= land.frontier && land.frontier < limit)?;
        if land.tag == 1 {
            check(land.paid < 4000)?;
            if land.paid > 0 {
                check(land.frontier + 1 < limit)?;
                let cost = LAND[usize::from(land.frontier) + 1];
                if land.paid >= cost {
                    let refund = land.paid - cost;
                    land.frontier += 1;
                    land.paid = 0;
                    state.fields[0].coins = state.fields[0]
                        .coins
                        .checked_add(u32::from(refund))
                        .ok_or(INVALID)?;
                } else {
                    land.paid += cost.saturating_sub(4000);
                }
            }
            land.tag = 2;
        }
        check(
            land.tag == 2
                && (land.paid == 0
                    || (land.frontier + 1 < limit
                        && land.paid < LAND[usize::from(land.frontier) + 1])),
        )?;
        Ok(state)
    }
    fn load(info: &AccountInfo) -> Result<Self, ProgramError> {
        check(info.owner == &ID && info.is_writable)?;
        let state = Self::decode(&info.try_borrow_data()?)?;
        check(info.key == &Pubkey::find_program_address(&[b"farm", &state.owner], &ID).0)?;
        Ok(state)
    }
    fn share_bag(&mut self) {
        let tier = self.fields[0].bag.max(self.fields[1].bag);
        for f in &mut self.fields {
            f.bag = tier;
        }
    }
    // Route transferable items to the current zone. Unused product bytes in
    // other records can encode timers. Move only the slots listed in SHARED.
    #[inline(never)]
    fn share_goods(&mut self, data: &mut [u8]) {
        for (id, zones) in economy::SHARED.iter().enumerate() {
            let dest = if zones.contains(&self.active) {
                self.active
            } else if id == 1 {
                0
            } else {
                continue;
            };
            let index = |z| chapter::range(z).start + 20 + id;
            let mut n = if dest == 0 {
                self.fields[0].inventory
            } else {
                data[index(dest)]
            };
            for &z in *zones {
                if z == dest {
                    continue;
                }
                let from = if z == 0 {
                    &mut self.fields[0].inventory
                } else {
                    &mut data[index(z)]
                };
                let take = (*from).min(255 - n);
                *from -= take;
                n += take;
            }
            if dest == 0 {
                self.fields[0].inventory = n
            } else {
                data[index(dest)] = n
            }
        }
    }
    // Move the entire treasury into the current zone. Older accounts may
    // have nonzero balances in several zones. Sum them exactly once.
    fn pool(&mut self, info: &AccountInfo) -> ProgramResult {
        let mut coins = self.fields[0]
            .coins
            .checked_add(self.fields[1].coins)
            .ok_or(INVALID)?;
        self.fields[0].coins = 0;
        self.fields[1].coins = 0;
        if self.version == 3 {
            let mut data = info.try_borrow_mut_data()?;
            for i in 2..10 {
                let offset = chapter::range(i).start;
                let slot = &mut data[offset..offset + 4];
                coins = coins
                    .checked_add(u32::from_le_bytes(slot.try_into().map_err(|_| INVALID)?))
                    .ok_or(INVALID)?;
                slot.fill(0);
            }
            if self.active >= 2 {
                let offset = chapter::range(self.active).start;
                data[offset..offset + 4].copy_from_slice(&coins.to_le_bytes());
                return Ok(());
            }
        }
        self.fields[self.active as usize].coins = coins;
        Ok(())
    }
    fn progress(&mut self) {
        self.xp = 0;
        for (index, f) in self.fields.iter().enumerate() {
            let (sold, potatoes) = f.totals(index == 1);
            let goals = if index == 0 {
                [sold >= 50, f.worker && f.bag > 0, f.sales >= 20]
            } else {
                [f.sales >= 20, potatoes >= 50, f.worker && f.sales >= 9]
            };
            let mask = u8::from(goals[0]) | (u8::from(goals[1]) << 1) | (u8::from(goals[2]) << 2);
            self.stars[index] = mask;
            self.xp +=
                sold + potatoes + 10 * u64::from(f.sales) + 250 * u64::from(mask.count_ones());
        }
    }
    fn zone_count(&self) -> u8 {
        match self.version {
            3 => 10,
            2 => 2,
            _ => 1,
        }
    }
    fn travel(&mut self, target: u8) -> ProgramResult {
        check(
            target < self.zone_count()
                && target != self.active
                && supply::rank(target) <= self.fields[0].land.frontier,
        )?;
        self.active = target;
        Ok(())
    }
    #[inline(never)]
    fn expand(&mut self, info: &AccountInfo, action: Action, now: i64) -> ProgramResult {
        let Action { kind, position, at } = action;
        let land = &self.fields[0].land;
        check(
            self.version == 3
                && supply::rank(self.active) == land.frontier
                && supply::rank(kind) == land.frontier + 1
                && kind < 10,
        )?;
        check((-5440..=-4000).contains(&position.0) && (-290..=970).contains(&position.1))?;
        check(at >= now - 20000 && at <= now + 2000)?;
        let cost = supply::price(kind);
        let remaining = cost - land.paid;
        let pay = |coins: &mut u32, origin: (i16, i16), last: i64| -> Result<u16, ProgramError> {
            check(at >= last && near(position, origin, (at - last).min(20000) * 625 / 100 + 30))?;
            let amount = (*coins).min(u32::from(remaining.min(1000)));
            check(amount > 0)?;
            *coins -= amount;
            Ok(amount as u16)
        };
        let amount = if self.active < 2 {
            let f = &mut self.fields[self.active as usize];
            let latest = f.at.max(f.hand_at);
            check(at >= latest)?;
            let n = pay(&mut f.coins, f.position, f.at)?;
            for timer in &mut f.grow_ms {
                *timer = timer.saturating_sub((at - latest).min(65535) as u16);
            }
            f.position = position;
            f.at = at;
            n
        } else {
            let mut data = info.try_borrow_mut_data()?;
            let record = &mut data[chapter::range(self.active)];
            let mut stage = Stage::try_from_slice(record)?;
            let n = pay(&mut stage.coins, stage.position, stage.last)?;
            stage.position = position;
            stage.last = at;
            stage.serialize(&mut &mut record[..])?;
            n
        };
        let land = &mut self.fields[0].land;
        land.paid += amount;
        if land.paid == cost {
            land.frontier += 1;
            land.paid = 0;
        }
        Ok(())
    }
    fn save(&mut self, info: &AccountInfo) -> ProgramResult {
        self.share_bag();
        if self.version == 3 {
            self.share_goods(&mut info.try_borrow_mut_data()?);
        }
        if self.version != 3 {
            self.fields[0].land.tag = 2;
        } else if self.fields[0].land.tag == 0 {
            self.fields[0].land.tag = 3;
        }
        self.pool(info)?;
        self.rev = self.rev.checked_add(1).ok_or(INVALID)?;
        self.progress();
        if self.version == 3 {
            let bytes = info.try_borrow_data()?;
            for i in 2..10 {
                let stage = Stage::try_from_slice(&bytes[chapter::range(i)])?;
                self.xp += u64::from(stage.xp) + 250 * u64::from(stage.stars.count_ones());
            }
        }
        self.write_profile(info)
    }

    // Cosmetic preferences only. Never use these IDs as proof of Core ownership.
    // Keep WD1 until a player saves a character outside its 18 slots.
    fn equip(&mut self, payload: &[u8]) -> ProgramResult {
        let &[hero @ 1..=27, hat @ 1..=6, pack @ 1..=7, glasses @ 1..=4, effect @ 1..=4] = payload
        else {
            return Err(INVALID);
        };
        check(self.version >= 2)?;
        let rev = self.rev.checked_add(1).ok_or(INVALID)?;
        let field = &mut self.fields[1];
        let index = usize::from(hero - 1);
        if hero <= 18 && &field.spare[..3] != b"WD2" {
            let shift = 16 * (index % 2);
            let word = &mut field.shifts[index / 2];
            let look = u32::from_le_bytes([hat | (pack << 4), glasses | (effect << 4), 0, 0]);
            *word = (*word & !(0xffff << shift)) | (look << shift);
            field.spare = [b'W', b'D', b'1', hero];
        } else {
            field.compact_wardrobe();
            field.set_outfit(index, hat, pack, glasses, effect);
            field.spare = [b'W', b'D', b'2', hero];
        }
        self.rev = rev;
        Ok(())
    }

    fn write_profile(&self, info: &AccountInfo) -> ProgramResult {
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
const FIELD_TAG: [u8; 3] = *b"FD1";
impl Field {
    fn compact_wardrobe(&mut self) {
        if &self.spare[..3] == b"WD2" {
            return;
        }
        let old = std::mem::take(&mut self.shifts);
        if &self.spare[..3] != b"WD1" {
            return;
        }
        for i in 0..18 {
            let [a, b, _, _] = (old[i / 2] >> (16 * (i % 2))).to_le_bytes();
            if a != 0 || b != 0 {
                self.set_outfit(i, a & 15, a >> 4, b & 15, b >> 4);
            }
        }
    }

    // WD2 stores three ten-bit outfits per u32. Hat and pack keep their
    // one-based IDs so zero still means unset. Glasses and effects use 0..3.
    fn set_outfit(&mut self, index: usize, hat: u8, pack: u8, glasses: u8, effect: u8) {
        let look = u32::from(hat & 7)
            | (u32::from(pack & 7) << 3)
            | (u32::from(glasses.wrapping_sub(1) & 3) << 6)
            | (u32::from(effect.wrapping_sub(1) & 3) << 8);
        let shift = 10 * (index % 3);
        let word = &mut self.shifts[index / 3];
        *word = (*word & !(0x3ff << shift)) | (look << shift);
    }

    fn upgrade(&mut self, timers: &[u8], hills: bool) -> ProgramResult {
        self.layout = FIELD_TAG;
        self.hand_position = (0, 0);
        self.hand_at = 0;
        self.cargo = 0;
        self.land = Land::default();
        self.checkpoint = Checkpoint::default();
        self.until = 0;
        self.shifts = [0; 9];
        self.spare = [0; 4];
        self.reserved = [[0; 11]; 4];
        self.bag = (self.sales / 3).min(3) as u8;
        self.mixed_sales = if hills { self.sales } else { 0 };
        for (j, bytes) in timers.chunks_exact(8).enumerate() {
            let time = i64::from_le_bytes(bytes.try_into().map_err(|_| INVALID)?);
            self.grow_ms[j] = (time - self.at).clamp(0, 6000) as u16;
        }
        Ok(())
    }
    // Only the old mixed market skipped potatoes on odd orders.
    fn totals(&self, hills: bool) -> (u64, u64) {
        let mut sold = 0;
        let mut potatoes = 0;
        for (i, &count) in ORDERS.iter().enumerate() {
            let repeats = self.sales as usize / ORDERS.len()
                + usize::from(i < (self.sales as usize % ORDERS.len()));
            let n = u64::from(count) * repeats as u64;
            sold += n;
            if hills {
                let old = self.mixed_sales as usize;
                let carrots = if i % 2 == 1 {
                    old / ORDERS.len() + usize::from(i < old % ORDERS.len())
                } else {
                    0
                };
                potatoes += n - u64::from(count) * carrots as u64;
            }
        }
        (sold, potatoes)
    }
    // 0..24 are player actions. Each hired hand has 20 plots and one
    // delivery action. The field is encoded so it can work across zone changes.
    fn play(&mut self, action: Action, now: i64, hills: bool) -> ProgramResult {
        let Action { kind, position, at } = action;
        let latest = self.at.max(self.hand_at);
        check(at >= now - 20000 && at <= now + 2000 && at >= latest)?;
        let working = self.worker && at / 1000 < i64::from(self.until);
        let hand = (25..=66).contains(&kind);
        let kind = if hand {
            let code = kind - 25;
            check(working && code / 21 == u8::from(hills))?;
            check(
                at >= self.hand_at + 260
                    && near(
                        position,
                        self.hand_position,
                        (at - self.hand_at).min(20000) * 4 + 10,
                    ),
            )?;
            code % 21
        } else {
            check(
                at >= self.at
                    && near(
                        position,
                        self.position,
                        (at - self.at).min(20000) * 625 / 100 + 10,
                    ),
            )?;
            kind
        };
        let elapsed = (at - latest).min(65535) as u16;
        for timer in &mut self.grow_ms {
            *timer = timer.saturating_sub(elapsed);
        }
        let order = ORDERS[self.sales as usize % ORDERS.len()];
        let potatoes = hills;
        if (21..=23).contains(&kind) || kind >= 67 {
            // Reserve 24 for hiring and 25..=66 for the two beavers.
            let tier = if kind >= 67 { kind - 64 } else { kind - 21 };
            check(!hills && self.bag == tier && near(position, WORKSHOP, 780))?;
            let cost = *BAG.get(tier as usize).ok_or(INVALID)?;
            self.coins = self
                .coins
                .checked_sub(cost)
                .ok_or(ProgramError::InsufficientFunds)?;
            self.bag += 1;
        } else if kind == 24 {
            check(near(position, (1450, -2720), 780))?;
            self.hire(hills, now)?;
            self.hand_at = at;
        } else if kind == 20 {
            check(at >= self.throw_at && near(position, SALE, 1341))?;
            let load = if hand {
                &mut self.cargo
            } else {
                &mut self.inventory
            };
            *load = load.checked_sub(1).ok_or(INVALID)?;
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
            check(
                i < PLOTS.len()
                    && near(position, PLOTS[i], if hand { 620 } else { 1382 })
                    && self.grow_ms[i] == 0,
            )?;
            if hand {
                check(self.cargo < 6)?;
                self.cargo += 1;
            } else {
                check(self.inventory < capacity(self.bag) && at >= self.pick_at)?;
                self.inventory += 1;
                self.pick_at = at + 108;
            }
            self.grow_ms[i] = (if potatoes { 30 } else { 25 }) * if working { 800 } else { 1000 };
        }
        if hand {
            self.hand_position = position;
            self.hand_at = at;
        } else {
            self.position = position;
            self.at = at;
        }
        Ok(())
    }
    fn hire(&mut self, hills: bool, now: i64) -> ProgramResult {
        let start = u32::try_from(now / 1000).map_err(|_| INVALID)?;
        check(!self.worker || start >= self.until)?;
        self.coins = self
            .coins
            .checked_sub(GARDEN_HIRE[usize::from(hills)])
            .ok_or(ProgramError::InsufficientFunds)?;
        self.until = start.checked_add(SHIFT).ok_or(INVALID)?;
        self.worker = true;
        self.hand_position = (-3860, -2510);
        self.hand_at = self.at;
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
    if op == 17 {
        return skins::configure(accounts, args);
    }
    if matches!(op, 4 | 5 | 18 | 19) {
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
                        layout: FIELD_TAG,
                        coins: 16,
                        sales: 1,
                        position: SALE,
                        at: now,
                        ..Field::default()
                    },
                    Field {
                        layout: FIELD_TAG,
                        ..Field::default()
                    },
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
        state.fields[0].checkpoint.open(op == 6, state.rev);
        state.session.copy_from_slice(args);
        state.expires = now + 4 * 3600 * 1000;
        state.link(&mut farm.try_borrow_mut_data()?)?;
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
                // Periodic snapshots use explicit commit intents (op 13).
                commit_frequency_ms: u32::MAX,
            },
        );
    }
    let mut state = Farm::load(farm)?;
    check(
        (state.session == user.key.to_bytes() && now < state.expires)
            || (op == 3 && state.owner == user.key.to_bytes()),
    )?;
    if op == 13 {
        let [ctx, magic] = rest else {
            return Err(INVALID);
        };
        check(ctx.key == &MAGIC_CONTEXT_ID && magic.key == &MAGIC_PROGRAM_ID)?;
        // A pre-signed pagehide request may race a harvest. Always commit the
        // latest state; never replay gameplay, advance rev or rotate the signer.
        let minimum = u32::from_le_bytes(args.try_into().map_err(|_| INVALID)?);
        // decode() also upgrades legacy timers in memory. Only write a marker
        // once normal gameplay or login has persisted the compact layout.
        check(minimum <= state.rev && farm.try_borrow_data()?[273..276] == FIELD_TAG)?;
        let marker = &mut state.fields[0].checkpoint;
        if !marker.request(state.rev)? {
            return Ok(());
        }
        marker.serialize(
            &mut &mut farm.try_borrow_mut_data()?[CHECKPOINT_OFFSET..CHECKPOINT_OFFSET + 7],
        )?;
        // A rejected CPI rolls back the marker along with this transaction.
        return MagicIntentBundleBuilder::new(user.clone(), ctx.clone(), magic.clone())
            .commit(std::slice::from_ref(farm))
            .build_and_invoke();
    }
    check(args.starts_with(&state.rev.to_le_bytes()))?;
    let payload = &args[4..];
    if op == 14 {
        skins::verify_outfit(&state.owner, payload, rest)?;
        state.equip(payload)?;
        return state.write_profile(farm);
    }
    let seconds = u32::try_from(now / 1000).map_err(|_| INVALID)?;
    // First confirmed action grants one complimentary shift per legacy hire.
    for field in &mut state.fields {
        if field.worker && field.until == 0 {
            field.until = seconds.checked_add(SHIFT).ok_or(INVALID)?;
        }
    }
    if state.version == 3 {
        let mut data = farm.try_borrow_mut_data()?;
        state.link(&mut data)?;
        state.share_goods(&mut data);
        for (zone, slot, index) in chapter::ROLES {
            let end = &mut state.fields[0].shifts[index];
            if *end == 0 && data[chapter::range(zone).start + 32 + slot] != 0 {
                *end = seconds.checked_add(SHIFT).ok_or(INVALID)?;
            }
        }
    }
    if matches!(op, 1 | 10 | 12 | 16) {
        state.pool(farm)?;
    }
    match op {
        1 => {
            check(!payload.is_empty() && payload.len() <= 32 * 13 && payload.len() % 13 == 0)?;
            for bytes in payload.chunks_exact(13) {
                let action = Action::try_from_slice(bytes)?;
                let zone = if (25..=66).contains(&action.kind) {
                    (action.kind - 25) / 21
                } else {
                    state.active
                };
                check(zone < 2 && (zone == 0 || state.version >= 2))?;
                state.fields[zone as usize].play(action, now, zone == 1)?;
            }
        }
        7 if payload.len() == 1 => state.travel(payload[0])?,
        16 if state.version == 3 => state.supply(&mut farm.try_borrow_mut_data()?, payload, now)?,
        12 => state.expand(farm, Action::try_from_slice(payload)?, now)?,
        15 if state.version == 3 && state.active == 0 => {
            state.unload(&mut farm.try_borrow_mut_data()?, payload, now)?;
        }
        10 | 11 if state.version == 3 => {
            // Hired hands can tend either pen while the player is in another zone.
            let (zone, action) = if op == 11 {
                check(
                    payload.len() == 15
                        && supply::rank(payload[0]) <= state.fields[0].land.frontier
                        && ((matches!(payload[0], 2 | 3) && matches!(payload[1], 14..=17))
                            || (matches!(payload[0], 4 | 5 | 6 | 7 | 9) && payload[1] >= 20)),
                )?;
                (payload[0], &payload[1..])
            } else {
                check(state.active >= 2 && payload.first().is_some_and(|kind| *kind < 14))?;
                (state.active, payload)
            };
            let range = chapter::range(zone);
            let mut bytes = farm.try_borrow_mut_data()?;
            let mut stage = Stage::try_from_slice(&bytes[range.clone()])?;
            stage.bag = state.fields[0].bag;
            stage.load_facilities(zone, &state.fields);
            check(action.len() == 14 && supply::allowed(zone, action[0], action[13]))?;
            stage.double_wheat = zone == 8
                && (bytes[chapter::range(4).start + 33] != 0
                    || bytes[chapter::range(6).start + 33] != 0);
            stage.timed_visit(zone, action, now, &mut state.fields[0].shifts)?;
            stage.save_facilities(zone, &mut state.fields);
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
fn metadata_uri(id: &str) -> String {
    format!("https://waddle.farm/nft/{id}.json")
}
// Existing Core assets retain the exact URI from their mint.
fn matches_metadata_uri(uri: &str, id: &str) -> bool {
    uri == metadata_uri(id)
        || uri == format!("https://waddle-farm.vercel.app/nft/{id}.json")
        || uri == format!("https://pocket-harvest-tau.vercel.app/nft/{id}.json")
}
fn shop<'a>(accounts: &[AccountInfo<'a>], op: u8, args: &[u8]) -> ProgramResult {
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

    if op == 4 {
        check(args.is_empty() && collection.data_is_empty())?;
        return CreateCollectionV2CpiBuilder::new(core)
            .collection(collection)
            .payer(payer)
            .update_authority(Some(authority))
            .system_program(sys)
            .name("Waddle Farm".into())
            .uri(metadata_uri("collection"))
            .invoke_signed(&[&[b"collection", &[cb]]]);
    }
    let [treasury, rest @ ..] = rest else {
        return Err(INVALID);
    };
    check(collection.owner == core.key)?;
    let charge = |price| -> ProgramResult {
        if price > 0 {
            invoke(
                &system::transfer(payer.key, treasury.key, price),
                &[payer.clone(), treasury.clone(), sys.clone()],
            )?;
        }
        Ok(())
    };
    let tag: &[u8] = if op == 5 { b"item" } else { b"skin" };
    let mint = |asset: &AccountInfo<'a>, seed: &[u8], id: &str, name: &str| -> ProgramResult {
        let (item, bump) = Pubkey::find_program_address(&[tag, payer.key.as_ref(), seed], &ID);
        check(asset.key == &item && asset.data_is_empty() && asset.owner == &SYSTEM)?;
        CreateV2CpiBuilder::new(core)
            .asset(asset)
            .collection(Some(collection))
            .authority(Some(authority))
            .payer(payer)
            .owner(Some(payer))
            .system_program(sys)
            .name(name.into())
            .uri(metadata_uri(id))
            .invoke_signed(&[
                &[b"authority", &[ab]],
                &[tag, payer.key.as_ref(), seed, &[bump]],
            ])
    };
    if op == 19 {
        let [config, assets @ ..] = rest else {
            return Err(INVALID);
        };
        let (members, price) = skins::pack(treasury.key, config, args)?;
        check(assets.len() == members.len())?;
        charge(price)?;
        let mut seed = [0; 9];
        seed[1..].copy_from_slice(&args[1..9]);
        for (&hero, asset) in members.iter().zip(assets) {
            seed[0] = hero;
            let (id, name) = skins::skin(hero)?;
            mint(asset, &seed, id, name)?;
        }
        return Ok(());
    }
    let [asset, extra @ ..] = rest else {
        return Err(INVALID);
    };
    let (id, name, price) = if op == 18 {
        skins::quote(payer.key, treasury.key, extra, args)?
    } else {
        check(args.len() == 9 && extra.is_empty() && treasury.key == &DEVNET_SHOP)?;
        let (id, name, price) = *ITEMS.get(args[0] as usize).ok_or(INVALID)?;
        (id, name, price * 1_000_000)
    };
    charge(price)?;
    mint(asset, &args[..9], id, name)
}

#[cfg(test)]
mod tests;
