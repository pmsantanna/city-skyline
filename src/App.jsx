import { useState } from 'react'
import City from './scene/City'
import { demoCity } from './demo-city'

/* ══════════════════════════════════════════════════════════════════
   CIDADE — um projeto Java visto de cima, à noite.
   Pacotes são quarteirões. Classes são edifícios: altura ∝ linhas,
   base ∝ √métodos. Interfaces são translúcidas — contrato, não
   construção. O que domina o skyline é o que domina a manutenção.
   ══════════════════════════════════════════════════════════════════ */

const C = {
  bg: '#0a0a0a', panel: '#101010', border: '#1c1c1b',
  dim: '#555', muted: '#83817b', ink: '#e8e6e1', amber: '#ffbd2e', red: '#ff5f57',
}
const mono = { fontFamily: "'JetBrains Mono', monospace" }
const fmt = n => Number(n ?? 0).toLocaleString('pt-BR')
const bridge = typeof window !== 'undefined' ? window.cidade : null

const KIND_PT = { class: 'classe', interface: 'interface', enum: 'enum', record: 'record' }

const css = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400&family=JetBrains+Mono:wght@300;400&display=swap');
* { margin:0; padding:0; box-sizing:border-box; }
body { background:${C.bg}; color:${C.ink}; font-family:'Space Grotesk',system-ui,sans-serif; font-weight:300; overflow:hidden; }
button.acao {
  background:none; border:1px solid ${C.dim}; color:${C.ink}; cursor:pointer;
  font-family:'JetBrains Mono',monospace; font-size:11px; letter-spacing:.2em;
  text-transform:uppercase; padding:11px 20px; transition:border-color .4s ease, color .4s ease;
}
button.acao:hover { border-color:${C.ink}; }
button.acao:disabled { opacity:.4; cursor:default; }
button.acao.fantasma { border-color:${C.border}; color:${C.muted}; }
button.acao.fantasma:hover { color:${C.ink}; }
::selection { background:${C.ink}; color:${C.bg}; }
`

/* ── tela de abertura ── */
function Start({ onCity }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const abrir = async () => {
    setBusy(true); setError(null)
    const res = await bridge.pickAndScan()
    setBusy(false)
    if (res.canceled) return
    if (!res.ok) { setError(res.error); return }
    onCity(res.city)
  }

  return (
    <div style={{ height: '100vh', display: 'grid', placeItems: 'center' }}>
      <div style={{ width: 400, maxWidth: '90vw' }}>
        <h1 style={{ fontWeight: 300, fontSize: 30, letterSpacing: '-0.02em' }}>Cidade</h1>
        <p style={{ ...mono, fontSize: 10, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.dim, marginTop: 8, lineHeight: 2 }}>
          um projeto java visto de cima, à noite<br />
          pacotes são quarteirões · classes, edifícios
        </p>

        {error && (
          <p style={{ ...mono, fontSize: 11, color: C.red, marginTop: 20, lineHeight: 1.6 }}>{error}</p>
        )}
        {!bridge && (
          <p style={{ ...mono, fontSize: 10, color: C.dim, marginTop: 20, lineHeight: 1.7 }}>
            modo web: sem o Electron não dá para abrir pastas — visite a demonstração.
          </p>
        )}

        <div style={{ display: 'flex', gap: 12, marginTop: 28 }}>
          <button className="acao" disabled={!bridge || busy} onClick={abrir}>
            {busy ? 'escaneando…' : 'abrir projeto java'}
          </button>
          <button className="acao fantasma" onClick={() => onCity(demoCity)}>
            visitar databridge
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── painel inspetor ── */
function Inspector({ project, selected, onBack, onSelect }) {
  const maiores = project.packages
    .flatMap(p => p.classes)
    .sort((a, b) => b.lines - a.lines)
    .slice(0, 6)

  return (
    <aside style={{
      position: 'fixed', top: 0, right: 0, bottom: 0, width: 320,
      borderLeft: `1px solid ${C.border}`, background: 'rgba(10,10,10,0.88)',
      backdropFilter: 'blur(3px)', padding: '28px 26px', overflowY: 'auto', zIndex: 2,
    }}>
      <div style={{ ...mono, fontSize: 9, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.dim, marginBottom: 6 }}>
        {project.name}
      </div>

      {!selected ? (
        <>
          <h2 style={{ fontWeight: 300, fontSize: 22 }}>A cidade inteira</h2>
          <div style={{ ...mono, fontSize: 11, color: C.muted, marginTop: 18, lineHeight: 2.1 }}>
            {fmt(project.stats.classes)} edifícios · {fmt(project.packages.length)} quarteirões<br />
            {fmt(project.stats.lines)} linhas · escaneado em {project.stats.ms}ms
          </div>

          <div style={{ ...mono, fontSize: 9, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.dim, marginTop: 30, paddingBottom: 10, borderBottom: `1px solid ${C.border}` }}>
            skyline · maiores edifícios
          </div>
          {maiores.map(cl => (
            <button key={`${cl.package}.${cl.name}`}
              onClick={() => onSelect({ ...cl, id: `${cl.package}.${cl.name}` })}
              style={{
                display: 'flex', justifyContent: 'space-between', width: '100%', gap: 12,
                padding: '9px 0', borderBottom: `1px solid ${C.border}`, background: 'none',
                border: 'none', borderBottomStyle: 'solid', cursor: 'pointer', ...mono, fontSize: 11,
              }}>
              <span style={{ color: C.ink }}>{cl.name}</span>
              <span style={{ color: C.dim }}>{fmt(cl.lines)} ln</span>
            </button>
          ))}

          <div style={{ ...mono, fontSize: 10, color: C.dim, marginTop: 30, lineHeight: 2 }}>
            arraste para orbitar · scroll aproxima<br />
            hover num edifício acende o quarteirão<br />
            interfaces são translúcidas — contrato,<br />não construção
          </div>
        </>
      ) : (
        <>
          <h2 style={{ fontWeight: 300, fontSize: 22, wordBreak: 'break-all' }}>{selected.name}</h2>
          <div style={{ ...mono, fontSize: 10, color: C.amber, marginTop: 4 }}>
            {KIND_PT[selected.kind] ?? selected.kind}
          </div>
          <div style={{ ...mono, fontSize: 11, color: C.muted, marginTop: 20, lineHeight: 2.2 }}>
            <span style={{ color: C.dim }}>quarteirão</span><br />
            {selected.package}<br /><br />
            <span style={{ color: C.dim }}>dimensões</span><br />
            {fmt(selected.lines)} linhas · {fmt(selected.methods)} métodos<br /><br />
            <span style={{ color: C.dim }}>planta</span><br />
            <span style={{ wordBreak: 'break-all' }}>{selected.file}</span>
          </div>
        </>
      )}

      <button className="acao fantasma" style={{ marginTop: 34 }} onClick={onBack}>
        ← outra cidade
      </button>
    </aside>
  )
}

/* ── App ── */
export default function App() {
  const [project, setProject] = useState(null)
  const [selected, setSelected] = useState(null)

  return (
    <>
      <style>{css}</style>
      {!project ? (
        <Start onCity={p => { setProject(p); setSelected(null) }} />
      ) : (
        <div style={{ height: '100vh' }}>
          <City project={project} selected={selected} onSelect={setSelected} />
          <Inspector project={project} selected={selected} onSelect={setSelected}
                     onBack={() => { setProject(null); setSelected(null) }} />
          <div style={{
            position: 'fixed', bottom: 18, left: 22, zIndex: 2,
            ...mono, fontSize: 9, letterSpacing: '0.3em', textTransform: 'uppercase', color: C.dim,
          }}>
            cidade · {fmt(project.stats.classes)} edifícios · noite permanente
          </div>
        </div>
      )}
    </>
  )
}
