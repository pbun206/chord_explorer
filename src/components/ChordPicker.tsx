import { useState, useRef, useEffect, useMemo } from 'react'
import { Note } from 'tonal'
import { ChordQuality, type NoteName, type IntervalName, intervalsToSymbolFull } from '../lib/types.ts'
import type { ChordName } from '../lib/types.ts'
import {
  searchChords, getChordToneChromas, getChordTonesOrdered, chromatoNoteName,
  intervalToRoman,
  type SearchResult, type HarmonicFunction,
} from '../lib/chordSearch.ts'
import { NUMERAL_MAP, FIFTHS_CHROMAS, FIFTHS_SHARP_NAMES, FIFTHS_FLAT_NAMES, FIFTHS_DEEP_FLAT_NAMES, CHROMA_SHARP_NAMES, CHROMA_FLAT_NAMES, isFlatTonic, QUALITY_INTERVALS } from '../lib/chordData.ts'

function toAscii(note: string): string {
  return note.replace('♯', '#').replace('♭', 'b')
}

const QUALITY_DISPLAY: Record<ChordQuality, string> = {
  [ChordQuality.Placeholder]: '?',
  [ChordQuality.Major]: '', [ChordQuality.Minor]: 'm',
  [ChordQuality.Diminished]: '°', [ChordQuality.Augmented]: '⁺', [ChordQuality.Power]: '⁵', [ChordQuality.Tritone]: '♭⁵',
  [ChordQuality.Dom7]: '⁷', [ChordQuality.Maj7]: '△⁷', [ChordQuality.Min7]: 'm⁷',
  [ChordQuality.MinMaj7]: 'mM⁷', [ChordQuality.Dim7]: '°⁷', [ChordQuality.HalfDim7]: 'ø⁷',
  [ChordQuality.Sus2]: 'sus2', [ChordQuality.Sus4]: 'sus4',
  [ChordQuality.Dom7Sus2]: '⁷sus2', [ChordQuality.Dom7Sus4]: '⁷sus4', [ChordQuality.Maj7Sus4]: '△⁷sus4',
  [ChordQuality.Maj7Sus2]: '△⁷sus2',
  [ChordQuality.AugDom7]: 'aug⁷', [ChordQuality.AugMaj7]: 'aug△⁷', [ChordQuality.DimMaj7]: '°△⁷',
}

const TRIAD_QUALITIES: { quality: ChordQuality; label: string }[] = [
  { quality: ChordQuality.Major, label: 'maj' },
  { quality: ChordQuality.Minor, label: 'min' },
  { quality: ChordQuality.Diminished, label: 'dim' },
  { quality: ChordQuality.Sus2, label: 'sus2' },
  { quality: ChordQuality.Sus4, label: 'sus4' },
]

const SEVENTH_QUALITIES: { quality: ChordQuality; label: string }[] = [
  { quality: ChordQuality.Dom7,    label: '7' },
  { quality: ChordQuality.Maj7,    label: '△7' },
  { quality: ChordQuality.Min7,    label: 'm7' },
  { quality: ChordQuality.MinMaj7, label: 'mM7' },
  { quality: ChordQuality.Dim7,    label: 'dim7' },
  { quality: ChordQuality.HalfDim7,label: 'ø7' },
]

const SEVENTH_SET = new Set<ChordQuality>([
  ChordQuality.Dom7, ChordQuality.Maj7, ChordQuality.Min7,
  ChordQuality.MinMaj7, ChordQuality.Dim7, ChordQuality.HalfDim7,
  ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4, ChordQuality.Maj7Sus4,
  ChordQuality.Maj7Sus2, ChordQuality.AugDom7, ChordQuality.AugMaj7, ChordQuality.DimMaj7,
])

const INVERSION_LABEL = ['root pos', '1st inv', '2nd inv', '3rd inv']

const BB7_FAMILY = new Set([ChordQuality.Diminished, ChordQuality.Dim7])
const CHORD_TONE_ROW: IntervalName[] = ['sus2', 'b3', '3', 'sus4', 'b5', '5', '#5', 'bb7', 'b7', '7']
const ENHARMONIC_PAIRS: Partial<Record<IntervalName, IntervalName>> = { '#5': 'b6', 'b6': '#5', 'b7': '7', '7': 'b7' }

const INTERVAL_CONFLICTS: Partial<Record<IntervalName, readonly IntervalName[]>> = {
  sus2: ['sus4', 'b3', '3'],
  sus4: ['sus2', 'b3', '3'],
  b3:   ['sus2', 'sus4', '3'],
  '3':  ['sus2', 'sus4', 'b3'],
  b5:   ['5', '#5'],
  '5':  ['b5', '#5'],
  '#5': ['b5', '5'],
  bb7:  ['b7', '7'],
  b7:   ['bb7'],
  '7':  ['bb7'],
}


const DOM_QUALITIES = new Set([ChordQuality.Dom7, ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4, ChordQuality.AugDom7])
const DIM_QUALITIES = new Set([ChordQuality.Diminished, ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.DimMaj7])

/** For a secondary dominant or diminished, returns nextChordRoot as tonic; otherwise returns result's own tonic. */
function secondaryTonic(r: { quality: ChordQuality; tonic: NoteName; root: string }, nextChordRoot: NoteName | undefined): NoteName {
  if (!nextChordRoot) return r.tonic
  const rc = Note.chroma(toAscii(r.root))
  const nc = Note.chroma(toAscii(nextChordRoot))
  if (rc == null || nc == null) return r.tonic
  if (DOM_QUALITIES.has(r.quality) && (rc - nc + 12) % 12 === 7) return nextChordRoot
  if (DIM_QUALITIES.has(r.quality) && (nc - rc + 12) % 12 === 1) return nextChordRoot
  return r.tonic
}

