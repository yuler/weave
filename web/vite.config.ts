import path from 'node:path'
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function getGitHash(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    try {
      return execSync('git write-tree', { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().slice(0, 7)
    } catch {
      return process.env.VITE_GIT_HASH || 'uncommitted'
    }
  }
}

function getBuildTime(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}

function serveDesignMd(): Plugin {
  const designMdPath = path.resolve(__dirname, '../DESIGN.md')
  return {
    name: 'serve-design-md',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ? req.url.split('?')[0] : ''
        if (url === '/design.md') {
          if (fs.existsSync(designMdPath)) {
            const content = fs.readFileSync(designMdPath, 'utf-8')
            res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
            res.setHeader('Access-Control-Allow-Origin', '*')
            res.end(content)
            return
          }
        }
        next()
      })
    },
    generateBundle() {
      if (fs.existsSync(designMdPath)) {
        this.emitFile({
          type: 'asset',
          fileName: 'design.md',
          source: fs.readFileSync(designMdPath, 'utf-8'),
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const parentEnv = loadEnv(mode, process.cwd() + '/..', '')
  const mergedEnv = { ...parentEnv, ...env, ...process.env }

  const webPort = parseInt(mergedEnv.WEB_PORT || mergedEnv.VITE_PORT || '5173', 10)
  const serverPort = mergedEnv.SERVER_PORT || mergedEnv.PORT || '8080'

  return {
    plugins: [
      tailwindcss(),
      react(),
      serveDesignMd(),
    ],
    define: {
      __BUILD_TIME__: JSON.stringify(getBuildTime()),
      __GIT_HASH__: JSON.stringify(getGitHash()),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: webPort,
      proxy: {
        '/api': {
          target: `http://localhost:${serverPort}`,
          changeOrigin: true,
        },
        '/ws': {
          target: `ws://localhost:${serverPort}`,
          ws: true,
        },
      },
    },
  }
})
