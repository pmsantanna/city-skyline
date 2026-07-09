/* ══════════════════════════════════════════════════════════════════
   Urbanismo orgânico — nada de grade rígida:
   1. dentro do quarteirão: prédios entram um a um, do mais alto pro
      mais baixo, cada um buscando o ponto livre mais próximo do centro
      numa espiral (empacotamento por círculos) — o núcleo do bairro
      fica denso e alto, as bordas afinam, como downtown de verdade.
      Pequena rotação aleatória por prédio quebra o alinhamento perfeito.
   2. entre quarteirões: mesma espiral, agora com os bairros — o maior
      (mais denso) senta no centro da cidade, os outros se acomodam ao
      redor seguindo o relevo do que já foi colocado. Sem fileiras.
   3. uma malha viária (árvore geradora mínima) liga os centros dos
      bairros com curvas suaves — as avenidas que depois viram neon.
   ══════════════════════════════════════════════════════════════════ */

const GAP = 0.55          // rua entre edifícios
const STREET = 1.7        // avenida entre quarteirões
const PLOT_PAD = 0.9       // calçada do quarteirão

export const footprintOf = c => Math.min(0.65 + Math.sqrt(c.methods) * 0.27, 3.3)
export const heightOf = c => Math.min(0.4 + c.lines / 52, 11.5)

/* empacota itens (cada um com raio .r) ao redor da origem, espiralando
   para fora até achar um ponto sem colisão — cidade cresce orgânica
   a partir de um núcleo, não em fileiras */
function packCircles(items, margin, rng) {
  const placed = []
  for (const item of items) {
    if (!placed.length) {
      item.x = 0
      item.z = 0
    } else {
      let angle = rng() * Math.PI * 2
      let radius = 0
      const angleStep = 0.28
      const radiusStep = Math.max(0.06, item.r * 0.05)
      let guard = 0
      for (;;) {
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius
        const collides = placed.some(p => {
          const dx = x - p.x, dz = z - p.z
          const min = item.r + p.r + margin
          return dx * dx + dz * dz < min * min
        })
        if (!collides || guard > 8000) { item.x = x; item.z = z; break }
        angle += angleStep
        radius += radiusStep
        guard++
      }
    }
    placed.push(item)
  }
  return placed
}

/* mesma espiral, mas colisão por retângulo real (não círculo) — bairros
   encostam nas quinas como quarteirões de verdade, sem vão desperdiçado */
function packRects(items, margin, rng) {
  const placed = []
  for (const item of items) {
    const hw = item.w / 2, hd = item.d / 2
    if (!placed.length) {
      item.x = 0
      item.z = 0
    } else {
      let angle = rng() * Math.PI * 2
      let radius = 0
      const angleStep = 0.22
      const radiusStep = Math.max(0.08, Math.min(hw, hd) * 0.06)
      let guard = 0
      for (;;) {
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius
        const collides = placed.some(p => {
          const phw = p.w / 2, phd = p.d / 2
          return Math.abs(x - p.x) < hw + phw + margin && Math.abs(z - p.z) < hd + phd + margin
        })
        if (!collides || guard > 8000) { item.x = x; item.z = z; break }
        angle += angleStep
        radius += radiusStep
        guard++
      }
    }
    placed.push(item)
  }
  return placed
}

/* árvore geradora mínima entre os centros dos bairros — a malha viária */
function roadNetwork(districts) {
  if (districts.length < 2) return []
  const n = districts.length
  const inTree = new Set([0])
  const edges = []
  while (inTree.size < n) {
    let best = null
    for (const i of inTree) {
      for (let j = 0; j < n; j++) {
        if (inTree.has(j)) continue
        const dx = districts[i].x - districts[j].x
        const dz = districts[i].z - districts[j].z
        const dist = dx * dx + dz * dz
        if (!best || dist < best.dist) best = { i, j, dist }
      }
    }
    edges.push({ a: districts[best.i], b: districts[best.j] })
    inTree.add(best.j)
  }
  return edges.map(({ a, b }) => ({
    a: [a.x, a.z], b: [b.x, b.z],
  }))
}

/* rand determinístico por projeto — mesma cidade, mesmo layout sempre */
function makeRng(seedStr) {
  let s = 0
  for (let i = 0; i < seedStr.length; i++) s = (s * 31 + seedStr.charCodeAt(i)) >>> 0
  s ||= 1
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
}

export function buildCity(project) {
  const rng = makeRng(project.name ?? 'cidade')

  // 1 ─ cada pacote vira um quarteirão; prédios entram do mais alto ao
  //     mais baixo, espiralando a partir do centro do bairro
  const districts = project.packages.map(pkg => {
    const buildings = pkg.classes
      .map(c => ({
        ...c,
        id: `${pkg.name}.${c.name}`,
        w: footprintOf(c),
        h: heightOf(c),
      }))
      .sort((a, b) => b.h - a.h)

    buildings.forEach(b => { b.r = b.w * 0.72 })
    packCircles(buildings, GAP, rng)
    buildings.forEach(b => { b.rot = (rng() - 0.5) * 0.22 })

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    for (const b of buildings) {
      minX = Math.min(minX, b.x - b.r); maxX = Math.max(maxX, b.x + b.r)
      minZ = Math.min(minZ, b.z - b.r); maxZ = Math.max(maxZ, b.z + b.r)
    }
    const w = (maxX - minX) + PLOT_PAD * 2
    const d = (maxZ - minZ) + PLOT_PAD * 2
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2
    for (const b of buildings) { b.lx = b.x - cx; b.lz = b.z - cz }

    return { name: pkg.name, buildings, w, d, r: Math.hypot(w, d) / 2 }
  })

  // 2 ─ bairros entram do maior (mais movimentado) ao menor, mesma
  //     espiral — downtown no centro, subúrbios se acomodando ao redor.
  //     d.x/d.z são o CENTRO do bairro (não o canto).
  const sorted = [...districts].sort((a, b) => b.r - a.r)
  packRects(sorted, STREET, rng)

  for (const dist of sorted) {
    for (const b of dist.buildings) {
      b.x = dist.x + b.lx
      b.z = dist.z + b.lz
    }
  }

  const roads = roadNetwork(sorted)

  let span = 0
  for (const d of sorted) {
    span = Math.max(span, Math.hypot(d.x, d.z) * 2 + d.r * 2)
  }

  return { districts: sorted, roads, span: Math.max(span, 12) }
}
