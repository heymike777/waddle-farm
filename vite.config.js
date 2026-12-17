import { defineConfig } from 'vite'

export default defineConfig({
  build: { rolldownOptions: { output: { codeSplitting: false } } },
})
