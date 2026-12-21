use super::*;
use mpl_core::{accounts::BaseAssetV1, types::UpdateAuthority};

// Append in the order of the saved 1-based hero IDs, excluding Duckling (1).
const SKINS: [(&str, &str); 26] = [
    ("bonk", "BONK Dog"),
    ("jupiter", "Jupiter Cat"),
    ("stitches", "Stitches"),
    ("oracle", "Oracle"),
    ("sol", "Sol"),
    ("blaze", "Blaze"),
    ("pudgy-blue", "Pudgy Blue"),
    ("pudgy-pink", "Pudgy Pink"),
    ("phantom", "Phantom"),
    ("popcat", "POPCAT"),
    ("solana", "Solana"),
    ("helius", "Helius"),
    ("magicblock", "MagicBlock"),
    ("orca", "Orca"),
    ("raydium", "Raydium"),
    ("ecosystem-call", "Eno · Ecosystem Call"),
    ("claynosaurz", "Claynosaurz"),
    ("dogwifhat", "dogwifhat"),
    ("kumeka-team", "Kumeka Team"),
    ("superteam", "Superteam"),
    ("simon", "Simon · Ecosystem Call"),
    ("honey-bear", "Okay Bears"),
    ("banana-scout", "SMB"),
    ("pengu", "PENGU"),
    ("meteora", "Meteora"),
    ("loader", "Loader"),
];

// SK01 | fee wallet | 26 * (lamports u64, lifetime truck threshold u16).
const SIZE: usize = 36 + 10 * SKINS.len();
fn rule(bytes: &[u8]) -> Result<(u64, u16), ProgramError> {
    check(bytes.len() == 10)?;
    let price = u64::from_le_bytes(bytes[..8].try_into().map_err(|_| INVALID)?);
    let trucks = u16::from_le_bytes(bytes[8..].try_into().map_err(|_| INVALID)?);
    check((price == 0 && trucks > 0) || (price > 0 && price <= 1_000_000_000_000 && trucks == 0))?;
    Ok((price, trucks))
}

pub(super) fn configure(accounts: &[AccountInfo], args: &[u8]) -> ProgramResult {
    let [admin, config, sys] = accounts else {
        return Err(INVALID);
    };
    let (key, bump) = Pubkey::find_program_address(&[b"skins"], &ID);
    check(
        admin.is_signer
            && admin.key == &DEVNET_SHOP
            && config.key == &key
            && sys.key == &SYSTEM
            && args.len() == SIZE
            && args.starts_with(b"SK01")
            && args[4..36] != [0; 32],
    )?;
    for bytes in args[36..].chunks_exact(10) {
        // An empty slot retires a listing without changing existing asset IDs.
        // quote() still requires a positive price or milestone, even for an exact match.
        if bytes != [0; 10] {
            rule(bytes)?;
        }
    }
    if config.data_is_empty() {
        check(config.owner == &SYSTEM)?;
        let rent = Rent::get()?
            .minimum_balance(SIZE)
            .saturating_sub(config.lamports());
        if rent > 0 {
            invoke(&system::transfer(admin.key, config.key, rent), accounts)?;
        }
        let seeds: &[&[&[u8]]] = &[&[b"skins", &[bump]]];
        invoke_signed(&system::allocate(config.key, SIZE as u64), accounts, seeds)?;
        invoke_signed(&system::assign(config.key, &ID), accounts, seeds)?;
    }
    check(config.owner == &ID && config.data_len() == SIZE)?;
    config.try_borrow_mut_data()?.copy_from_slice(args);
    Ok(())
}

pub(super) fn skin(hero: u8) -> Result<(&'static str, &'static str), ProgramError> {
    SKINS
        .get(usize::from(hero.checked_sub(2).ok_or(INVALID)?))
        .copied()
        .ok_or(INVALID)
}

