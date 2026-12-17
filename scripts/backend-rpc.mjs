// Node only. Keep the private endpoint out of the web module graph.
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { base } from '../src/chain.js'

const local = new URL('../.env.local', import.meta.url)
export const backendRpc =
  process.env.BACKEND_RPC_URL?.trim() ||
  (existsSync(local) && parseEnv(readFileSync(local, 'utf8')).BACKEND_RPC_URL?.trim()) ||
  base