/** Recompute roman numeral from the secondary tonic when applicable. */
function applySecondaryRoman(r: SearchResult, nextChordRoot: NoteName | undefined, barTonic: NoteName): SearchResult {
  const sTonic = secondaryTonic(r, nextChordRoot)
  if (sTonic === r.tonic) return r
  const rc = Note.chroma(toAscii(r.root))
  const sc = Note.chroma(toAscii(sTonic))
  const bc = Note.chroma(toAscii(barTonic))
  if (rc == null || sc == null || bc == null) return r
  const interval = (rc - sc + 12) % 12
  let roman = intervalToRoman(interval, r.quality, null)
  if (sTonic !== barTonic) {
    const si = (sc - bc + 12) % 12
    roman += '/' + NUMERAL_MAP[si][0]
  }
  return { ...r, roman }
}

const AVAILABLE_TENSIONS: Partial<Record<ChordQuality, IntervalName[]>> = {
  // Power / interval (b3 = #9 in display)
  [ChordQuality.Power]:    ['b9', '9', 'b3', '#11', 'b13', '6'],
  [ChordQuality.Tritone]:  ['9', '11', 'b13'],
  // Triads
  [ChordQuality.Major]:     ['b9', '9', 'b3', '#11', 'b13', '6'],
  [ChordQuality.Minor]:     ['9', '11', '6'],
  [ChordQuality.Augmented]: ['b9', '9', 'b3', '#11', '6'],
  [ChordQuality.Diminished]:['9', '11', 'b13'],
  [ChordQuality.Sus2]:      ['11', '#11', '6'],
  [ChordQuality.Sus4]:      ['b9', '9', 'b3', '3', '#11', 'b13', '6'],
  // Non-dominant 7ths
  [ChordQuality.Maj7]:     ['9', '#11', '6'],
  [ChordQuality.AugMaj7]:  ['9', '#11', '6'],
  [ChordQuality.Maj7Sus2]: ['#11', '6'],
  [ChordQuality.Dom7Sus2]: ['11', '6'],
  [ChordQuality.Min7]:     ['9', '11', '6'],
  [ChordQuality.MinMaj7]:  ['9', '11', '6'],
  [ChordQuality.HalfDim7]: ['9', '11', 'b13'],
  [ChordQuality.Dim7]:     ['9', '11', 'b13', '7'],
  [ChordQuality.DimMaj7]:  ['9', '11', 'b13'],
  // Dominant 7ths
  [ChordQuality.Dom7]:     ['b9', '9', 'b3', '#11', 'b13', '6'],
  [ChordQuality.AugDom7]:  ['b9', '9', 'b3', '#11', '6'],
  [ChordQuality.Maj7Sus4]: ['b9', '9', 'b3', '3', '#11', 'b13', '6'],
  [ChordQuality.Dom7Sus4]: ['b9', '9', 'b3', '3', 'b13', '6'],
}

function toggleInterval(iv: IntervalName, current: IntervalName[]): IntervalName[] {
  if (current.includes(iv)) return current.filter(x => x !== iv)
  const pair = ENHARMONIC_PAIRS[iv]
  const conflicts = INTERVAL_CONFLICTS[iv]
  let filtered = current.filter(x => x !== pair)
  if (conflicts) filtered = filtered.filter(x => !conflicts.includes(x))
  return [...filtered, iv]
}

const STRUCTURAL_IV_SET = new Set<IntervalName>([
  'root', 'b3', '3', 'b5', '5', '#5', 'bb7', 'b7', '7', 'sus2', 'sus4',
])

const DIM_FAMILY_QUALITIES = new Set([
  ChordQuality.Diminished, ChordQuality.HalfDim7, ChordQuality.DimMaj7, ChordQuality.Dim7,
])

/** Detect which ChordQuality a set of intervals represents by matching structural intervals only. */
function detectQuality(ivs: IntervalName[]): ChordQuality | null {
  const structural = ivs.filter(iv => STRUCTURAL_IV_SET.has(iv))
  const sSet = new Set(structural)
  for (const [q, qivs] of Object.entries(QUALITY_INTERVALS) as [ChordQuality, IntervalName[]][]) {
    if (qivs.length === structural.length && qivs.every(iv => sSet.has(iv))) return q
  }
  return null
}

function IntervalRow({ intervals, quality, onChange, hidden }: {
  intervals: IntervalName[]
  quality: ChordQuality
  onChange: (ivs: IntervalName[]) => void
  hidden?: Set<IntervalName>
}) {
  const [tab, setTab] = useState<'chord tones' | 'avail' | 'all'>('chord tones')

  const tabBtn = (t: typeof tab) => `px-3 py-1 text-[14px] font-medium rounded transition-colors ${
    tab === t
      ? 'bg-neutral-800 dark:bg-neutral-100 text-white dark:text-neutral-900'
      : 'text-neutral-500 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-400'
  }`
  const ivBtn = (isActive: boolean, isDisabled?: boolean) => `px-2.5 py-1.5 text-[15px] font-semibold rounded transition-colors ${
    isDisabled
      ? 'text-neutral-300 dark:text-neutral-600 border border-neutral-200 dark:border-neutral-700 cursor-not-allowed'
      : isActive
      ? 'bg-neutral-800 dark:bg-neutral-100 text-white dark:text-neutral-900'
      : 'text-neutral-500 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-400'
  }`

  const has7th = intervals.some(iv => iv === 'b7' || iv === '7' || iv === 'bb7')
  const extensionRow: IntervalName[] = has7th
    ? ['b9', '9', '11', '#11', 'b13', '6']   // b9 9 11 #11 b13 13
    : ['b13', '6', 'b9', '9', '11', '#11']    // b6 6 b9 9 11 #11
  const extLabel = (iv: IntervalName) =>
    iv === '6'   ? (has7th ? '13'  : '6') :
    iv === 'b13' ? (has7th ? 'b13' : 'b6') :
    (iv === 'b3' && tab === 'avail') ? '#9' : iv

  const availRow = AVAILABLE_TENSIONS[quality] ?? []
  const row = tab === 'chord tones' ? CHORD_TONE_ROW : tab === 'avail' ? availRow : extensionRow

  // In chord tones tab: b3 and #5 are mutually exclusive (no aug-minor chords)
  const disabledIntervals = new Set<IntervalName>()
  if (tab === 'chord tones') {
    if (intervals.includes('b3') && !intervals.includes('#5')) disabledIntervals.add('#5')
    if (intervals.includes('#5') && !intervals.includes('b3')) disabledIntervals.add('b3')
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1">
        {(['chord tones', 'avail', 'all'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={tabBtn(t)}>{t}</button>
        ))}
      </div>
      {row && (
        <div className="flex flex-wrap gap-1" data-interval-row>
          <button disabled className={ivBtn(true)}>root</button>
          {row.filter(iv => !hidden?.has(iv) || intervals.includes(iv)).map(iv => {
            const isActive = intervals.includes(iv)
            const isDisabled = disabledIntervals.has(iv)
            return (
              <button
                key={iv}
                disabled={isDisabled}
                onClick={() => onChange(toggleInterval(iv, intervals))}
                className={ivBtn(isActive, isDisabled)}
              >
                {extLabel(iv)}
              </button>
            )
          })}
        </div>
      )}

    </div>
  )
}

