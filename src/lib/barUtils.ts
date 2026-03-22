import type { Bar, ChordName } from './types.ts'

export function nextChordOf(bars: Bar[], barIndex: number, beat: number): ChordName | null {
  const bar = bars[barIndex]
  if (!bar) return null
  let cursor = 0
  for (let i = 0; i < bar.chords.length; i++) {
    const c = bar.chords[i]
    const chordEnd = cursor + c.duration
    if (beat < chordEnd) {
      if (i + 1 < bar.chords.length) return bar.chords[i + 1].chordName
      if (barIndex + 1 < bars.length) {
        const next = bars[barIndex + 1]
        if (next.chords.length > 0) return next.chords[0].chordName
      }
      return null
    }
    cursor = chordEnd
  }
  if (barIndex + 1 < bars.length) {
    const next = bars[barIndex + 1]
    if (next.chords.length > 0) return next.chords[0].chordName
  }
  return null
}

export function prevChordOf(bars: Bar[], barIndex: number, beat: number): ChordName | null {
  const bar = bars[barIndex]
  if (!bar) return null
  let prev: ChordName | null = null
  let cursor = 0
  for (const c of bar.chords) {
    if (cursor >= beat) break
    prev = c.chordName
    cursor += c.duration
  }
  if (prev) return prev
  if (barIndex > 0) {
    const pBar = bars[barIndex - 1]
    if (pBar.chords.length > 0) return pBar.chords[pBar.chords.length - 1].chordName
  }
  return null
}
