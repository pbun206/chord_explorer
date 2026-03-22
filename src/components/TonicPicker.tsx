import { useRef, useEffect } from 'react'
import { Note } from 'tonal'
import type { NoteName } from '../lib/types.ts'
import { noteToAscii } from '../lib/types.ts'
import type { Bar } from '../lib/types.ts'
import { FIFTHS_CHROMAS, FIFTHS_SHARP_NAMES, FIFTHS_FLAT_NAMES, isFlatTonic } from '../lib/chordData.ts'

function CircleOfFifths({ selected, onNoteSelect, tonic }: {
  selected: NoteName | null
  onNoteSelect: (note: NoteName) => void
  tonic?: string
}) {
  const cx = 155, cy = 155, r = 122, noteR = 18
  const fifthsOrder = tonic && isFlatTonic(tonic) ? FIFTHS_FLAT_NAMES : FIFTHS_SHARP_NAMES
  const selectedChroma = selected ? Note.chroma(noteToAscii(selected)) ?? null : null

  return (
    <svg width={310} height={310} className="shrink-0">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" className="text-neutral-200 dark:text-neutral-700" strokeWidth={1} />
      {fifthsOrder.map((note, i) => {
        const angle = (i * 30 - 90) * (Math.PI / 180)
        const x = cx + r * Math.cos(angle)
        const y = cy + r * Math.sin(angle)
        const noteChroma = FIFTHS_CHROMAS[i]
        const isSelected = selectedChroma != null && selectedChroma === noteChroma
        return (
          <g key={note} className="cursor-pointer" onClick={() => onNoteSelect(note as NoteName)}>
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
          </g>
        )
      })}
    </svg>
  )
}

const btnClass = "text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 border border-neutral-300 dark:border-neutral-500 rounded px-3 py-1 hover:border-neutral-400 dark:hover:border-neutral-400 transition-colors"

export default function TonicPicker({ barIndex, selectedBars, bars, onSelect, onClose }: {
  barIndex: number
  selectedBars: Set<number>
  bars: Bar[]
  onSelect: (tonic: NoteName) => void
  onClose: () => void
}) {
  const pickerRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const selectedCount = selectedBars.size
  const selectedTonics = [...selectedBars].sort((a, b) => a - b)
    .map(i => bars[i]?.tonic)
    .filter((t): t is NoteName => t != null)
  const allSameTonic = selectedTonics.length > 0 && selectedTonics.every(t => t === selectedTonics[0])
  const displayTonic: NoteName | null = allSameTonic ? selectedTonics[0] : null
  const tonicForConvention = displayTonic ?? bars[barIndex]?.tonic

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Element
      if (target.closest('[data-bar-trigger]')) return
      if (pickerRef.current && !pickerRef.current.contains(target)) {
        onCloseRef.current()
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const title = selectedCount > 1
    ? `${selectedCount} bars · tonic edit`
    : `bar ${barIndex + 1} · tonic edit`

  return (
    <div ref={pickerRef} className="border-t border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 shrink-0">
      <div className="flex items-center justify-between px-5 py-2.5 border-b border-neutral-200 dark:border-neutral-700">
        <span className="text-[13px] tracking-widest text-neutral-500">{title}</span>
        <div className="flex items-center gap-2">
          <button onClick={onClose} className={btnClass}>✕</button>
        </div>
      </div>
      <div className="flex justify-center p-4">
        <CircleOfFifths
          selected={displayTonic}
          onNoteSelect={onSelect}
          tonic={tonicForConvention}
        />
      </div>
    </div>
  )
}