// Pack ID | random nonce | exact total in lamports. The client cannot choose
// the members or substitute a reward, retired skin or different recipient.
pub(super) fn pack(
    treasury: &Pubkey,
    config: &AccountInfo,
    args: &[u8],
) -> Result<(&'static [u8], u64), ProgramError> {
    check(args.len() == 17 && args[1..9] != [0; 8])?;
    let &(_, members, price) = economy::PACKS
        .iter()
        .find(|p| p.0 == args[0])
        .ok_or(INVALID)?;
    check(price > 0 && args[9..] == price.to_le_bytes())?;
    check(config.owner == &ID && config.key == &Pubkey::find_program_address(&[b"skins"], &ID).0)?;
    let data = config.try_borrow_data()?;
    check(data.len() == SIZE && data.starts_with(b"SK01") && &data[4..36] == treasury.as_ref())?;
    for &hero in members {
        skin(hero)?;
        let offset = 36 + 10 * usize::from(hero - 2);
        check(rule(&data[offset..offset + 10])?.0 > 0)?;
    }
    Ok((members, price))
}

pub(super) fn quote(
    payer: &Pubkey,
    treasury: &Pubkey,
    extra: &[AccountInfo],
    args: &[u8],
) -> Result<(&'static str, &'static str, u64), ProgramError> {
    let [config, proof @ ..] = extra else {
        return Err(INVALID);
    };
    check(
        args.len() == 19
            && config.owner == &ID
            && config.key == &Pubkey::find_program_address(&[b"skins"], &ID).0,
    )?;
    let (id, name) = skin(args[0])?;
    let data = config.try_borrow_data()?;
    let offset = 36 + 10 * usize::from(args[0] - 2);
    check(
        data.len() == SIZE
            && data.starts_with(b"SK01")
            && &data[4..36] == treasury.as_ref()
            && data[offset..offset + 10] == args[9..],
    )?;
    let (price, trucks) = rule(&args[9..])?;
    if trucks > 0 {
        // A unique Core asset PDA doubles as the receipt, even after transfer.
        // Use the committed L1 copy, never a client-provided count.
        let [farm] = proof else { return Err(INVALID) };
        check(
            args[1..9] == [0; 8]
                && farm.key == &Pubkey::find_program_address(&[b"farm", payer.as_ref()], &ID).0
                && (farm.owner == &ID || farm.owner == &DELEGATION_PROGRAM_ID),
        )?;
        let state = Farm::decode(&farm.try_borrow_data()?)?;
        check(
            state.version == 3
                && state.owner == payer.to_bytes()
                && u16::from_le_bytes(state.fields[0].checkpoint.reserved) >= trucks,
        )?;
    } else {
        check(proof.is_empty() && args[1..9] != [0; 8])?;
    }
    Ok((id, name, price))
}

