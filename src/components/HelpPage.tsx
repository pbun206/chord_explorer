import { useRef, useEffect } from 'react'

export default function HelpPage({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-600 rounded-lg shadow-2xl w-full max-w-xl max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-200 dark:border-neutral-700">
          <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 tracking-wide">chord explorer · help</span>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 text-sm px-2 py-0.5 transition-colors">✕</button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex flex-col gap-5 text-[12px] text-neutral-700 dark:text-neutral-300">

          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">chord search</h2>
            <p>The search box lists diatonic chords from all modes of the chord tonic (and bar tonic). Type to filter.</p>
            <div className="flex flex-col gap-1.5 bg-neutral-50 dark:bg-neutral-700 rounded p-3">
              <Row code="cct:Bb,Eb" desc="chord must contain those chord tones" />
              <Row code="cat:D" desc="chord must contain those available tensions (not chord tones)" />
              <Row code="catt:D" desc="chord tones OR available tensions (union of cct and cat)" />
              <Row code="cot:2" desc="≥2 common tones with previous chord" />
              <Row code="root:G" desc="chord root matches (comma-separated)" />
              <Row code="V" desc="word-boundary roman numeral match" />
              <Row code="dom" desc="filter by harmonic function: dom / sub / t (tonic)" />
              <Row code="dorian" desc="filter by mode name (partial match)" />
              <Row code="seventh" desc="filter by chord type: seventh, triad, suspended, diminished, augmented" />
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">scoring system</h2>
            <p>Each result has a score determining its default sort order. Higher = more contextually relevant. Prev/next bonuses are independent — both can apply.</p>
            <div className="flex flex-col gap-1.5 bg-neutral-50 dark:bg-neutral-700 rounded p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500 mt-0.5">root motion (prev → current, current → next)</p>
              <ScoreRow score="+0.25" label="dom →↓5th" desc="dominant chord resolves down a fifth (V7→I motion)" />
              <ScoreRow score="+0.125" label="→↓5th" desc="non-dominant chord resolves down a fifth" />
              <ScoreRow score="+0.0625" label="→↓4th" desc="chord resolves down a fourth" />
              <ScoreRow score="+0.25" label="dim →↑½" desc="diminished chord leads up by half step (leading-tone resolution)" />
              <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500 mt-1">complexity match (applies per neighbor)</p>
              <ScoreRow score="+0.25" label="same type" desc="both triads, both power chords, or both 7th chords" />
              <ScoreRow score="+0.0625" label="same quality" desc="identical chord quality (e.g. both maj7)" />
              <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500 mt-1">bass voice leading</p>
              <ScoreRow score="+0.125" label="lament ½" desc="a chord tone is a half step above/below a neighbor bass" />
              <ScoreRow score="+0.0625" label="lament 1" desc="a chord tone is a whole step above/below a neighbor bass" />
              <ScoreRow score="×2" label="lament cont." desc="same inversion qualifies for both directions (continuous descending line through the chord)" />
              <ScoreRow score="+0.0625" label="bass step↑" desc="root ascends a step or half step from prev bass" />
              <ScoreRow score="×2" label="bass step↑ cont." desc="ascending motion also continues to next chord's bass" />
              <ScoreRow score="+0.0625" label="pedal point" desc="root matches bass of both prev and next chord" />
              <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500 mt-1">harmony</p>
              <ScoreRow score="+0–0.125" label="harmony sim" desc="Dice similarity of harmonic chromas with prev/next chord (×0.125, applied per neighbor)" />
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Lament bass chords appear as separate slash-chord entries (e.g. E7/G♯) when an inversion creates a stronger approach note.</p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">harmonic functions</h2>
            <div className="flex flex-col gap-1.5 bg-neutral-50 dark:bg-neutral-700 rounded p-3">
              <Row code="T (tonic)" desc="I, III, VI — stable, restful" />
              <Row code="S (subdominant)" desc="II, IV — pre-dominant tension" />
              <Row code="D (dominant)" desc="V, VII — active, pulls toward tonic" />
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">bass tab</h2>
            <p>Select bass note freely via the circle, or click an inversion button to snap to a chord tone. The voice leading panel shows the interval motion from the previous chord's bass to the current, and from current to next.</p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">available chord types</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 bg-neutral-50 dark:bg-neutral-700 rounded p-3">
              <ChordRow name="major" symbol="" />
              <ChordRow name="minor" symbol="m" />
              <ChordRow name="diminished" symbol="°" />
              <ChordRow name="augmented" symbol="⁺" />
              <ChordRow name="power" symbol="⁵" />
              <ChordRow name="tritone" symbol="♭⁵" />
              <ChordRow name="sus2" symbol="sus2" />
              <ChordRow name="sus4" symbol="sus4" />
              <ChordRow name="dom 7" symbol="⁷" />
              <ChordRow name="major 7" symbol="△⁷" />
              <ChordRow name="minor 7" symbol="m⁷" />
              <ChordRow name="minor-major 7" symbol="m△⁷" />
              <ChordRow name="diminished 7" symbol="°⁷" />
              <ChordRow name="half-dim 7" symbol="ø⁷" />
              <ChordRow name="dom 7 sus2" symbol="⁷sus2" />
              <ChordRow name="dom 7 sus4" symbol="⁷sus4" />
              <ChordRow name="aug dom 7" symbol="⁺⁷" />
              <ChordRow name="placeholder" symbol="?" />
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">keyboard shortcuts</h2>
            <div className="flex flex-col gap-1.5 bg-neutral-50 dark:bg-neutral-700 rounded p-3">
              <Row code="Space" desc="play / stop" />
              <Row code="Ctrl+Z" desc="undo" />
              <Row code="Esc" desc="close this panel" />
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}

function Row({ code, desc }: { code: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <code className="shrink-0 text-[11px] bg-white dark:bg-neutral-600 border border-neutral-200 dark:border-neutral-500 rounded px-1.5 py-0.5 font-mono text-neutral-800 dark:text-neutral-200 min-w-[100px] text-center">{code}</code>
      <span className="text-[11px] text-neutral-600 dark:text-neutral-400">{desc}</span>
    </div>
  )
}

function ChordRow({ name, symbol }: { name: string; symbol: string }) {
  return (
    <div className="flex items-center gap-2">
      <code className="text-[11px] font-mono text-neutral-800 dark:text-neutral-200 w-6 text-right shrink-0">{symbol || '—'}</code>
      <span className="text-[11px] text-neutral-600 dark:text-neutral-400">{name}</span>
    </div>
  )
}

function ScoreRow({ score, label, desc }: { score: string; label: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="shrink-0 text-[11px] font-mono font-bold text-neutral-800 dark:text-neutral-200 w-10">{score}</span>
      <span className="shrink-0 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 w-28">{label}</span>
      <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{desc}</span>
    </div>
  )
}
