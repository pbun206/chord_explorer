import { useState, useMemo, useRef, useEffect } from 'react'
import { Note } from 'tonal'
import type { Bar, ChordName } from '../lib/types.ts'
import { ChordQuality, noteToAscii, type NoteName } from '../lib/types.ts'
import { detectAllBarSegments, type ModeSegment } from '../lib/modes.ts'
import { CHORD_TONE_INTERVALS, NUMERAL_MAP, harmonicFunctionOf, HARMONIC_FUNCTION_COLORS } from '../lib/chordData.ts'

function chordColor(chordName: ChordName): string {
  if (chordName.quality === ChordQuality.Placeholder) return '#aaaaaa'
  const tonicChroma = Note.chroma(noteToAscii(chordName.tonic))
  const rootChroma = Note.chroma(noteToAscii(chordName.root))
  if (tonicChroma == null || rootChroma == null) return '#888888'
  const interval = ((rootChroma - tonicChroma) % 12 + 12) % 12
  return HARMONIC_FUNCTION_COLORS[harmonicFunctionOf(interval, chordName.quality)]
}

// ── Bar header mode label ────────────────────────────────────────────────

const MODE_ABBREV: Record<string, string> = {
  'lydian': 'lyd', 'ionian': 'ion', 'mixolydian': 'mix',
  'dorian': 'dor', 'aeolian': 'aeo', 'phrygian': 'phr', 'locrian': 'loc',
  'melodic minor': 'mel', 'harmonic minor': 'hrm', 'phrygian dominant': 'phd',
  'non-diatonic': 'n/d',
}

function segLabel(seg: ModeSegment, abbrev: boolean, showTonic: boolean): string {
  const modeStr = seg.mode
    ? (abbrev ? (MODE_ABBREV[seg.mode] ?? seg.mode) : seg.mode)
    : (abbrev ? 'n/d' : 'non-diatonic')
  return showTonic ? `${seg.tonic} ${modeStr}` : modeStr
}

/** Returns labels from least to most abbreviated (last segment abbreviated first). */
function barHeaderLevels(segs: ModeSegment[], barTonic: import('./types.ts').NoteName): string[] {
  if (segs.length === 0) return [String(barTonic)]
  const n = segs.length
  return Array.from({ length: n + 1 }, (_, abbrevCount) =>
    segs.map((seg, i) => segLabel(seg, i >= n - abbrevCount, i === 0 || segs[i - 1].tonic !== seg.tonic)).join(' → ')
  )
}

// ── Roman numeral analysis ──────────────────────────────────────────────

const Q = ChordQuality

const QUALITY_INFO: Record<ChordQuality, {
  upper: boolean
  symbol: string
  isSeventh: boolean
}> = {
  [Q.Placeholder]:{ upper: true,  symbol: '',         isSeventh: false },
  [Q.Power]:      { upper: true,  symbol: '',         isSeventh: false },
  [Q.Tritone]:    { upper: true,  symbol: '',         isSeventh: false },
  [Q.Major]:      { upper: true,  symbol: '',         isSeventh: false },
  [Q.Minor]:      { upper: false, symbol: '',         isSeventh: false },
  [Q.Diminished]: { upper: false, symbol: '°',        isSeventh: false },
  [Q.Augmented]:  { upper: true,  symbol: '⁺',        isSeventh: false },
  [Q.Dom7]:       { upper: true,  symbol: '',         isSeventh: true  },
  [Q.Maj7]:       { upper: true,  symbol: '△',        isSeventh: true  },
  [Q.Min7]:       { upper: false, symbol: '',         isSeventh: true  },
  [Q.MinMaj7]:    { upper: false, symbol: '△',        isSeventh: true  },
  [Q.Dim7]:       { upper: false, symbol: '°',        isSeventh: true  },
  [Q.HalfDim7]:   { upper: false, symbol: 'ø',        isSeventh: true  },
  [Q.Sus2]:       { upper: true,  symbol: 'sus2',     isSeventh: false },
  [Q.Sus4]:       { upper: true,  symbol: 'sus4',     isSeventh: false },
  [Q.Dom7Sus2]:   { upper: true,  symbol: 'sus2',     isSeventh: true  },
  [Q.Dom7Sus4]:   { upper: true,  symbol: 'sus4',     isSeventh: true  },
  [Q.Maj7Sus4]:   { upper: true,  symbol: 'maj7sus4', isSeventh: true  },
  [Q.Maj7Sus2]:   { upper: true,  symbol: 'maj7sus2', isSeventh: true  },
  [Q.AugDom7]:    { upper: true,  symbol: '⁺',        isSeventh: true  },
  [Q.AugMaj7]:    { upper: true,  symbol: '⁺△',       isSeventh: true  },
  [Q.DimMaj7]:    { upper: false, symbol: '°△',       isSeventh: true  },
}

