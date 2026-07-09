/* ══════════════════════════════════════════════════════════════════
   Scanner Java — heurístico de propósito.
   Um parser completo (tree-sitter) exigiria módulo nativo recompilado
   para o Electron. Para uma cidade, precisamos de pouco: pacote, tipo,
   linhas e métodos por arquivo. Regex sobre código sem comentários e
   sem strings resolve com margem — e roda milhares de arquivos/s.
   Trocável por tree-sitter depois sem mudar o modelo.
   ══════════════════════════════════════════════════════════════════ */

const fs = require('fs')
const path = require('path')

const SKIP_DIRS = new Set(['target', 'build', 'out', 'node_modules', '.git', '.idea', 'dist'])
const CONTROL = new Set(['if', 'for', 'while', 'switch', 'catch', 'synchronized', 'try', 'do', 'else', 'return', 'new'])

/* remove comentários, strings e text blocks — sobra só estrutura */
function stripNoise(src) {
  return src
    .replace(/"""[\s\S]*?"""/g, '""')        // text blocks (Java 15+)
    .replace(/\/\*[\s\S]*?\*\//g, '')         // /* ... */
    .replace(/\/\/[^\n]*/g, '')               // // ...
    .replace(/"(?:\\.|[^"\\])*"/g, '""')      // "strings"
    .replace(/'(?:\\.|[^'\\])*'/g, "''")      // 'c'
}

function parseFile(fullPath, relPath) {
  const raw = fs.readFileSync(fullPath, 'utf8')
  const lines = raw.split('\n').length
  const clean = stripNoise(raw)

  const pkg = clean.match(/^\s*package\s+([\w.]+)\s*;/m)?.[1] ?? '(default)'

  // primeiro tipo declarado no arquivo = o edifício
  const decl = clean.match(/\b(class|interface|enum|record)\s+(\w+)/)
  if (!decl) return null

  // métodos: assinatura seguida de "{", excluindo palavras de controle
  let methods = 0
  const sig = /\b(\w+)\s*\([^();{}]*\)\s*(?:throws\s+[\w.,\s]+)?\{/g
  for (let m; (m = sig.exec(clean)); ) {
    if (!CONTROL.has(m[1]) && m[1] !== decl[2]) methods++   // construtor fora
  }

  return {
    name: decl[2],
    kind: decl[1],
    package: pkg,
    lines,
    methods,
    file: relPath,
  }
}

function walk(dir, root, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        walk(path.join(dir, entry.name), root, out)
      }
    } else if (entry.name.endsWith('.java') && entry.name !== 'package-info.java') {
      out.push(path.join(dir, entry.name))
    }
  }
}

function scanProject(rootDir) {
  const t0 = Date.now()
  const files = []
  walk(rootDir, rootDir, files)

  const byPackage = new Map()
  let totalLines = 0

  for (const f of files) {
    let parsed = null
    try { parsed = parseFile(f, path.relative(rootDir, f)) } catch { /* arquivo ilegível: pula */ }
    if (!parsed) continue
    totalLines += parsed.lines
    if (!byPackage.has(parsed.package)) byPackage.set(parsed.package, [])
    byPackage.get(parsed.package).push(parsed)
  }

  const packages = [...byPackage.entries()]
    .map(([name, classes]) => ({
      name,
      classes: classes.sort((a, b) => b.lines - a.lines),
    }))
    .sort((a, b) => b.classes.length - a.classes.length)

  return {
    name: path.basename(rootDir),
    packages,
    stats: {
      files: files.length,
      classes: packages.reduce((a, p) => a + p.classes.length, 0),
      lines: totalLines,
      ms: Date.now() - t0,
    },
  }
}

module.exports = { scanProject }