// Brightness score: higher = brighter. harmonic minor treated same as aeolian.
const MODE_BRIGHTNESS: Record<string, number> = {
  'lydian': 1, 'ionian': 0, 'mixolydian': -1, 'melodic minor': -1,
  'dorian': -2, 'harmonic minor': -3, 'aeolian': -3,
  'phrygian dominant': -3, 'phrygian': -4, 'locrian': -5,
}

function brightnessDelta(prevMode: string | null, nextMode: string | null): number | null {
  if (!prevMode || !nextMode) return null
  const prev = MODE_BRIGHTNESS[prevMode]
  const next = MODE_BRIGHTNESS[nextMode]
  if (prev == null || next == null) return null
  const d = next - prev
  return d === 0 ? null : d
}

const SEMITONE_INTERVAL: Record<number, string> = {
  0: 'P1', 1: 'm2', 2: 'M2', 3: 'm3', 4: 'M3', 5: 'P4',
  6: 'TT', 7: 'P5', 8: 'm6', 9: 'M6', 10: 'm7', 11: 'M7',
}

const FN_COLOR: Record<HarmonicFunction, string> = {
  tonic: 'text-emerald-600 dark:text-emerald-400',
  subdominant: 'text-blue-500 dark:text-blue-400',
  dominant: 'text-red-500 dark:text-red-400',
}

// ── Circle of Fifths ──────────────────────────────────────────────────────

