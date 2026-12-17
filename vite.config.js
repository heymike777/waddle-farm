import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // Only expose the exact public key, never the full environment.
  const { FRONTEND_RPC_URL } = loadEnv(mode, process.cwd(), 'FRONTEND_RPC_URL')
  return {
    define: { 'import.meta.env.FRONTEND_RPC_URL': JSON.stringify(FRONTEND_RPC_URL?.trim() || '') },
    build: { rolldownOptions: { output: { codeSplitting: false } } },
  }
})
