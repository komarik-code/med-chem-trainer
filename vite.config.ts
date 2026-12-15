import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Для GitHub Pages сайт живе за адресою https://<user>.github.io/<repo>/,
// тому base = "/<repo>/". У GitHub Actions назва репозиторію береться автоматично
// з GITHUB_REPOSITORY; локально можна задати BASE_PATH вручну.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
// репозиторій виду <user>.github.io публікується в корені домену
const base = process.env.BASE_PATH ?? (repo && !repo.endsWith('.github.io') ? `/${repo}/` : '/')

/** Після збирання створює sw.js зі списком усіх файлів сайту — для роботи без інтернету. */
function offlinePlugin(): Plugin {
  let root = ''
  let outDir = ''
  return {
    name: 'offline-sw',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const files: Record<string, string> = {}
      const paths = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !f.name.startsWith('.') && f.name !== 'sw.js')
        .map((f) => join(f.parentPath, f.name))
        .sort()
      for (const p of paths) {
        files[relative(outDir, p).split(sep).join('/')] = createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 12)
      }
      const template = readFileSync(join(root, 'src/sw.template.js'), 'utf8')
      writeFileSync(join(outDir, 'sw.js'), template.replace('__FILES__', () => JSON.stringify(files)))
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), offlinePlugin()],
})