function chroma(note: NoteName): number | undefined {
  return Note.chroma(noteToAscii(note)) ?? undefined
}

function semitonesBetween(from: NoteName, to: NoteName): number | null {
  const a = chroma(from)
  const b = chroma(to)
  if (a == null || b == null) return null
  return ((b - a) % 12 + 12) % 12
}

function figuredBass(chord: ChordName, info: typeof QUALITY_INFO[ChordQuality]): string {
  const isPower = chord.quality === Q.Power || chord.quality === Q.Tritone
  const isSus = chord.quality === Q.Sus2 || chord.quality === Q.Sus4

  if (isPower) return '⁵'
  if (isSus) return ''

  if (!chord.bassNote || chord.bassNote === chord.root) {
    return info.isSeventh ? '⁷' : ''
  }

  const bassInterval = semitonesBetween(chord.root, chord.bassNote)
  if (bassInterval == null) return info.isSeventh ? '⁷' : ''

  const toneIndex = CHORD_TONE_INTERVALS[chord.quality].indexOf(bassInterval)

  if (info.isSeventh) {
    switch (toneIndex) {
      case 1: return '⁶₅'
      case 2: return '⁴₃'
      case 3: return '⁴₂'
      default: return '⁷'
    }
  } else {
    switch (toneIndex) {
      case 1: return '⁶'
      case 2: return '⁶₄'
      default: return ''
    }
  }
}

function romanNumeral(chord: ChordName, barTonic: NoteName): string {
  if (chord.quality === ChordQuality.Placeholder) return ''
  const interval = semitonesBetween(chord.tonic, chord.root)
  if (interval == null) return '?'

  const info = QUALITY_INFO[chord.quality]
  const [upper, lower] = NUMERAL_MAP[interval]

  let result = info.upper ? upper : lower
  result += info.symbol
  result += figuredBass(chord, info)

  if (chord.tonic !== barTonic) {
    const secInterval = semitonesBetween(barTonic, chord.tonic)
    if (secInterval != null) {
      const [secUpper] = NUMERAL_MAP[secInterval]
      result += '/' + secUpper
    }
  }

  return result
}

// ── Components ──────────────────────────────────────────────────────────

type HoverTarget = { barIndex: number; beat: number } | null
type PickerTarget = { barIndex: number; beat: number } | null
type PlayingPosition = { barIndex: number; beat: number } | null

function ChordLabel({ name, roman }: { name: string; roman: string }) {
  return (
    <div className="flex items-start max-w-full text-[15px] font-semibold leading-none tracking-tight text-neutral-900 dark:text-neutral-100">
      <span className="truncate min-w-0 shrink">{name}</span>
      <span className="shrink-0 relative" style={{ top: '0.35em', marginLeft: '0.5em' }}>{roman}</span>
    </div>
  )
}

