import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // Two pages are built, not one.
  //
  //   index.html  the earlier prototype screens, on their own made-up data
  //   desk.html   the real order desk, which talks to the server
  //
  // The order desk is being built fresh rather than grown out of the
  // prototype, so the two stand side by side until the new one covers enough
  // to replace the old one.
  build: {
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        desk: fileURLToPath(new URL('./desk.html', import.meta.url)),
      },
    },
  },
})
