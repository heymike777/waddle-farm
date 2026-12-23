# Waddle Farm release plan

## 1. Separate the networks during judging

- Keep waddle.farm, www.waddle.farm, Vercel previews, the offline file and existing Node tools on Devnet. Preserve the current Devnet session, tutorial, wardrobe and local farm keys.
- Use one public network profile for the browser and Rust. Keep private RPCs out of client builds. Reject incomplete Mainnet builds, mixed addresses and wallet signatures on the wrong network.
- Exercise both profiles offline with fixtures. Verify the public Devnet build after the push. No program deployment, wallet funding, real purchases or migration in this stage.

## 2. Prepare a private beta after judging

- Confirm MagicBlock access, validator and RPCs. Establish the checkpoint budget and test recovery across devices, session expiry, the tenth backup and final undelegation.
- Choose separate program, upgrade authority, shop admin and treasury accounts. Secure authority changes with a multisig. Review shop rules, rights, metadata hosting, rent and fees before enabling purchases.
- Review the program and signing flows independently. Test all ten zones, real mobile wallets, recovery, failed transactions, monitoring and rollback. Keep cash rewards off.
- Only after explicit approval, configure the reviewed Mainnet profile, build and verify the program, initialize its own collection and shop, and test with a small group on a separate deployment.

## 3. Public cutover

- Require a separate release decision before changing the Vercel build or allowing the public domain. Preserve a Devnet access path and explain that test farms and NFTs stay on Devnet.
- Verify the live cluster, program, RPC, store and error rates. Roll back the site to the last Devnet deployment if necessary. A site rollback does not reverse on-chain operations.