pub(super) fn verify_outfit(
    owner: &[u8; 32],
    payload: &[u8],
    assets: &[AccountInfo],
) -> ProgramResult {
    let &[hero, hat, pack, glasses, effect] = payload else {
        return Err(INVALID);
    };
    let expected = [
        if hero == 1 { None } else { Some(skin(hero)?.0) },
        match hat {
            3..=6 => Some(ITEMS[usize::from(hat - 3)].0),
            _ => None,
        },
        match pack {
            5..=7 => Some(ITEMS[usize::from(pack - 1)].0),
            _ => None,
        },
        match glasses {
            3..=4 => Some(ITEMS[usize::from(glasses + 4)].0),
            _ => None,
        },
        match effect {
            3..=4 => Some(ITEMS[usize::from(effect + 6)].0),
            _ => None,
        },
    ];
    let mut supplied = assets.iter();
    for id in expected.into_iter().flatten() {
        let account = supplied.next().ok_or(INVALID)?;
        check(account.owner == &mpl_core::ID)?;
        let asset = BaseAssetV1::from_bytes(&account.try_borrow_data()?).map_err(|_| INVALID)?;
        check(
            asset.key == mpl_core::types::Key::AssetV1
                && asset.owner.to_bytes() == *owner
                && asset.update_authority
                    == UpdateAuthority::Collection(
                        Pubkey::find_program_address(&[b"collection"], &ID).0,
                    )
                && matches_metadata_uri(&asset.uri, id),
        )?;
    }
    check(supplied.next().is_none())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_admin_can_publish_valid_prices_and_rewards() {
        let config_key = Pubkey::find_program_address(&[b"skins"], &ID).0;
        let mut bytes = [0; SIZE];
        let (mut a, mut b, mut c) = (1, 1, 1);
        let mut accounts = [
            AccountInfo::new(&DEVNET_SHOP, false, true, &mut a, &mut [], &SYSTEM, false),
            AccountInfo::new(&config_key, false, true, &mut b, &mut bytes, &ID, false),
            AccountInfo::new(&SYSTEM, false, false, &mut c, &mut [], &SYSTEM, true),
        ];
        let mut proposal = [0; SIZE];
        proposal[..4].copy_from_slice(b"SK01");
        proposal[4..36].copy_from_slice(Pubkey::new_unique().as_ref());
        for rule in proposal[36..].chunks_exact_mut(10) {
            rule[..8].copy_from_slice(&1_000_000u64.to_le_bytes());
        }
        assert!(configure(&accounts, &proposal).is_err());
        accounts[0].is_signer = true;
        accounts[0].key = &SYSTEM;
        assert!(configure(&accounts, &proposal).is_err());
        accounts[0].key = &DEVNET_SHOP;
        proposal[SIZE - 2] = 3;
        assert!(configure(&accounts, &proposal).is_err());
        proposal[SIZE - 10..SIZE - 2].fill(0);
        let retired = 36 + (17 - 2) * 10;
        proposal[retired..retired + 10].fill(0);
        configure(&accounts, &proposal).unwrap();
        let mut args = [0; 19];
        args[0] = 17;
        args[1] = 1;
        let wallet = Pubkey::try_from(&proposal[4..36]).unwrap();
        assert!(quote(&SYSTEM, &wallet, &accounts[1..2], &args).is_err());
        args[9..17].copy_from_slice(&1_000_000u64.to_le_bytes());
        assert!(quote(&SYSTEM, &wallet, &accounts[1..2], &args).is_err());
        args[0] = 16;
        assert_eq!(
            quote(&SYSTEM, &wallet, &accounts[1..2], &args).unwrap().2,
            1_000_000
        );
        assert_eq!(&accounts[1].try_borrow_data().unwrap()[..], &proposal);
    }

    #[test]
    fn only_a_matching_core_asset_authorizes_a_skin() {
        check_loader(metadata_uri("loader"));
        check_loader("https://waddle-farm.vercel.app/nft/loader.json".into());
        check_loader("https://pocket-harvest-tau.vercel.app/nft/loader.json".into());
    }

    fn check_loader(uri: String) {
        let owner = Pubkey::new_unique().to_bytes();
        let mut raw = vec![1]; // AssetV1
        raw.extend(owner);
        raw.push(2); // UpdateAuthority::Collection
        raw.extend(
            Pubkey::find_program_address(&[b"collection"], &ID)
                .0
                .to_bytes(),
        );
        raw.extend([0; 4]);
        raw.extend((uri.len() as u32).to_le_bytes());
        raw.extend(uri.as_bytes());
        raw.push(0);
        let key = Pubkey::new_unique();
        let mut lamports = 1;
        let info = AccountInfo::new(
            &key,
            false,
            false,
            &mut lamports,
            &mut raw,
            &mpl_core::ID,
            false,
        );
        let proofs = std::slice::from_ref(&info);
        let loader = [27, 1, 2, 1, 1];
        assert!(verify_outfit(&owner, &[1, 2, 2, 1, 1], &[]).is_ok());
        assert!(verify_outfit(&owner, &loader, &[]).is_err());
        assert!(verify_outfit(&owner, &loader, proofs).is_ok());
        assert!(verify_outfit(&[0; 32], &loader, proofs).is_err());
        assert!(verify_outfit(&owner, &[2, 1, 2, 1, 1], proofs).is_err());
        assert!(verify_outfit(&owner, &[27, 3, 2, 1, 1], proofs).is_err());
        info.try_borrow_mut_data().unwrap()[34] ^= 1;
        assert!(verify_outfit(&owner, &loader, proofs).is_err());
    }
}
