import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { assertValidEnv, isDeployedMode } from './config/validateEnv'

export default defineConfig(({ mode, isPreview }) => {
  // DEV and PROD builds take their configuration only from the process
  // environment (Cloudflare Pages). Disabling .env file loading for them stops
  // local files (.env, .env.local, ...) from leaking into a deployed build.
  // LOCAL (mode `localdev`) loads .env.localdev.local as usual.
  const deployed = isDeployedMode(mode)
  const envDir = deployed ? false : process.cwd()

  // `vite preview` only serves an existing build; there is nothing to validate.
  if (!isPreview) {
    assertValidEnv(mode, loadEnv(mode, envDir, 'VITE_'))
  }

  return {
    plugins: [react()],
    envDir,
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      strictPort: false,
      proxy: {
        // Proxy backend calls so the browser sees them as same-origin,
        // sidestepping the CORS preflight on SAM local.
        '/api': {
          target: 'http://127.0.0.1:3000',
          changeOrigin: true,
        },
      },
    },
  }
})
