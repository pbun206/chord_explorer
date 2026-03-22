import { Note } from 'tonal'
import type { Bar } from './types.ts'
import type { NoteName } from './types.ts'
import { noteToAscii } from './types.ts'
import { CHORD_TONE_INTERVALS } from './chordData.ts'

export type ModeName =
  | 'lydian' | 'ionian' | 'mixolydian' | 'dorian' | 'aeolian' | 'phrygian' | 'locrian'
  | 'melodic minor' | 'harmonic minor' | 'phrygian dominant'

export const MODE_SCALES: Record<ModeName, Set<number>> = {
  'lydian':             new Set([0, 2, 4, 6, 7, 9, 11]),
  'ionian':             new Set([0, 2, 4, 5, 7, 9, 11]),
  'mixolydian':         new Set([0, 2, 4, 5, 7, 9, 10]),
  'melodic minor':      new Set([0, 2, 3, 5, 7, 9, 11]),
  'dorian':             new Set([0, 2, 3, 5, 7, 9, 10]),
  'harmonic minor':     new Set([0, 2, 3, 5, 7, 8, 11]),
  'aeolian':            new Set([0, 2, 3, 5, 7, 8, 10]),
  'phrygian dominant':  new Set([0, 1, 4, 5, 7, 8, 10]),
  'phrygian':           new Set([0, 1, 3, 5, 7, 8, 10]),
  'locrian':            new Set([0, 1, 3, 5, 6, 8, 10]),
}

const BRIGHTNESS: ModeName[] = [
  'lydian', 'ionian', 'mixolydian',
  'melodic minor', 'dorian', 'harmonic minor',
  'aeolian', 'phrygian dominant', 'phrygian', 'locrian',
]

// Rank by position in BRIGHTNESS (lower = brighter). Used for lazy-shift distance.
const BRIGHTNESS_RANK = new Map(BRIGHTNESS.map((m, i) => [m as string, i]))

/** When multiple modes fit, prefer the one closest to prevMode (lazy shifting).
 *  Falls back to fitting[0] (brightest) when no context. */
function pickBestMode(fitting: ModeName[], prevMode: ModeName | null): ModeName {
  if (fitting.length === 1) return fitting[0]
  if (!prevMode || !BRIGHTNESS_RANK.has(prevMode)) return fitting[0]
  const prevRank = BRIGHTNESS_RANK.get(prevMode) ?? 0
  let best = fitting[0]
  let bestDist = Math.abs((BRIGHTNESS_RANK.get(fitting[0]) ?? 0) - prevRank)
  for (const m of fitting.slice(1)) {
    const dist = Math.abs((BRIGHTNESS_RANK.get(m) ?? 0) - prevRank)
    if (dist < bestDist) { bestDist = dist; best = m }
  }
  return best
}

function chordPitchClasses(bar: Bar, chordCount: number, referenceTonic: NoteName): Set<number> {
  const tonicChroma = Note.chroma(noteToAscii(referenceTonic))
  if (tonicChroma == null) return new Set()

  const pcs = new Set<number>()
  const limit = Math.min(chordCount, bar.chords.length)

  for (let ci = 0; ci < limit; ci++) {
    const chord = bar.chords[ci].chordName
    const rootChroma = Note.chroma(noteToAscii(chord.root))
    if (rootChroma == null) continue

    const rootInterval = ((rootChroma - tonicChroma) % 12 + 12) % 12
    for (const i of CHORD_TONE_INTERVALS[chord.quality]) {
      pcs.add((rootInterval + i) % 12)
    }

    if (chord.bassNote) {
      const bassChroma = Note.chroma(noteToAscii(chord.bassNote))
      if (bassChroma != null) {
        pcs.add(((bassChroma - tonicChroma) % 12 + 12) % 12)
      }
    }
  }

  return pcs
}

function fittingModes(pcs: Set<number>): ModeName[] {
  let fitting = BRIGHTNESS.filter(mode => {
    const scale = MODE_SCALES[mode]
    for (const pc of pcs) {
      if (!scale.has(pc)) return false
    }
    return true
  })
  // Prefer ionian over lydian unless the #4 (interval 6) is present
  if (fitting.includes('ionian')) {
    fitting = fitting.filter(m => m !== 'lydian' || pcs.has(6))
  }
  // Prefer aeolian over dorian/harmonic/melodic minor unless distinctive notes present:
  //   dorian: major 6th (interval 9); harmonic minor: raised 7th (11); melodic minor: raised 6th or 7th (9 or 11)
  if (fitting.includes('aeolian')) {
    fitting = fitting.filter(m => {
      if (m === 'dorian') return pcs.has(9)
      if (m === 'harmonic minor') return pcs.has(11)
      if (m === 'melodic minor') return pcs.has(9) || pcs.has(11)
      return true
    })
  }
  // Prefer phrygian over phrygian dominant unless major 3rd (interval 4) is present
  if (fitting.includes('phrygian')) {
    fitting = fitting.filter(m => m !== 'phrygian dominant' || pcs.has(4))
  }
  return fitting
}

/** Candidate tonics: bar tonic first, then unique chord tonics (tonicization keys). */
function candidateTonics(bar: Bar): NoteName[] {
  const seen = new Set<string>()
  const out: NoteName[] = []
  const add = (n: NoteName) => {
    if (!seen.has(n)) { seen.add(n); out.push(n) }
  }
  add(bar.tonic)
  for (const { chordName } of bar.chords) {
    if (chordName.tonic !== bar.tonic) add(chordName.tonic)
  }
  return out
}

