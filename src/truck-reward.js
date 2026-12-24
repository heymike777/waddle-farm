// The Core mint checks the Solana account, even while gameplay stays delegated.
export async function verifyTruckReward(farm, required, live) {
  if ((await farm.committedTrucks()) >= required) return
  const manual = 'Save to Solana and reconnect, then claim in Wardrobe.'
  if (!live) throw Error(manual)
  const { state, session } = live
  if ((state.truck?.completed ?? 0) < required) throw Error('More full trucks required')
  // Legacy saves may already have used all ordinary commits for this delegation.
  if (state.checkpoints >= 10) throw Error(manual)
  const snapshot = await farm.checkpoint(session, state.rev)
  if ((snapshot.truck?.completed ?? 0) < required) throw Error(manual)
}
