import * as THREE from 'three'

/* ══════════════════════════════════════════════════════════════════
   Fachadas — janelas acesas geradas em canvas, estilo pixel art.
   Uma textura única POR EDIFÍCIO (seed = id da classe) — nada de
   bucket compartilhado se repetindo de prédio em prédio. Grade fina
   (mais colunas/andares) pra ficar densa como uma torre de verdade.
   Densidade de luz ∝ métodos: prédio movimentado acende mais.
   ══════════════════════════════════════════════════════════════════ */

const COLS = 10, ROWS = 16
const CELL_W = 7, CELL_H = 9
const WIN_W = 4.6, WIN_H = 6.4

const FACADE = '#0c0c11'
const WARM = '#ffe1b3'
const COOL = '#d8ecff'
const DIM_LIT = '#5c563d'
const OFF = '#242432'

const cache = new Map()

function hashSeed(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0
  return h || 1
}

function makeFacade(seedStr, density) {
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL_W
  canvas.height = ROWS * CELL_H
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = FACADE
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // rand determinístico por edifício, pra cidade ser estável mas cada
  // fachada ser única — sem dois prédios com a mesma "colagem"
  let s = (hashSeed(seedStr) ^ (density * 2654435761)) >>> 0 || 1
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)

  const pLit = 0.22 + density * 0.2       // density 0..3 → 22%..82% acesas
  // leve variação de banda por andar — alguns pisos técnicos mais apagados
  const floorDim = new Array(ROWS).fill(0).map(() => rand() < 0.12)

  for (let r = 0; r < ROWS; r++) {
    const rowMul = floorDim[r] ? 0.35 : 1
    for (let c = 0; c < COLS; c++) {
      const roll = rand()
      let color = OFF
      if (roll < pLit * rowMul) color = rand() < 0.68 ? WARM : COOL
      else if (roll < pLit * rowMul + 0.09) color = DIM_LIT
      ctx.fillStyle = color
      ctx.fillRect(
        c * CELL_W + (CELL_W - WIN_W) / 2,
        r * CELL_H + (CELL_H - WIN_H) / 2,
        WIN_W, WIN_H,
      )
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter      // pixel art: sem borrão
  tex.minFilter = THREE.NearestFilter
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/* litRatio 0..1 → textura própria do edifício (por seed), repeat certo
   pra dimensão dele */
export function facadeFor(litRatio, seed, w, h) {
  const density = Math.min(3, Math.floor(litRatio * 4))
  const key = `${seed}:${density}`
  if (!cache.has(key)) cache.set(key, makeFacade(String(seed), density))

  const tex = cache.get(key).clone()
  tex.needsUpdate = true
  // janela sempre do mesmo tamanho no mundo:
  // uma coluna de janelas a cada ~0.4 de largura, um andar a cada ~0.62
  const repeatX = Math.max(0.4, (w / 0.4) / COLS)
  const repeatY = Math.max(0.3, (h / 0.62) / ROWS)
  tex.repeat.set(repeatX, repeatY)
  return tex
}