function CircleOfFifths({ selected, highlightedChromas, markedChromas, onNoteSelect, tonic }: {
  selected: string | null
  highlightedChromas?: Set<number>
  markedChromas?: Set<number>
  onNoteSelect: (note: string) => void
  tonic?: string
}) {
  const cx = 155, cy = 155, r = 122, noteR = 18
  const hasDim = highlightedChromas != null
  const fifthsOrder = tonic
    ? tonic.includes('♭') ? FIFTHS_DEEP_FLAT_NAMES
    : isFlatTonic(tonic) ? FIFTHS_FLAT_NAMES
    : FIFTHS_SHARP_NAMES
    : FIFTHS_SHARP_NAMES
  const selectedChroma = selected ? (Note.chroma(toAscii(selected)) ?? null) : null
  const tonicChr = tonic ? (Note.chroma(toAscii(tonic)) ?? null) : null
  const tritoneChroma = tonicChr != null ? (tonicChr + 6) % 12 : null

  return (
    <svg width={310} height={310} className="shrink-0">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" className="text-neutral-200 dark:text-neutral-700" strokeWidth={1} />
      {fifthsOrder.map((note, i) => {
        const angle = (i * 30 - 90) * (Math.PI / 180)
        const x = cx + r * Math.cos(angle)
        const y = cy + r * Math.sin(angle)
        const noteChroma = FIFTHS_CHROMAS[i]
        const isSelected = selectedChroma != null && selectedChroma === noteChroma
        const isHighlighted = highlightedChromas?.has(noteChroma) ?? false
        const isMarked = markedChromas?.has(noteChroma) ?? false
        const isDimmed = hasDim && !isSelected && !isHighlighted

        // Special case: tritone position — diagonal split (perpendicular to radius)
        if (tritoneChroma != null && noteChroma === tritoneChroma) {
          const sharpName = CHROMA_SHARP_NAMES[tritoneChroma]
          const flatName  = CHROMA_FLAT_NAMES[tritoneChroma]
          if (sharpName !== flatName) {
            // Endpoints perpendicular to radius: CW arc = inner half (toward CoF centre) = sharp
            const ax = x - noteR * Math.sin(angle), ay = y + noteR * Math.cos(angle)
            const bx = x + noteR * Math.sin(angle), by = y - noteR * Math.cos(angle)
            const innerPath = `M ${ax} ${ay} A ${noteR} ${noteR} 0 0 1 ${bx} ${by} Z`
            const outerPath = `M ${ax} ${ay} A ${noteR} ${noteR} 0 0 0 ${bx} ${by} Z`
            const sharpSel = selectedChroma === tritoneChroma && selected != null && !selected.includes('♭')
            const flatSel  = selectedChroma === tritoneChroma && selected != null &&  selected.includes('♭')
            const tritDimmed = hasDim && !sharpSel && !flatSel && !isHighlighted
            const innerFill = sharpSel
              ? 'fill-neutral-800 dark:fill-neutral-100'
              : 'fill-neutral-100 dark:fill-neutral-700 hover:fill-neutral-200 dark:hover:fill-neutral-700'
            const outerFill = flatSel
              ? 'fill-neutral-800 dark:fill-neutral-100'
              : 'fill-neutral-100 dark:fill-neutral-700 hover:fill-neutral-200 dark:hover:fill-neutral-700'
            const td = noteR * 0.4
            const sharpTx = x - td * Math.cos(angle), sharpTy = y - td * Math.sin(angle)
            const flatTx  = x + td * Math.cos(angle), flatTy  = y + td * Math.sin(angle)
            return (
              <g key="tritone" style={{ opacity: tritDimmed ? 0.35 : 1, transition: 'opacity 0.15s' }}>
                <circle cx={x} cy={y} r={noteR} fill="none"
                  className="stroke-neutral-300 dark:stroke-neutral-500" strokeWidth={1} />
                <path d={innerPath} className={innerFill}
                  style={{ cursor: 'pointer', transition: 'fill 0.15s' }}
                  onClick={() => onNoteSelect(sharpName)} />
                <path d={outerPath} className={outerFill}
                  style={{ cursor: 'pointer', transition: 'fill 0.15s' }}
                  onClick={() => onNoteSelect(flatName)} />
                <line x1={ax} y1={ay} x2={bx} y2={by}
                  className="stroke-neutral-300 dark:stroke-neutral-500" strokeWidth={0.75} />
                <text x={sharpTx} y={sharpTy} textAnchor="middle" dominantBaseline="central"
                  style={{ transition: 'fill 0.15s' }}
                  className={`text-[11px] font-semibold select-none pointer-events-none ${sharpSel ? 'fill-white dark:fill-neutral-800' : 'fill-neutral-800 dark:fill-neutral-200'}`}>
                  {sharpName}
                </text>
                <text x={flatTx} y={flatTy} textAnchor="middle" dominantBaseline="central"
                  style={{ transition: 'fill 0.15s' }}
                  className={`text-[11px] font-semibold select-none pointer-events-none ${flatSel ? 'fill-white dark:fill-neutral-800' : 'fill-neutral-800 dark:fill-neutral-200'}`}>
                  {flatName}
                </text>
                {isMarked && !sharpSel && !flatSel && (
                  <circle cx={x} cy={y + noteR - 3} r={2} className="fill-neutral-500 dark:fill-neutral-400" />
                )}
              </g>
            )
          }
        }

      return (
          <g key={note} className="cursor-pointer" onClick={() => onNoteSelect(note)} style={{ opacity: isDimmed ? 0.35 : 1, transition: 'opacity 0.15s' }}>
            <circle
              cx={x} cy={y} r={noteR}
              className={isSelected
                ? 'fill-neutral-800 dark:fill-neutral-100 stroke-neutral-900 dark:stroke-neutral-50'
                : 'fill-neutral-100 dark:fill-neutral-700 stroke-neutral-300 dark:stroke-neutral-500 hover:fill-neutral-200 dark:hover:fill-neutral-700'
              }
              style={{ transition: 'fill 0.15s, stroke 0.15s' }}
              strokeWidth={1}
            />
            <text
              x={x} y={y}
              textAnchor="middle"
              dominantBaseline="central"
              style={{ transition: 'fill 0.15s' }}
              className={`text-[13px] font-semibold select-none pointer-events-none ${
                isSelected ? 'fill-white dark:fill-neutral-800' : 'fill-neutral-800 dark:fill-neutral-200'
              }`}
            >
              {note}
            </text>
            {isMarked && !isSelected && (
              <circle cx={x} cy={y + noteR - 3} r={2} className="fill-neutral-500 dark:fill-neutral-400" />
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ── Quality selector ──────────────────────────────────────────────────────

function mapToTriad(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Power: case ChordQuality.Tritone: return ChordQuality.Major
    case ChordQuality.Minor: case ChordQuality.Min7: case ChordQuality.MinMaj7: return ChordQuality.Minor
    case ChordQuality.Dom7Sus2: return ChordQuality.Sus2
    case ChordQuality.Maj7Sus2: return ChordQuality.Sus2
    case ChordQuality.Dom7Sus4: case ChordQuality.Maj7Sus4: return ChordQuality.Sus4
    case ChordQuality.Dim7: case ChordQuality.HalfDim7: case ChordQuality.DimMaj7: return ChordQuality.Diminished
    case ChordQuality.Dom7: case ChordQuality.Maj7: return ChordQuality.Major
    case ChordQuality.AugDom7: case ChordQuality.AugMaj7: return ChordQuality.Augmented
    default: return q
  }
}

function mapToSeventh(q: ChordQuality, isV: boolean): ChordQuality {
  switch (q) {
    case ChordQuality.Power: case ChordQuality.Tritone: case ChordQuality.Major: return isV ? ChordQuality.Dom7 : ChordQuality.Maj7
    case ChordQuality.Minor: return ChordQuality.Min7
    case ChordQuality.Augmented: return ChordQuality.AugDom7
    case ChordQuality.Diminished: return ChordQuality.HalfDim7
    case ChordQuality.Sus2: return isV ? ChordQuality.Dom7Sus2 : ChordQuality.Maj7Sus2
    case ChordQuality.Sus4: return ChordQuality.Dom7Sus4
    default: return q
  }
}

function QualitySelector({ quality, onSelect, initialNote, barTonic }: {
  quality: ChordQuality
  onSelect: (q: ChordQuality) => void
  initialNote?: string | null
  barTonic?: string
}) {
  const isPower = quality === ChordQuality.Power || quality === ChordQuality.Tritone
  const isSeventh = SEVENTH_SET.has(quality)
  const isPlaceholder = quality === ChordQuality.Placeholder
  const [tab, setTab] = useState<'power' | 'triad' | '7th' | 'placeholder'>(
    isPlaceholder ? 'placeholder' : isPower ? 'power' : isSeventh ? '7th' : 'triad'
  )

  useEffect(() => {
    const isP = quality === ChordQuality.Power || quality === ChordQuality.Tritone
    setTab(quality === ChordQuality.Placeholder ? 'placeholder' : isP ? 'power' : SEVENTH_SET.has(quality) ? '7th' : 'triad')
  }, [quality])

  const isV = (() => {
    if (!initialNote || !barTonic) return false
    const rootChr = Note.chroma(toAscii(initialNote))
    const tonicChr = Note.chroma(toAscii(barTonic))
    return rootChr != null && tonicChr != null && ((rootChr - tonicChr + 12) % 12) === 7
  })()

  function handleTabChange(newTab: 'power' | 'triad' | '7th' | 'placeholder') {
    if (newTab === tab) return
    setTab(newTab)
    if (newTab === 'power') {
      onSelect(ChordQuality.Power)
    } else if (newTab === 'triad') {
      onSelect(mapToTriad(quality))
    } else if (newTab === '7th') {
      onSelect(mapToSeventh(quality, isV))
    } else {
      onSelect(ChordQuality.Placeholder)
    }
  }

  const options = tab === 'power' ? [{ quality: ChordQuality.Power, label: '5' }, { quality: ChordQuality.Tritone, label: 'b5' }]
    : tab === '7th' ? SEVENTH_QUALITIES
    : tab === 'placeholder' ? []
    : TRIAD_QUALITIES

  const currentInOptions = tab !== 'placeholder' && options.some(({ quality: q }) => q === quality)

  const activeBtn = 'bg-neutral-800 dark:bg-neutral-100 text-white dark:text-neutral-900'
  const inactiveBtn = 'text-neutral-500 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-400'

  return (
    <div className="flex flex-col gap-1.5 w-[500px] shrink-0">
      <div className="flex gap-1">
        {(['power', 'triad', '7th', 'placeholder'] as const).map(t => (
          <button
            key={t}
            onClick={() => handleTabChange(t)}
            className={`px-3 py-1 text-[14px] font-medium rounded transition-colors ${tab === t ? activeBtn : inactiveBtn}`}
          >
            {t === 'placeholder' ? '?' : t}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {options.map(({ quality: q, label }) => (
          <button
            key={q}
            onClick={() => onSelect(q)}
            className={`px-2.5 py-1.5 text-[15px] font-semibold rounded transition-colors ${quality === q ? activeBtn : inactiveBtn}`}
          >
            {label}
          </button>
        ))}
        {!currentInOptions && tab !== 'placeholder' && (
          <button
            onClick={() => onSelect(quality)}
            className={`px-2.5 py-1.5 text-[15px] font-semibold rounded transition-colors ${activeBtn} opacity-80`}
            title="Current chord type (not in standard list)"
          >
            {QUALITY_DISPLAY[quality] || quality}
          </button>
        )}
      </div>
    </div>
  )
}

// ── Search results ────────────────────────────────────────────────────────

function SearchResults({ results, onSelect, onHover, barModeName, selectedRoot, selectedQuality }: {
  results: SearchResult[]
  onSelect: (r: SearchResult) => void
  onHover: (r: SearchResult | null) => void
  barModeName: string | null
  selectedRoot?: string | null
  selectedQuality?: ChordQuality | null
}) {
  if (results.length === 0) {
    return <div className="text-[13px] text-neutral-500 dark:text-neutral-400 py-2 text-center">no results</div>
  }

  return (
    <div className="flex flex-col gap-1" onMouseLeave={() => onHover(null)}>
      {results.map((r) => {
        const isSelected = r.root === selectedRoot && r.quality === selectedQuality
        return (
        <button
          key={`${r.root}${r.quality}|${r.bassNote ?? ''}`}
          onClick={() => onSelect(r)}
          onMouseEnter={() => onHover(r)}
          className={`flex items-center gap-3 px-2 py-1.5 rounded text-left transition-colors w-full ${
            isSelected
              ? 'bg-neutral-100 dark:bg-neutral-700 ring-1 ring-neutral-300 dark:ring-neutral-500'
              : 'hover:bg-neutral-100 dark:hover:bg-neutral-700'
          }`}
        >
          <span className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100 w-15 shrink-0">{r.root}{r.quality}{r.bassNote ? `/${r.bassNote}` : ''}</span>
          <span className="text-[15px] text-neutral-600 dark:text-neutral-400 w-24 shrink-0">{r.roman}</span>
          <span className={`text-[13px] font-bold w-5 shrink-0 ${FN_COLOR[r.harmonicFunction]}`}>{r.harmonicFunction[0].toUpperCase()}</span>
          <span className="flex items-baseline gap-1 flex-1 min-w-0">
            <span className="text-[13px] text-neutral-500 dark:text-neutral-400">{r.modeName}</span>
            {(() => { const d = brightnessDelta(barModeName, r.modeName); return d != null ? <span className={`text-[11px] font-semibold shrink-0 ${d > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>{d > 0 ? `+${d}` : d}</span> : null })()}
          </span>
          {r.score > 0 && (
            <span className="text-[13px] font-semibold text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
              {r.score % 1 === 0 ? r.score : r.score.toFixed(2)}
            </span>
          )}
        </button>
        )
      })}
    </div>
  )
}

// ── Bass right pane ───────────────────────────────────────────────────────

function BassPane({ initialNote, initialQuality, intervals, currentBass, currentTonic, prevChord, nextChordBass, onBassSelect }: {
  initialNote: string | null
  initialQuality: ChordQuality
  intervals?: readonly IntervalName[]
  currentBass: NoteName | undefined
  currentTonic: NoteName
  prevChord?: ChordName
  nextChordBass?: NoteName
  onBassSelect: (note: NoteName | undefined) => void
}) {
  const selectedBass = currentBass ?? initialNote as NoteName | null

  const chordTones = initialNote
    ? getChordTonesOrdered(initialNote as NoteName, initialQuality, intervals)
    : []

  const chordToneSet = initialNote
    ? getChordToneChromas(initialNote as NoteName, initialQuality, intervals)
    : new Set<number>()

  const selectedBassChr = selectedBass ? Note.chroma(toAscii(selectedBass)) ?? null : null
  const isInversion = selectedBassChr != null && chordToneSet.has(selectedBassChr)

  // Voice leading intervals
  const prevBass = prevChord?.bassNote ?? prevChord?.root
  const prevBassChr = prevBass ? Note.chroma(toAscii(prevBass)) ?? null : null
  const nextBassChr = nextChordBass ? Note.chroma(toAscii(nextChordBass)) ?? null : null

  function bassIntervalLabel(fromChr: number | null, toChr: number | null): string | null {
    if (fromChr == null || toChr == null) return null
    const asc = ((toChr - fromChr + 12) % 12)
    const signed = asc > 6 ? asc - 12 : asc
    const abs = Math.abs(signed)
    const name = SEMITONE_INTERVAL[abs] ?? `${abs}st`
    if (signed === 0) return name
    return signed > 0 ? `${name} ↑` : `${name} ↓`
  }

  return (
    <div className="flex flex-col gap-3 flex-1 min-w-0">
      {chordTones.length > 0 && (
        <table className="text-[13px] border-collapse">
          <thead>
            <tr className="text-left text-neutral-500 dark:text-neutral-400">
              <th className="font-medium pb-1.5 pr-4">inv</th>
              <th className="font-medium pb-1.5 pr-4">bass</th>
              <th className="font-medium pb-1.5 pr-4">← prev</th>
              <th className="font-medium pb-1.5">→ next</th>
            </tr>
          </thead>
          <tbody>
            {chordTones.map(({ chroma: toneChr, invIndex }) => {
              const noteName = chromatoNoteName(toneChr, currentTonic)
              const isActive = selectedBassChr === toneChr
              return (
                <tr
                  key={invIndex}
                  onClick={() => onBassSelect(invIndex === 0 ? undefined : noteName)}
                  className={`cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-neutral-800 dark:bg-neutral-100 text-white dark:text-neutral-900'
                      : 'hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-900 dark:text-neutral-100'
                  }`}
                >
                  <td className="py-1 pr-4 pl-1">{INVERSION_LABEL[invIndex]}</td>
                  <td className="py-1 pr-4 font-semibold">{noteName}</td>
                  <td className="py-1 pr-4">{bassIntervalLabel(prevBassChr, toneChr) ?? '—'}</td>
                  <td className="py-1">{bassIntervalLabel(toneChr, nextBassChr) ?? '—'}</td>
                </tr>
              )
            })}
            {selectedBass && !isInversion && (
              <tr className="bg-neutral-800 dark:bg-neutral-100 text-white dark:text-neutral-900">
                <td className="py-1 pr-4 pl-1">custom</td>
                <td className="py-1 pr-4 font-semibold">{selectedBass}</td>
                <td className="py-1 pr-4">{bassIntervalLabel(prevBassChr, selectedBassChr) ?? '—'}</td>
                <td className="py-1">
                  <span className="flex items-center gap-2">
                    {bassIntervalLabel(selectedBassChr, nextBassChr) ?? '—'}
                    <button
                      onClick={e => { e.stopPropagation(); onBassSelect(undefined) }}
                      className="opacity-60 hover:opacity-100 transition-opacity"
                    >✕</button>
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  )
}

// ── Result info pane ─────────────────────────────────────────────────────

function ResultInfoPane({ result, isHovering, fallbackNote, fallbackQuality, fallbackSuffix, fallbackRoman, barModeName }: {
  result: SearchResult | null
  isHovering: boolean
  fallbackNote: string | null
  fallbackQuality: ChordQuality
  fallbackSuffix?: string
  fallbackRoman: string | null
  barModeName: string | null
}) {
  const displayNote = result ? result.root : fallbackNote
  const displaySuffix = (result && isHovering)
    ? QUALITY_DISPLAY[result.quality]
    : (fallbackSuffix ?? QUALITY_DISPLAY[fallbackQuality])
  const displayRoman = (result && isHovering) ? result.roman : fallbackRoman
  const displayMode = result ? result.modeName : barModeName
  const delta = brightnessDelta(barModeName, result?.modeName ?? null)

  if (!displayNote) return <div className="flex-1" />

  const sortedBreakdown = result
    ? [...result.scoreBreakdown].sort((a, b) => {
        const va = parseFloat(a.match(/^[+-]?\d*\.?\d+/)?.[0] ?? '0')
        const vb = parseFloat(b.match(/^[+-]?\d*\.?\d+/)?.[0] ?? '0')
        return vb - va
      })
    : []

  return (
    <div className="flex-1 flex flex-col gap-1.5 overflow-y-auto py-0.5 pl-2">
      {/* Row 1: Chord name */}
      <span className="text-[26px] font-bold text-neutral-900 dark:text-neutral-100 leading-none">
        {displayNote}{displaySuffix}
      </span>

      {/* Row 2: Roman numeral */}
      {displayRoman && (
        <span className="text-[20px] font-semibold text-neutral-700 dark:text-neutral-200">
          {displayRoman}
        </span>
      )}

      {/* Row 3: Mode + brightness delta */}
      {displayMode && (
        <div className="flex items-baseline gap-1.5">
          <span className="text-[15px] text-neutral-800 dark:text-neutral-200 font-medium">{displayMode}</span>
          {delta != null && (
            <span className={`text-[13px] font-semibold ${delta > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
              {delta > 0 ? `+${delta}` : delta}
            </span>
          )}
        </div>
      )}

      {/* Row 4: Harmonic function */}
      {result && (
        <span className={`text-[14px] font-semibold ${FN_COLOR[result.harmonicFunction]}`}>
          {result.harmonicFunction}
        </span>
      )}

      {/* Row 5: Score + breakdown */}
      {result && result.score > 0 && (
        <div className="flex flex-col gap-0">
          <span className="text-[13px] text-neutral-700 dark:text-neutral-200 font-semibold">
            score {result.score % 1 === 0 ? result.score : result.score.toFixed(2)}
          </span>
          {sortedBreakdown.map((b, i) => (
            <span key={i} className="text-[13px] text-neutral-600 dark:text-neutral-300 leading-snug">{b}</span>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────

export type PickerTab = 'type' | 'bass' | 'tonic'

export default function ChordPicker({
  onClose, onNoteSelect, onQualitySelect, onBassSelect, onTonicSelect,
  onDeleteChord, onChordSelect, onPlayPreview, onIntervalsChange,
  initialNote, initialQuality, initialIntervals, currentBass, currentTonic, barTonic, barModeName,
  prevChordTones, nextChordRoot, nextChordQuality, prevChord, nextChordBass, nextChordTonic,
  activeTab, onTabChange,
}: {
  onClose: () => void
  onNoteSelect: (note: string) => void
  onQualitySelect: (quality: ChordQuality) => void
  onBassSelect: (note: NoteName | undefined) => void
  onTonicSelect: (note: NoteName) => void
  onDeleteChord: () => void
  onChordSelect: (root: NoteName, quality: ChordQuality, tonic: NoteName, bassNote?: NoteName) => void
  onPlayPreview?: (root: NoteName, quality: ChordQuality, tonic: NoteName, bassNote?: NoteName) => void
  onIntervalsChange: (ivs: IntervalName[]) => void
  initialNote: string | null
  initialQuality: ChordQuality
  initialIntervals?: IntervalName[]
  currentBass: NoteName | undefined
  currentTonic: NoteName
  barTonic: NoteName
  barModeName: string | null
  prevChordTones?: Set<number>
  nextChordRoot?: NoteName
  nextChordQuality?: ChordQuality
  prevChord?: ChordName
  nextChordBass?: NoteName
  nextChordTonic?: NoteName
  activeTab: PickerTab
  onTabChange: (tab: PickerTab) => void
}) {
  const pickerRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [query, setQuery] = useState('')
  const [hoveredResult, setHoveredResult] = useState<SearchResult | null>(null)

  function handleHoverResult(r: SearchResult | null) {
    setHoveredResult(r)
    if (r) onPlayPreview?.(r.root, r.quality, r.tonic, r.bassNote)
  }

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Element
      // Don't close if clicking a chord cell — it will open a new picker itself
      if (target.closest('[data-chord-trigger]')) return
      if (pickerRef.current && !pickerRef.current.contains(target)) {
        onCloseRef.current()
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Tonic tab: highlight next chord root + tonicization tonic
  const tonicHighlighted = useMemo(() => {
    const s = new Set<number>()
    if (nextChordRoot) { const c = Note.chroma(toAscii(nextChordRoot)); if (c != null) s.add(c) }
    if (nextChordTonic && nextChordTonic !== barTonic) { const c = Note.chroma(toAscii(nextChordTonic)); if (c != null) s.add(c) }
    return s.size > 0 ? s : undefined
  }, [nextChordRoot, nextChordTonic, barTonic])

  // Chord display (current chord roman + name)
  const chordRoman = useMemo(() => {
    if (!initialNote) return null
    const rootChr = Note.chroma(toAscii(initialNote)) ?? null
    const effectiveTonicChr = Note.chroma(toAscii(currentTonic)) ?? null
    const barChr = Note.chroma(toAscii(barTonic)) ?? null
    if (rootChr == null || effectiveTonicChr == null || barChr == null) return null
    // Roman relative to the chord's own tonic (currentTonic), not barTonic
    const interval = ((rootChr - effectiveTonicChr) % 12 + 12) % 12
    let result = intervalToRoman(interval, initialQuality, currentTonic === barTonic ? barModeName : null)
    if (currentTonic !== barTonic) {
      const si = ((effectiveTonicChr - barChr) % 12 + 12) % 12
      result += '/' + NUMERAL_MAP[si][0]
    }
    return result
  }, [initialNote, initialQuality, barTonic, currentTonic, barModeName])

  const effectiveIntervals = initialIntervals ?? QUALITY_INTERVALS[initialQuality]

  function handleIntervalToggle(incoming: IntervalName[]) {
    // b7 takes priority if both sevenths somehow coexist
    const ivs = (incoming.includes('b7') && incoming.includes('7'))
      ? incoming.filter(iv => iv !== '7')
      : incoming
    const prev = effectiveIntervals
    const added   = ivs.find(iv => !prev.includes(iv))
    const removed = prev.find(iv => !ivs.includes(iv))

    // bb7 is only meaningful on dim-family chords (enharmonic to maj6 elsewhere)
    if (added === 'bb7' && !DIM_FAMILY_QUALITIES.has(initialQuality)) return

    // When removing aug/sus, add back the natural replacement for quality detection
    let ivsForDetect = ivs
    if (removed === '#5' && !ivs.includes('5'))
      ivsForDetect = [...ivs, '5']
    if ((removed === 'sus2' || removed === 'sus4') && !ivs.includes('3') && !ivs.includes('b3'))
      ivsForDetect = [...ivs, '3']

    const newQuality = detectQuality(ivsForDetect)
    if (newQuality !== null && newQuality !== initialQuality) {
      onQualitySelect(newQuality)
      return
    }
    onIntervalsChange(ivs)
  }

  // Bass tab: highlight chord tones, mark next chord root
  const chordToneChromas = initialNote ? getChordToneChromas(initialNote as NoteName, initialQuality, effectiveIntervals) : new Set<number>()
  const bassSelected = currentBass ?? initialNote ?? null
  const nextRootChroma = nextChordRoot ? (Note.chroma(toAscii(nextChordRoot)) ?? null) : null
  const nextRootMarked = nextRootChroma != null ? new Set([nextRootChroma]) : undefined

  function handleBassNote(note: string) {
    onBassSelect(initialNote && note === initialNote ? undefined : note as NoteName)
  }

  const searchParams = { chordTonic: currentTonic, barTonic, barModeName, prevChordTones, prevChord, nextChordRoot, nextChordQuality, nextChordBass } as const
  const paramDeps = [currentTonic, barTonic, barModeName, prevChordTones, prevChord, nextChordRoot, nextChordQuality, nextChordBass] as const

  // Unfiltered results — always present, used to locate currentResult
  const unfilteredResults = useMemo(() =>
    searchChords({ query: '', ...searchParams }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    paramDeps)

  // Filtered results — re-runs full search only when query is non-empty
  const allResults = useMemo(() =>
    query ? searchChords({ query, ...searchParams }) : unfilteredResults,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, unfilteredResults, ...paramDeps])

  // Apply secondary-roman override to all list items so the list matches the right panel
  const displaySearchResults = useMemo(() =>
    allResults.map(r => applySecondaryRoman(r, nextChordRoot, barTonic)),
    [allResults, nextChordRoot, barTonic])

  // Find current chord in unfiltered set — never filtered out by the typed query
  const currentResult = useMemo(() => {
    if (!initialNote) return null
    const initChroma = Note.chroma(toAscii(initialNote))
    return unfilteredResults.find(r => Note.chroma(toAscii(r.root)) === initChroma && r.quality === initialQuality) ?? null
  }, [initialNote, initialQuality, unfilteredResults])

  const tabClass = (tab: PickerTab) =>
    `px-3 py-1 text-[14px] font-medium rounded transition-colors ${
      activeTab === tab
        ? 'bg-neutral-800 dark:bg-neutral-100 text-white dark:text-neutral-900'
        : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-800 dark:hover:text-neutral-100'
    }`

  const btnClass = "text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 border border-neutral-300 dark:border-neutral-500 rounded px-3 py-1 hover:border-neutral-400 dark:hover:border-neutral-400 transition-colors"

  return (
    <div ref={pickerRef} className="border-t border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 shrink-0">
      {/* Header row: tabs + controls */}
      <div className="flex items-center justify-between px-5 py-2.5 border-b border-neutral-200 dark:border-neutral-700">
        <div className="flex gap-0.5">
          {(['type', 'bass', 'tonic'] as const).map(tab => (
            <button key={tab} onClick={() => onTabChange(tab)} className={tabClass(tab)}>
              {tab}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onDeleteChord} className={`${btnClass} hover:text-red-500 dark:hover:text-red-400 hover:border-red-400 dark:hover:border-red-500`}>
            delete chord
          </button>
          <button onClick={onClose} className={btnClass}>✕</button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-5">

        {/* TYPE tab */}
        {activeTab === 'type' && (
          <>
            <div className="flex gap-6">
              <CircleOfFifths
                selected={initialQuality === ChordQuality.Placeholder ? null : initialNote}
                onNoteSelect={note => {
                  onNoteSelect(note)
                  if (initialQuality === ChordQuality.Placeholder) onQualitySelect(ChordQuality.Major)
                }}
                tonic={currentTonic}
              />
              <div className="flex gap-3 flex-1 min-w-0 h-[310px]">
                <div className="flex flex-col gap-2 w-[26rem] shrink-0 min-h-0">
                  <input
                    type="text"
                    placeholder="search…"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    className="w-full px-3 py-2 text-[14px] rounded border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 shrink-0"
                  />
                  <div className="flex-1 min-h-0 overflow-y-auto px-2">
                    <SearchResults
                      results={displaySearchResults}
                      onSelect={r => onChordSelect(r.root, r.quality, secondaryTonic(r, nextChordRoot), r.bassNote)}
                      onHover={handleHoverResult}
                      barModeName={barModeName}
                      selectedRoot={initialQuality === ChordQuality.Placeholder ? null : initialNote}
                      selectedQuality={initialQuality === ChordQuality.Placeholder ? null : initialQuality}
                    />
                  </div>
                </div>
                  <ResultInfoPane
                    result={hoveredResult ?? currentResult}
                    isHovering={hoveredResult !== null}
                    fallbackNote={initialQuality === ChordQuality.Placeholder ? null : initialNote}
                    fallbackQuality={initialQuality}
                    fallbackSuffix={intervalsToSymbolFull(effectiveIntervals)}
                    fallbackRoman={initialQuality === ChordQuality.Placeholder ? null : chordRoman}
                    barModeName={barModeName}
                  />
              </div>
            </div>
            <div className="flex gap-6 items-start">
              <QualitySelector quality={initialQuality} onSelect={onQualitySelect} initialNote={initialNote} barTonic={barTonic} />
              <IntervalRow intervals={effectiveIntervals} quality={initialQuality} onChange={handleIntervalToggle} hidden={BB7_FAMILY.has(initialQuality) ? undefined : new Set<IntervalName>(['bb7'])} />
            </div>
          </>
        )}

        {/* BASS tab */}
        {activeTab === 'bass' && (
          <div className="flex gap-6">
            <CircleOfFifths
              selected={bassSelected}
              highlightedChromas={chordToneChromas.size > 0 ? chordToneChromas : undefined}
              markedChromas={nextRootMarked}
              onNoteSelect={handleBassNote}
              tonic={currentTonic}
            />
            <BassPane
              initialNote={initialNote}
              initialQuality={initialQuality}
              intervals={effectiveIntervals}
              currentBass={currentBass}
              currentTonic={currentTonic}
              prevChord={prevChord}
              nextChordBass={nextChordBass}
              onBassSelect={onBassSelect}
            />
          </div>
        )}

        {/* TONIC tab */}
        {activeTab === 'tonic' && (
          <div className="flex gap-6">
            <CircleOfFifths
              selected={currentTonic}
              highlightedChromas={tonicHighlighted}
              onNoteSelect={note => onTonicSelect(note as NoteName)}
              tonic={currentTonic}
            />
            <div className="flex flex-col flex-1 min-w-0 justify-center items-center">
              <span className="text-[11px] text-neutral-400 dark:text-neutral-600 italic select-none text-center">
                this space is intentionally empty
              </span>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
