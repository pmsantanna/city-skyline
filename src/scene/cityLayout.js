/* ══════════════════════════════════════════════════════════════════
   Urbanismo — dois passos:
   1. dentro do quarteirão: edifícios em grade, do maior para o menor
      (footprint ∝ √métodos, altura ∝ linhas)
   2. entre quarteirões: shelf packing por área, do maior para o menor,
      com ruas de largura fixa entre eles
   Flat de propósito: hierarquia profunda de pacotes vira labirinto;
   um distrito por pacote lê melhor de cima.
   ══════════════════════════════════════════════════════════════════ */

const GAP = 0.55        // rua entre edifícios
const STREET = 1.6      // avenida entre quarteirões
const PLOT_PAD = 0.7    // calçada do quarteirão

export const footprintOf = c => Math.min(0.5 + Math.sqrt(c.methods) * 0.22, 2.6)
export const heightOf = c => Math.min(0.25 + c.lines / 70, 7.5)

export function buildCity(project) {
  // 1 ─ cada pacote vira um quarteirão com grade interna
  const districts = project.packages.map(pkg => {
    const buildings = pkg.classes.map(c => ({
      ...c,
      id: `${pkg.name}.${c.name}`,
      w: footprintOf(c),
      h: heightOf(c),
    }))
    const cols = Math.ceil(Math.sqrt(buildings.length))
    const rows = Math.ceil(buildings.length / cols)
    const cell = Math.max(...buildings.map(b => b.w)) + GAP

    buildings.forEach((b, i) => {
      b.lx = (i % cols) * cell + cell / 2
      b.lz = Math.floor(i / cols) * cell + cell / 2
    })

    return {
      name: pkg.name,
      buildings,
      w: cols * cell + PLOT_PAD * 2,
      d: rows * cell + PLOT_PAD * 2,
    }
  })

  // 2 ─ prateleiras: quarteirões em fileiras de largura limitada
  const sorted = [...districts].sort((a, b) => b.w * b.d - a.w * a.d)
  const totalArea = sorted.reduce((a, d) => a + d.w * d.d, 0)
  const maxRowW = Math.sqrt(totalArea) * 1.5

  let cursorX = 0, cursorZ = 0, rowDepth = 0
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity

  for (const d of sorted) {
    if (cursorX > 0 && cursorX + d.w > maxRowW) {
      cursorX = 0
      cursorZ += rowDepth + STREET
      rowDepth = 0
    }
    d.x = cursorX
    d.z = cursorZ
    cursorX += d.w + STREET
    rowDepth = Math.max(rowDepth, d.d)

    minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x + d.w)
    minZ = Math.min(minZ, d.z); maxZ = Math.max(maxZ, d.z + d.d)
  }

  // centraliza a cidade na origem
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2
  for (const d of sorted) {
    d.x -= cx; d.z -= cz
    for (const b of d.buildings) {
      b.x = d.x + PLOT_PAD + b.lx
      b.z = d.z + PLOT_PAD + b.lz
    }
  }

  return {
    districts: sorted,
    span: Math.max(maxX - minX, maxZ - minZ),
  }
}
