import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? listFiles(full) : [full]
  })
}

/**
 * Gera o sw.js no build com a lista de todos os arquivos do app.
 * A versão do cache é o hash do conteúdo: muda só quando algo muda de fato,
 * e é isso que faz o celular baixar a versão nova.
 */
function offline(): Plugin {
  return {
    name: 'folego-offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const files: string[] = []
      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName.endsWith('.map')) continue
        files.push(fileName)
        hash.update(fileName).update(item.type === 'chunk' ? item.code : item.source)
      }
      const publicDir = join(process.cwd(), 'public')
      for (const full of listFiles(publicDir)) {
        const rel = relative(publicDir, full).split('\\').join('/')
        files.push(rel)
        hash.update(rel).update(readFileSync(full))
      }
      const version = hash.digest('hex').slice(0, 12)
      const assets = ['./', ...[...new Set(files)].sort().map((f) => `./${f}`)]
      const template = readFileSync(join(process.cwd(), 'src/sw-template.js'), 'utf8')
      const source = template.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(assets, null, 2))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// Caminhos relativos no build: o app funciona em qualquer subpasta,
// como https://usuario.github.io/folego/ no GitHub Pages.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [react(), offline()],
}))
