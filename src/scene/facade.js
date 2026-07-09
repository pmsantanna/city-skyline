import * as THREE from 'three'

/* ══════════════════════════════════════════════════════════════════
   Fachadas — janelas acesas geradas em canvas, estilo pixel art.
   Poucas texturas compartilhadas (4 densidades × 3 variações), cada
   edifício clona e ajusta o repeat para manter a janela SEMPRE do
   mesmo tamanho — prédio maior tem mais janelas, não janelas maiores.
   Densidade de luz ∝ métodos: prédio movimentado acende mais.
   ══════════════════════════════════════════════════════════════════ */

const COLS = 6, ROWS = 8
const CELL_W = 10, CELL_H = 14
const WIN_W = 5, WIN_H = 7

const FACADE = '#0d0d12'
const WARM = '#ffdcab'
const COOL = '#cfe6ff'
const DIM_LIT = '#544f3a'
const OFF = '#232330'

const cache = new Map()

function makeFacade(density, seedIdx) {
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL_W
  canvas.height = ROWS * CELL_H
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = FACADE
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // rand determinístico por bucket+variação, para a cidade ser estável
  let s = density * 7919 + seedIdx * 104729 + 17
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)

  const pLit = 0.06 + density * 0.16   // density 0..3 → 6%..54% acesas
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const roll = rand()
      let color = OFF
      if (roll < pLit) color = rand() < 0.7 ? WARM : COOL
      else if (roll < pLit + 0.08) color = DIM_LIT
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

/* litRatio 0..1 → textura clonada com repeat certo para as dimensões */
export function facadeFor(litRatio, variant, w, h) {
  const density = Math.min(3, Math.floor(litRatio * 4))
  const key = `${density}:${variant % 3}`
  if (!cache.has(key)) cache.set(key, makeFacade(density, variant % 3))

  const tex = cache.get(key).clone()
  tex.needsUpdate = true
  // janela sempre do mesmo tamanho no mundo:
  // uma coluna de janelas a cada ~0.55 de largura, um andar a cada ~0.9
  const repeatX = Math.max(0.34, (w / 0.55) / COLS)
  const repeatY = Math.max(0.25, (h / 0.9) / ROWS)
  tex.repeat.set(repeatX, repeatY)
  return tex
}