/** Returns { modes, tonic } for first fit, or null. tonic is the reference used for diatonicity. */
function bestFittingModes(bar: Bar): { modes: ModeName[]; tonic: NoteName } | null {
  const tonics = candidateTonics(bar)
  for (let count = bar.chords.length; count >= 1; count--) {
    for (const ref of tonics) {
      const pcs = chordPitchClasses(bar, count, ref)
      const fitting = fittingModes(pcs)
      if (fitting.length > 0) return { modes: fitting, tonic: ref }
    }
  }
  return null
}

export type ModeResult = { mode: string | null; modeTonic: NoteName | null }
export type ModeSegment = { tonic: NoteName; mode: string | null }

/** Detect mode for each consecutive tonic-region within a single bar.
 *  Also splits within a tonic-region when accumulated pitch classes break all modes
 *  (e.g. Am, G, Am, G#dim → aeolian then ionian).
 *  prevMode: last mode of the previous bar, used for lazy shifting. */
export function detectBarSegments(bar: Bar, prevMode: ModeName | null = null): ModeSegment[] {
  if (bar.chords.length === 0) return []

  // Group consecutive chords by their chordName.tonic
  const regions: Array<{ tonic: NoteName; chords: Bar['chords'] }> = []
  for (const pc of bar.chords) {
    const t = pc.chordName.tonic
    if (regions.length === 0 || regions[regions.length - 1].tonic !== t) {
      regions.push({ tonic: t, chords: [pc] })
    } else {
      regions[regions.length - 1].chords.push(pc)
    }
  }

  const segments: ModeSegment[] = []
  let lastMode = prevMode

  for (const region of regions) {
    const tonicChroma = Note.chroma(noteToAscii(region.tonic))
    if (tonicChroma == null) {
      segments.push({ tonic: region.tonic, mode: null })
      lastMode = null
      continue
    }

    // Accumulate pitch classes chord by chord; split when best mode changes
    let segPcs = new Set<number>()
    let segBestMode: ModeName | null = null

    for (const pc of region.chords) {
      const chord = pc.chordName
      const rootChroma = Note.chroma(noteToAscii(chord.root))
      if (rootChroma == null) continue
      const interval = ((rootChroma - tonicChroma) % 12 + 12) % 12

      const chordPcs = new Set<number>()
      for (const i of CHORD_TONE_INTERVALS[chord.quality]) {
        chordPcs.add((interval + i) % 12)
      }
      if (chord.bassNote) {
        const bassChroma = Note.chroma(noteToAscii(chord.bassNote))
        if (bassChroma != null) chordPcs.add(((bassChroma - tonicChroma) % 12 + 12) % 12)
      }

      const newPcs = new Set([...segPcs, ...chordPcs])
      const newFitting = fittingModes(newPcs)
      const newBestMode = newFitting.length > 0 ? pickBestMode(newFitting, lastMode) : null

      if (segPcs.size > 0 && newBestMode !== segBestMode) {
        // Best mode would change — close current segment, start fresh from this chord
        segments.push({ tonic: region.tonic, mode: segBestMode })
        lastMode = segBestMode
        segPcs = chordPcs
        const chordFitting = fittingModes(chordPcs)
        segBestMode = chordFitting.length > 0 ? pickBestMode(chordFitting, lastMode) : null
      } else {
        segPcs = newPcs
        segBestMode = newBestMode
      }
    }

    segments.push({ tonic: region.tonic, mode: segBestMode })
    lastMode = segBestMode
  }

  // Merge consecutive segments with identical tonic+mode
  return segments.filter((seg, i) => {
    if (i === 0) return true
    const prev = segments[i - 1]
    return seg.tonic !== prev.tonic || seg.mode !== prev.mode
  })
}

/** Process all bars sequentially with lazy mode shifting across bar boundaries. */
export function detectAllBarSegments(bars: Bar[]): ModeSegment[][] {
  const results: ModeSegment[][] = []
  let prevMode: ModeName | null = null
  for (const bar of bars) {
    const segments = detectBarSegments(bar, prevMode)
    results.push(segments)
    const lastSeg = segments[segments.length - 1]
    prevMode = (lastSeg?.mode as ModeName | null) ?? null
  }
  return results
}

export function detectModes(bars: Bar[]): ModeResult[] {
  if (bars.length === 0) return []

  const fittingPerBar = bars.map(b => bestFittingModes(b))
  const result: ModeResult[] = new Array(bars.length).fill(null).map(() => ({ mode: null, modeTonic: null }))

  for (let i = 0; i < bars.length; i++) {
    const fit = fittingPerBar[i]
    const fitting = fit?.modes ?? []

    if (fitting.length === 0) {
      result[i] = { mode: 'non-diatonic', modeTonic: null }
      continue
    }

    let chosen: ModeName
    if (fitting.length === 1) {
      chosen = fitting[0]
    } else if (i > 0 && result[i - 1].mode != null && result[i - 1].mode !== 'non-diatonic' && fitting.includes(result[i - 1].mode as ModeName)) {
      chosen = result[i - 1].mode as ModeName
    } else {
      let candidates = [...fitting]
      for (let j = i + 1; j < bars.length && candidates.length > 1; j++) {
        const nextFit = fittingPerBar[j]
        const nextModes = nextFit?.modes ?? []
        const intersection = candidates.filter(m => nextModes.includes(m))
        if (intersection.length === 0) break
        candidates = intersection
      }
      if (candidates.includes('ionian')) chosen = 'ionian'
      else if (candidates.includes('aeolian')) chosen = 'aeolian'
      else chosen = candidates[0]
    }

    if (chosen == null) {
      chosen = fitting[0]
    }
    result[i] = { mode: chosen, modeTonic: fit!.tonic }
  }

  return result
}
