import * as THREE from 'three'

/* ══════════════════════════════════════════════════════════════════
   Paleta neon dos bairros — cada pacote ganha uma cor fixa (hash do
   nome), usada no contorno LED dos prédios, no plasma do quarteirão
   e nas avenidas. Mesma cidade, mesmas cores, sempre.
   ══════════════════════════════════════════════════════════════════ */

const NEON = ['#ffbd2e', '#5ad9ff', '#b98bff', '#ff6fae', '#5affc0', '#8fa8ff']

export function accentFor(name = '') {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return NEON[h % NEON.length]
}

let glow = null
export function glowTexture() {
  if (glow) return glow
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.22)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  glow = new THREE.CanvasTexture(canvas)
  return glow
}
