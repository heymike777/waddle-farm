import { defineConfig, loadEnv } from 'vite'
import { networkConfig } from './scripts/network-config.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['FRONTEND_RPC_URL', 'MAINNET_FRONTEND_RPC_URL', 'VERCEL'])
  const profile = networkConfig(mode, env)
  return {
    define: { 'import.meta.env.WADDLE_PROFILE': JSON.stringify(profile) },
    build: { outDir: profile.id === 'mainnet' ? 'dist-mainnet' : 'dist' },
  }
})