function ChordCell({ name, chordName, duration, barLength, startBeat, barIndex, barTonic, hover, pickerTarget, playingPosition, onHover, onAddChord }: {
  name: string
  chordName: ChordName
  duration: number
  barLength: number
  startBeat: number
  barIndex: number
  barTonic: NoteName
  hover: HoverTarget
  pickerTarget: PickerTarget
  playingPosition: PlayingPosition
  onHover: (target: HoverTarget) => void
  onAddChord: (barIndex: number, beat: number) => void
}) {
  const widthPct = (duration / barLength) * 100
  const color = chordColor(chordName)
  const roman = romanNumeral(chordName, barTonic)

  const isPickerActive = pickerTarget?.barIndex === barIndex && pickerTarget?.beat === startBeat
  const isCurrentlyPlaying = playingPosition?.barIndex === barIndex
    && playingPosition.beat >= startBeat && playingPosition.beat < startBeat + duration

  const isHovered = hover !== null && hover.barIndex === barIndex
    && hover.beat >= startBeat && hover.beat < startBeat + duration

  const cellRef = useRef<HTMLDivElement>(null)
  const wasPickerActive = useRef(false)
  useEffect(() => {
    if (isPickerActive && !wasPickerActive.current && cellRef.current) {
      const el = cellRef.current
      const bar = el.parentElement?.parentElement ?? el
      setTimeout(() => bar.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
    }
    wasPickerActive.current = isPickerActive
  }, [isPickerActive])

  const hoverBeat = isHovered ? hover!.beat : null
  const showSplit = isHovered && hoverBeat !== null && hoverBeat > startBeat
  const leftPct = showSplit ? ((hoverBeat! - startBeat) / duration) * 100 : 100
  const rightPct = 100 - leftPct
  const showTint = !showSplit && (isPickerActive || isHovered)

  return (
    <div
      data-chord-trigger
      ref={cellRef}
      className={`relative border-r border-neutral-200 dark:border-neutral-600 last:border-r-0 ${showTint ? 'bg-neutral-100 dark:bg-neutral-700/40' : ''}`}
      style={{
        width: `${widthPct}%`,
        borderBottom: `2px solid ${color}`,
        backgroundColor: isCurrentlyPlaying ? `color-mix(in oklch, ${color} 8%, transparent)` : undefined,
        transition: 'background-color 0.2s ease',
      }}
      onMouseLeave={() => onHover(null)}
    >
      <div className="absolute inset-0 flex pointer-events-none overflow-hidden">
        <div
          className="flex items-center justify-center px-1 shrink-0 overflow-hidden"
          style={{ width: `${leftPct}%`, transition: 'width 0.18s ease' }}
        >
          <ChordLabel name={name} roman={roman} />
        </div>
        <div
          className={`flex items-center justify-center shrink-0 ${rightPct > 0 ? 'border-l border-dashed border-neutral-300 dark:border-neutral-500' : ''}`}
          style={{ width: `${rightPct}%`, transition: 'width 0.18s ease' }}
        >
          {rightPct > 1 && <span className="text-neutral-400 dark:text-neutral-500 text-sm select-none">+</span>}
        </div>
      </div>
      <div className="relative flex h-full">
        {Array.from({ length: duration }).map((_, i) => {
          const beat = startBeat + i
          return (
            <div
              key={i}
              data-chord-trigger
              className="flex-1 cursor-pointer"
              onMouseEnter={() => onHover({ barIndex, beat })}
              onClick={() => onAddChord(barIndex, beat)}
            />
          )
        })}
      </div>
    </div>
  )
}

function BarView({ bar, index, segments, hover, pickerTarget, playingPosition, isActive, isSelected, isDragging, dropPosition, onHover, onAddChord, onBarClick, onDragStart, onDragOver, onDrop, onDragEnd }: {
  bar: Bar
  index: number
  segments: ModeSegment[]
  hover: HoverTarget
  pickerTarget: PickerTarget
  playingPosition: PlayingPosition
  isActive: boolean
  isSelected: boolean
  isDragging: boolean
  dropPosition: 'before' | 'after' | null
  onHover: (target: HoverTarget) => void
  onAddChord: (barIndex: number, beat: number) => void
  onBarClick: (barIndex: number, shift: boolean, ctrl: boolean) => void
  onDragStart: (barIndex: number, e: React.DragEvent) => void
  onDragOver: (barIndex: number, e: React.DragEvent) => void
  onDrop: (barIndex: number) => void
  onDragEnd: () => void
}) {
  const isPlaying = playingPosition?.barIndex === index
  const levels = barHeaderLevels(segments, bar.tonic)
  const levelsKey = levels.join('\0')
  const labelRef = useRef<HTMLSpanElement>(null)
  const [levelIdx, setLevelIdx] = useState(0)
  useEffect(() => {
    const el = labelRef.current
    if (!el) return
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const check = () => {
      ctx.font = getComputedStyle(el).font
      const available = el.clientWidth
      const best = levels.findIndex(label => ctx.measureText(label).width <= available)
      setLevelIdx(best === -1 ? levels.length - 1 : best)
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelsKey])
  let beatCursor = 0
  return (
    <div
      className={`flex-1 flex flex-col min-w-0 border rounded overflow-visible transition-colors duration-150 ${
        isSelected
          ? 'border-blue-500 dark:border-blue-400 ring-2 ring-blue-500 dark:ring-blue-400'
          : isActive
            ? 'border-neutral-500 dark:border-neutral-400'
            : isPlaying
              ? 'border-neutral-400 dark:border-neutral-400'
              : 'border-neutral-200 dark:border-neutral-700'
      } ${isDragging ? 'opacity-40' : ''}`}
      style={{
        boxShadow: dropPosition === 'before' ? '-3px 0 0 0 #3b82f6' : dropPosition === 'after' ? '3px 0 0 0 #3b82f6' : undefined,
      }}
      onDragOver={e => onDragOver(index, e)}
      onDrop={() => onDrop(index)}
      onMouseLeave={() => onHover(null)}
    >
      <div
        data-bar-trigger
        className={`relative flex items-center gap-2 px-3 py-1.5 border-b shrink-0 cursor-pointer transition-colors select-none ${
          isActive && !isSelected
            ? 'bg-neutral-800 dark:bg-neutral-100 border-neutral-700 dark:border-neutral-300'
            : isSelected
              ? 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800'
              : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700/40'
        }`}
        draggable
        onDragStart={e => onDragStart(index, e)}
        onDragEnd={onDragEnd}
        onClick={(e) => {
          const shift = e.shiftKey
          const ctrl = e.ctrlKey || e.metaKey
          onBarClick(index, shift, ctrl)
          if (!shift && !ctrl) {
            const el = e.currentTarget.parentElement as HTMLElement
            const container = el?.closest('main')
            const needsScroll = (() => {
              if (!el || !container) return true
              const cr = container.getBoundingClientRect()
              const er = el.getBoundingClientRect()
              const scrollPad = 48 // matches scroll-pt-12
              return !(er.top >= cr.top + scrollPad && er.bottom <= cr.bottom)
            })()
            if (needsScroll) setTimeout(() => el?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
          }
        }}
      >
        <span className={`text-[11px] cursor-grab active:cursor-grabbing text-neutral-400 dark:text-neutral-600 mr-0.5 shrink-0`}>⠿</span>
        <span className={`text-[12px] ${isActive && !isSelected ? 'text-white dark:text-neutral-900' : isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-neutral-500 dark:text-neutral-400'}`}>{index + 1}</span>
        <span ref={labelRef} className={`text-[12px] truncate flex-1 min-w-0 ${isActive && !isSelected ? 'text-white dark:text-neutral-900' : isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-neutral-500 dark:text-neutral-400'}`}
          title={levelIdx > 0 ? levels[0] : undefined}>
          {levels[levelIdx] ?? levels[levels.length - 1]}
        </span>
      </div>
      <div className="flex flex-1">
        {bar.chords.map((chord, i) => {
          const startBeat = beatCursor
          beatCursor += chord.duration
          return (
            <ChordCell
              key={i}
              name={chord.chordName.toString()}
              chordName={chord.chordName}
              duration={chord.duration}
              barLength={bar.length}
              startBeat={startBeat}
              barIndex={index}
              barTonic={bar.tonic}
              hover={hover}
              pickerTarget={pickerTarget}
              playingPosition={playingPosition}
              onHover={onHover}
              onAddChord={onAddChord}
            />
          )
        })}
      </div>
    </div>
  )
}

// ── Toolbar ────────────────────────────────────────────────────────────

function isContiguous(sel: Set<number>): boolean {
  if (sel.size <= 1) return true
  const sorted = [...sel].sort((a, b) => a - b)
  return sorted[sorted.length - 1] - sorted[0] === sorted.length - 1
}

function Toolbar({ selectedBars, barClipboard, onCopy, onCut, onPaste, onDelete, onRepeat, onAddBars }: {
  selectedBars: Set<number>
  barClipboard: Bar[]
  onCopy: () => void
  onCut: () => void
  onPaste: (position: 'start' | 'end' | 'before' | 'after') => void
  onDelete: () => void
  onRepeat: () => void
  onAddBars: (barIndex: number, side: 'left' | 'right') => void
}) {
  const [pasteOpen, setPasteOpen] = useState(false)
  const pasteRef = useRef<HTMLDivElement>(null)
  const contiguous = isContiguous(selectedBars)
  const sorted = [...selectedBars].sort((a, b) => a - b)
  const firstIdx = sorted[0] ?? 0
  const lastIdx = sorted[sorted.length - 1] ?? 0

  useEffect(() => {
    if (!pasteOpen) return
    function handleClick(e: MouseEvent) {
      if (pasteRef.current && !pasteRef.current.contains(e.target as Element)) setPasteOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [pasteOpen])

  const btn = "text-[12px] px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-500 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-400 transition-colors"
  const btnDisabled = "text-[12px] px-2.5 py-1 rounded border border-neutral-200 dark:border-neutral-600 text-neutral-400 dark:text-neutral-600 cursor-not-allowed"

  return (
    <div className="flex items-center gap-1.5 px-5 py-2 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900">
      <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mr-1">
        {selectedBars.size} bar{selectedBars.size !== 1 ? 's' : ''}
      </span>
      <button onClick={onCopy} className={btn} title="Copy">copy</button>
      <button onClick={onCut} className={btn} title="Cut">cut</button>

      {/* Paste dropdown */}
      <div className="relative" ref={pasteRef}>
        <button
          onClick={() => setPasteOpen(p => !p)}
          disabled={barClipboard.length === 0}
          className={barClipboard.length === 0 ? btnDisabled : btn}
          title="Paste"
        >
          paste ▾
        </button>
        {pasteOpen && (
          <div className="absolute top-full left-0 mt-1 z-50 bg-white dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 rounded shadow-md py-1 min-w-[120px]">
            {(['start', 'end', 'before', 'after'] as const).map(pos => (
              <button
                key={pos}
                onClick={() => { onPaste(pos); setPasteOpen(false) }}
                disabled={!contiguous && (pos === 'before' || pos === 'after')}
                className="w-full text-left px-3 py-1.5 text-[12px] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:text-neutral-400 dark:disabled:text-neutral-600 disabled:cursor-not-allowed"
              >
                {pos === 'start' ? 'at start' : pos === 'end' ? 'at end' : pos === 'before' ? 'before selection' : 'after selection'}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={onRepeat}
        disabled={!contiguous}
        className={!contiguous ? btnDisabled : btn}
        title="Repeat selection after itself"
      >repeat</button>
      <button
        onClick={onDelete}
        className={`${btn} hover:text-red-600 dark:hover:text-red-400 hover:border-red-400 dark:hover:border-red-500`}
        title="Delete selected bars"
      >delete</button>

      <span className="w-px h-4 bg-neutral-300 dark:bg-neutral-500 mx-0.5" />

      <button
        onClick={() => onAddBars(firstIdx, 'left')}
        disabled={!contiguous}
        className={!contiguous ? btnDisabled : btn}
        title="Add bar to the left"
      >+ left</button>
      <button
        onClick={() => onAddBars(lastIdx, 'right')}
        disabled={!contiguous}
        className={!contiguous ? btnDisabled : btn}
        title="Add bar to the right"
      >+ right</button>
    </div>
  )
}

// ── Main export ────────────────────────────────────────────────────────

export default function ProgressionView({
  bars, onAddBar, onAddChord, onBarClick, pickerTarget, playingPosition = null, activeBarIndex = null,
  selectedBars, barClipboard, onCopy, onCut, onPaste, onDelete, onRepeat, onAddBars, onMoveBars,
}: {
  bars: Bar[]
  onAddBar: () => void
  onAddChord: (barIndex: number, beat: number) => void
  onBarClick: (barIndex: number, shift: boolean, ctrl: boolean) => void
  pickerTarget: PickerTarget
  playingPosition?: PlayingPosition
  activeBarIndex?: number | null
  selectedBars: Set<number>
  barClipboard: Bar[]
  onCopy: () => void
  onCut: () => void
  onPaste: (position: 'start' | 'end' | 'before' | 'after') => void
  onDelete: () => void
  onRepeat: () => void
  onAddBars: (barIndex: number, side: 'left' | 'right') => void
  onMoveBars: (fromIndices: number[], toIndex: number) => void
}) {
  const [hover, setHover] = useState<HoverTarget>(null)
  const [draggedIndices, setDraggedIndices] = useState<number[] | null>(null)
  const [dropTarget, setDropTarget] = useState<{ index: number; side: 'before' | 'after' } | null>(null)
  const dropTargetRef = useRef<{ index: number; side: 'before' | 'after' } | null>(null)
  const draggedIndicesRef = useRef<number[] | null>(null)

  const barSegments = useMemo(() => detectAllBarSegments(bars), [bars])

  const rows: Bar[][] = []
  for (let i = 0; i < bars.length; i += 4) {
    rows.push(bars.slice(i, i + 4))
  }

  const lastRowFull = bars.length > 0 && bars.length % 4 === 0
  const emptySlots = bars.length === 0 ? 3 : lastRowFull ? 3 : (4 - (bars.length % 4) - 1)

  function handleDragStart(barIndex: number, e: React.DragEvent) {
    const indices = selectedBars.has(barIndex) ? [...selectedBars].sort((a, b) => a - b) : [barIndex]
    setDraggedIndices(indices)
    draggedIndicesRef.current = indices
    e.dataTransfer.effectAllowed = 'move'
  }

  function handleDragOver(barIndex: number, e: React.DragEvent) {
    e.preventDefault()
    if (!draggedIndicesRef.current) return
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const side = e.clientX < rect.left + rect.width / 2 ? 'before' : 'after'
    const target = { index: barIndex, side } as const
    dropTargetRef.current = target
    setDropTarget(target)
  }

  function handleDrop(barIndex: number) {
    const indices = draggedIndicesRef.current
    const dt = dropTargetRef.current
    if (!indices || !dt) return
    const targetIndex = dt.side === 'after' ? barIndex + 1 : barIndex
    onMoveBars(indices, targetIndex)
    setDraggedIndices(null)
    setDropTarget(null)
    draggedIndicesRef.current = null
    dropTargetRef.current = null
  }

  function handleDragEnd() {
    setDraggedIndices(null)
    setDropTarget(null)
    draggedIndicesRef.current = null
    dropTargetRef.current = null
  }

  const addBtn = "flex-1 flex items-center justify-center border border-dashed border-neutral-300 dark:border-neutral-600 rounded text-neutral-400 dark:text-neutral-500 hover:border-neutral-400 dark:hover:border-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors text-lg"

  return (
    <div className="flex flex-col">
      {selectedBars.size > 0 && (
        <div className="sticky top-0 z-10" data-bar-trigger>
        <Toolbar
          selectedBars={selectedBars}
          barClipboard={barClipboard}
          onCopy={onCopy}
          onCut={onCut}
          onPaste={onPaste}
          onDelete={onDelete}
          onRepeat={onRepeat}
          onAddBars={onAddBars}
        />
        </div>
      )}
      <div
        className="flex flex-col p-5 gap-4"
        onDragLeave={e => {
          if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) {
            setDropTarget(null)
          }
        }}
      >
        {rows.map((rowBars, rowIdx) => (
          <div key={rowIdx} className="flex gap-5 h-28">
            {rowBars.map((bar, i) => {
              const barIdx = rowIdx * 4 + i
              const isDragging = draggedIndices?.includes(barIdx) ?? false
              const dropPos = dropTarget?.index === barIdx ? dropTarget.side : null
              return (
                <BarView
                  key={barIdx}
                  bar={bar}
                  index={barIdx}
                  segments={barSegments[barIdx] ?? []}
                  hover={hover}
                  pickerTarget={pickerTarget}
                  playingPosition={playingPosition}
                  isActive={activeBarIndex === barIdx}
                  isSelected={selectedBars.has(barIdx)}
                  isDragging={isDragging}
                  dropPosition={dropPos}
                  onHover={setHover}
                  onAddChord={onAddChord}
                  onBarClick={onBarClick}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onDragEnd={handleDragEnd}
                />
              )
            })}
            {rowIdx === rows.length - 1 && !lastRowFull && (
              <>
                <button onClick={onAddBar} className={addBtn}>+</button>
                {Array.from({ length: emptySlots }).map((_, i) => (
                  <div key={`empty-${i}`} className="flex-1" />
                ))}
              </>
            )}
          </div>
        ))}
        {lastRowFull && (
          <div className="flex gap-5 h-28">
            <button onClick={onAddBar} className={addBtn}>+</button>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={`empty-${i}`} className="flex-1" />
            ))}
          </div>
        )}
        {bars.length === 0 && (
          <div className="flex gap-5 h-28">
            <button onClick={onAddBar} className={addBtn}>+</button>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={`empty-${i}`} className="flex-1" />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
