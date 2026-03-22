import { Note } from 'tonal'
import { ChordQuality, NoteName, noteToAscii } from './types.ts'
import type { ModeName } from './modes.ts'
import type { ChordName } from './types.ts'
import {
  CHORD_TONE_INTERVALS, INTERVAL_SEMITONES, NUMERAL_MAP, QUALITY_IS_UPPER, QUALITY_SYMBOLS,
  harmonicFunctionOf, type HarmonicFunction,
} from './chordData.ts'
import type { IntervalName } from './types.ts'
export type { HarmonicFunction }

// ── Enharmonic note name tables ───────────────────────────────────────────

const FLAT_NAMES: NoteName[] = [
  NoteName.C, NoteName.DFlat, NoteName.D, NoteName.EFlat, NoteName.E,
  NoteName.F, NoteName.GFlat, NoteName.G, NoteName.AFlat, NoteName.A,
  NoteName.BFlat, NoteName.B,
]
/** Like FLAT_NAMES but uses F♭/C♭ spellings for ♭-tonics (e.g. Bb context: chroma 4=F♭, chroma 11=C♭). */
const DEEP_FLAT_NAMES: NoteName[] = [
  NoteName.C, NoteName.DFlat, NoteName.D, NoteName.EFlat, NoteName.FFlat,
  NoteName.F, NoteName.GFlat, NoteName.G, NoteName.AFlat, NoteName.A,
  NoteName.BFlat, NoteName.CFlat,
]
const SHARP_NAMES: NoteName[] = [
  NoteName.C, NoteName.CSharp, NoteName.D, NoteName.DSharp, NoteName.E,
  NoteName.F, NoteName.FSharp, NoteName.G, NoteName.GSharp, NoteName.A,
  NoteName.ASharp, NoteName.B,
]

/** True when the given tonic's key convention prefers flat accidentals. */
function useFlatSpelling(tonic: NoteName): boolean {
  if (tonic.includes('♭')) return true
  if (tonic.includes('♯')) return false
  const ch = Note.chroma(noteToAscii(tonic))
  return ch === 0 || ch === 5   // C and F use flat convention; G D A E B use sharps
}

/** Pick the correct enharmonic spelling for a chroma relative to the tonic context. */
export function chromatoNoteName(chroma: number, tonic: NoteName): NoteName {
  if (tonic.includes('♭')) return DEEP_FLAT_NAMES[chroma]
  return useFlatSpelling(tonic) ? FLAT_NAMES[chroma] : SHARP_NAMES[chroma]
}

// ── Scale definitions ─────────────────────────────────────────────────────

const MODE_SCALES_ORDERED: Record<ModeName, number[]> = {
  'lydian':             [0, 2, 4, 6, 7, 9, 11],
  'ionian':             [0, 2, 4, 5, 7, 9, 11],
  'mixolydian':         [0, 2, 4, 5, 7, 9, 10],
  'melodic minor':      [0, 2, 3, 5, 7, 9, 11],
  'dorian':             [0, 2, 3, 5, 7, 9, 10],
  'harmonic minor':     [0, 2, 3, 5, 7, 8, 11],
  'aeolian':            [0, 2, 3, 5, 7, 8, 10],
  'phrygian dominant':  [0, 1, 4, 5, 7, 8, 10],
  'phrygian':           [0, 1, 3, 5, 7, 8, 10],
  'locrian':            [0, 1, 3, 5, 6, 8, 10],
}

const IS_SEVENTH: Set<ChordQuality> = new Set([
  ChordQuality.Dom7, ChordQuality.Maj7, ChordQuality.Min7, ChordQuality.MinMaj7,
  ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4,
  ChordQuality.AugDom7,
])

const IS_DOM: Set<ChordQuality> = new Set([
  ChordQuality.Dom7, ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4, ChordQuality.AugDom7,
])

const IS_DIM: Set<ChordQuality> = new Set([
  ChordQuality.Diminished, ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.DimMaj7,
])

const AVAILABLE_TENSIONS: Partial<Record<ChordQuality, IntervalName[]>> = {
  [ChordQuality.Power]:     ['b3', '3', 'b9', '9', '#11', 'b13', '6', 'bb7', 'b7', '7'],
  [ChordQuality.Tritone]:   ['9', '11', 'b13'],
  [ChordQuality.Major]:     ['b9', '9', 'b3', '#11', 'b13', '6', 'b7', '7'],
  [ChordQuality.Minor]:     ['9', '11', '6'],
  [ChordQuality.Augmented]: ['b9', '9', 'b3', '#11', '6'],
  [ChordQuality.Diminished]:['9', '11', 'b13', 'bb7', 'b7', '7'],
  [ChordQuality.Sus2]:      ['11', '#11', '6'],
  [ChordQuality.Sus4]:      ['b9', '9', 'b3', '3', '#11', 'b13', '6'],
  [ChordQuality.Maj7]:      ['9', '#11', '6'],
  [ChordQuality.AugMaj7]:   ['9', '#11', '6'],
  [ChordQuality.Maj7Sus2]:  ['#11', '6'],
  [ChordQuality.Dom7Sus2]:  ['11', '6'],
  [ChordQuality.Min7]:      ['9', '11', '6'],
  [ChordQuality.MinMaj7]:   ['9', '11', '6'],
  [ChordQuality.HalfDim7]:  ['9', '11', 'b13'],
  [ChordQuality.Dim7]:      ['9', '11', 'b13', '7'],
  [ChordQuality.DimMaj7]:   ['9', '11', 'b13'],
  [ChordQuality.Dom7]:      ['b9', '9', 'b3', '#11', 'b13', '6'],
  [ChordQuality.AugDom7]:   ['b9', '9', 'b3', '#11', '6'],
  [ChordQuality.Maj7Sus4]:  ['b9', '9', 'b3', '3', '#11', 'b13', '6'],
  [ChordQuality.Dom7Sus4]:  ['b9', '9', 'b3', '3', 'b13', '6'],
}

/** All chromas that are either chord tones or available tensions for a given chord. */
function getHarmonicChromas(root: NoteName, quality: ChordQuality): Set<number> {
  const rootCh = Note.chroma(noteToAscii(root))
  if (rootCh == null) return new Set()
  const result = new Set<number>()
  for (const t of (CHORD_TONE_INTERVALS[quality] ?? [0, 4, 7])) result.add((rootCh + t) % 12)
  for (const iv of (AVAILABLE_TENSIONS[quality] ?? [])) {
    const st = INTERVAL_SEMITONES[iv]
    if (st != null) result.add((rootCh + (st % 12)) % 12)
  }
  return result
}

const NATURAL_INTERVALS = [0, 2, 4, 5, 7, 9, 11]
const NUMERAL_NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

// Broad keyword matching for quality types
const QUALITY_BROAD: Record<string, ChordQuality[]> = {
  'seventh':    [ChordQuality.Dom7, ChordQuality.Maj7, ChordQuality.Min7, ChordQuality.MinMaj7, ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4, ChordQuality.Maj7Sus4, ChordQuality.Maj7Sus2, ChordQuality.AugDom7, ChordQuality.AugMaj7, ChordQuality.DimMaj7],
  '7th':        [ChordQuality.Dom7, ChordQuality.Maj7, ChordQuality.Min7, ChordQuality.MinMaj7, ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4, ChordQuality.Maj7Sus4, ChordQuality.Maj7Sus2, ChordQuality.AugDom7, ChordQuality.AugMaj7, ChordQuality.DimMaj7],
  'triad':      [ChordQuality.Major, ChordQuality.Minor, ChordQuality.Diminished, ChordQuality.Augmented, ChordQuality.Sus2, ChordQuality.Sus4],
  'suspended':  [ChordQuality.Sus2, ChordQuality.Sus4, ChordQuality.Dom7Sus2, ChordQuality.Dom7Sus4, ChordQuality.Maj7Sus4, ChordQuality.Maj7Sus2],
  'augmented':  [ChordQuality.Augmented, ChordQuality.AugDom7, ChordQuality.AugMaj7],
  'diminished': [ChordQuality.Diminished, ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.DimMaj7],
}

// ── Helpers ───────────────────────────────────────────────────────────────

export function getChordToneChromas(root: NoteName, quality: ChordQuality, intervals?: readonly IntervalName[]): Set<number> {
  const rootChroma = Note.chroma(noteToAscii(root))
  if (rootChroma == null) return new Set()
  const semitones = intervals
    ? intervals.map(iv => INTERVAL_SEMITONES[iv] % 12)
    : (CHORD_TONE_INTERVALS[quality] ?? [0, 4, 7])
  return new Set(semitones.map(t => (rootChroma + t) % 12))
}

/** Returns chord tones in inversion order: [{chroma, semitones, invIndex}] */
export function getChordTonesOrdered(root: NoteName, quality: ChordQuality, intervals?: readonly IntervalName[]): { chroma: number; semitones: number; invIndex: number }[] {
  const rootChroma = Note.chroma(noteToAscii(root))
  if (rootChroma == null) return []
  const tones = intervals
    ? intervals.map(iv => INTERVAL_SEMITONES[iv])
    : (CHORD_TONE_INTERVALS[quality] ?? [0, 4, 7])
  return tones.map((t, i) => ({
    chroma: (rootChroma + (t % 12)) % 12,
    semitones: t,
    invIndex: i,
  }))
}

/** Parse a note name that may use 'b' for flat or '♭'. Returns chroma or null. */
function parseNoteChroma(raw: string): number | null {
  const s = raw.trim().replace(/♭/g, 'b').replace(/♯/g, '#')
  const ch = Note.chroma(s)
  return (ch != null && !isNaN(ch)) ? ch : null
}

function parseNoteNames(csv: string): Set<number> {
  const result = new Set<number>()
  for (const raw of csv.split(',')) {
    const ch = parseNoteChroma(raw)
    if (ch != null) result.add(ch)
  }
  return result
}

function qualityFromIntervals(third: number, fifth: number, seventh?: number): ChordQuality | null {
  if (seventh != null) {
    if (third === 4 && fifth === 7 && seventh === 11) return ChordQuality.Maj7
    if (third === 4 && fifth === 7 && seventh === 10) return ChordQuality.Dom7
    if (third === 3 && fifth === 7 && seventh === 10) return ChordQuality.Min7
    if (third === 3 && fifth === 7 && seventh === 11) return ChordQuality.MinMaj7
    if (third === 3 && fifth === 6 && seventh === 9)  return ChordQuality.Dim7
    if (third === 3 && fifth === 6 && seventh === 10) return ChordQuality.HalfDim7
    if (third === 4 && fifth === 8 && seventh === 10) return ChordQuality.AugDom7
    if (third === 5 && fifth === 7 && seventh === 10) return ChordQuality.Dom7Sus4
    if (third === 2 && fifth === 7 && seventh === 10) return ChordQuality.Dom7Sus2
    return null
  }
  if (third === 4 && fifth === 7) return ChordQuality.Major
  if (third === 3 && fifth === 7) return ChordQuality.Minor
  if (third === 3 && fifth === 6) return ChordQuality.Diminished
  if (third === 4 && fifth === 8) return ChordQuality.Augmented
  if (third === 5 && fifth === 7) return ChordQuality.Sus4
  if (third === 2 && fifth === 7) return ChordQuality.Sus2
  return null
}

/** Pick enharmonic spelling based on whether the scale degree is raised/lowered from natural. */
function scaleAwareNoteName(deg: number, interval: number, rootChroma: number, tonic: NoteName): NoteName {
  const natural = NATURAL_INTERVALS[deg]
  if (interval > natural) return SHARP_NAMES[rootChroma]  // raised → sharp spelling
  if (interval < natural) return (tonic.includes('♭') ? DEEP_FLAT_NAMES : FLAT_NAMES)[rootChroma]  // lowered → flat spelling
  return chromatoNoteName(rootChroma, tonic)              // natural → tonic convention
}

function computeRomanFromDegree(deg: number, interval: number, quality: ChordQuality): string {
  const natural = NATURAL_INTERVALS[deg]
  const diff = interval - natural
  const prefix = diff > 0 ? '♯'.repeat(diff) : diff < 0 ? '♭'.repeat(-diff) : ''
  const upper = `${prefix}${NUMERAL_NAMES[deg]}`
  const lower = upper.toLowerCase()
  let result = QUALITY_IS_UPPER[quality] ? upper : lower
  result += QUALITY_SYMBOLS[quality] ?? ''
  return result
}

/** Mode-aware roman numeral: uses ♯IV for lydian instead of ♭V. */
export function intervalToRoman(interval: number, quality: ChordQuality, modeName: string | null): string {
  if (interval === 6) {
    const scale = modeName ? MODE_SCALES_ORDERED[modeName as ModeName] : null
    if (scale && scale.indexOf(6) === 3) {
      // Lydian: tritone is #4
      const upper = '♯IV'
      const lower = '♯iv'
      let result = QUALITY_IS_UPPER[quality] ? upper : lower
      result += QUALITY_SYMBOLS[quality] ?? ''
      return result
    }
  }
  const [upper, lower] = NUMERAL_MAP[interval]
  let result = QUALITY_IS_UPPER[quality] ? upper : lower
  result += QUALITY_SYMBOLS[quality] ?? ''
  return result
}

// ── Search result type ─────────────────────────────────────────────────────

export type SearchResult = {
  root: NoteName
  quality: ChordQuality
  bassNote?: NoteName
  tonic: NoteName
  modeName: ModeName
  degree: number
  roman: string
  chordTones: Set<number>
  harmonicFunction: HarmonicFunction
  score: number
  scoreBreakdown: string[]
}

// ── Chord generation ──────────────────────────────────────────────────────

function generateDiatonic(tonic: NoteName, modeName: ModeName): SearchResult[] {
  const tonicChroma = Note.chroma(noteToAscii(tonic))
  if (tonicChroma == null) return []
  const scale = MODE_SCALES_ORDERED[modeName]
  if (!scale) return []

  const results: SearchResult[] = []

  for (let deg = 0; deg < 7; deg++) {
    const interval = scale[deg]
    const rootChroma = (tonicChroma + interval) % 12
    const root = scaleAwareNoteName(deg, interval, rootChroma, tonic)
    const thirdInt   = ((scale[(deg + 2) % 7] - scale[deg]) + 12) % 12
    const fifthInt   = ((scale[(deg + 4) % 7] - scale[deg]) + 12) % 12
    const seventhInt = ((scale[(deg + 6) % 7] - scale[deg]) + 12) % 12

    for (const q of [
      qualityFromIntervals(thirdInt, fifthInt),
      qualityFromIntervals(thirdInt, fifthInt, seventhInt),
      ChordQuality.Power,
    ]) {
      if (q == null) continue
      results.push({
        root, quality: q, tonic, modeName, degree: deg,
        roman: computeRomanFromDegree(deg, interval, q),
        chordTones: getChordToneChromas(root, q),
        harmonicFunction: harmonicFunctionOf(interval, q),
        score: 0,
        scoreBreakdown: [],
      })
    }
  }

  return results
}

// ── Text matching ─────────────────────────────────────────────────────────

const FN_ALIASES: Record<string, HarmonicFunction | null> = {
  'tonic': 'tonic', 't': 'tonic',
  'subdominant': 'subdominant', 'subdom': 'subdominant', 'sub': 'subdominant', 's': 'subdominant',
  'dominant': 'dominant', 'dom': 'dominant', 'd': 'dominant',
}

function normalizeRoman(s: string): string {
  return s.toLowerCase().replace(/♭/g, 'b').replace(/♯/g, '#').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹△°ø⁺]/g, '')
}

function romanWordBoundaryMatch(roman: string, term: string): boolean {
  const lowerRoman = normalizeRoman(roman)
  const lowerTerm = normalizeRoman(term)
  if (!lowerRoman.startsWith(lowerTerm)) return false
  if (lowerRoman.length === lowerTerm.length) return true
  const next = lowerRoman[lowerTerm.length]
  return !/[a-z]/.test(next)
}

function textMatchesResult(result: SearchResult, freeText: string): boolean {
  if (!freeText) return true
  const tokens = freeText.split(/\s+/).filter(Boolean)
  for (const token of tokens) {
    const fn = FN_ALIASES[token]
    const normToken = token.replace(/♭/g, 'b').replace(/♯/g, '#')
    const name = `${result.root}${result.quality}`.toLowerCase().replace(/♭/g, 'b').replace(/♯/g, '#')

    const nameMatch = name.includes(normToken)
    const romanMatch = romanWordBoundaryMatch(result.roman, token)
    const fnMatch = fn != null && result.harmonicFunction === fn
    const modeMatch = result.modeName.toLowerCase().includes(token)
    const broadMatch = Object.entries(QUALITY_BROAD).some(
      ([kw, quals]) => token === kw && quals.includes(result.quality)
    )

    if (!nameMatch && !romanMatch && !fnMatch && !modeMatch && !broadMatch) return false
  }
  return true
}

// ── Main search ───────────────────────────────────────────────────────────

export function searchChords(params: {
  query: string
  chordTonic: NoteName
  barTonic: NoteName
  barModeName: string | null
  prevChordTones?: Set<number>
  prevChord?: ChordName
  nextChordRoot?: NoteName
  nextChordQuality?: ChordQuality
  nextChordBass?: NoteName
}): SearchResult[] {
  const {
    query, chordTonic, barTonic,
    prevChordTones, prevChord, nextChordRoot, nextChordQuality, nextChordBass,
  } = params

  // Parse special filters
  const cctMatches  = [...query.matchAll(/cct:\s*((?:[^\s,]+(?:\s*,\s*[^\s,]+)*)?)/gi)]
  const catMatches  = [...query.matchAll(/cat:\s*((?:[^\s,]+(?:\s*,\s*[^\s,]+)*)?)/gi)]
  const cattMatches = [...query.matchAll(/catt:\s*((?:[^\s,]+(?:\s*,\s*[^\s,]+)*)?)/gi)]
  const rootMatches = [...query.matchAll(/root:\s*((?:[^\s,]+(?:\s*,\s*[^\s,]+)*)?)/gi)]
  const cotMatch = query.match(/cot:(\d+)/i)
  const extractedFree = query
    .replace(/cct:\s*(?:[^\s,]+(?:\s*,\s*[^\s,]+)*)*/gi, '')
    .replace(/cat:\s*(?:[^\s,]+(?:\s*,\s*[^\s,]+)*)*/gi, '')
    .replace(/catt:\s*(?:[^\s,]+(?:\s*,\s*[^\s,]+)*)*/gi, '')
    .replace(/root:\s*(?:[^\s,]+(?:\s*,\s*[^\s,]+)*)*/gi, '')
    .replace(/cot:\s*\d+/gi, '')
  const freeText = extractedFree.trim().toLowerCase()

  const cctChromas = new Set<number>()
  for (const m of cctMatches) {
    for (const ch of parseNoteNames(m[1])) cctChromas.add(ch)
  }
  const catChromas = new Set<number>()
  for (const m of catMatches) {
    for (const ch of parseNoteNames(m[1])) catChromas.add(ch)
  }
  const cattChromas = new Set<number>()
  for (const m of cattMatches) {
    for (const ch of parseNoteNames(m[1])) cattChromas.add(ch)
  }
  const rootChromas = new Set<number>()
  for (const m of rootMatches) {
    for (const ch of parseNoteNames(m[1])) rootChromas.add(ch)
  }
  const cotMin = cotMatch ? parseInt(cotMatch[1]) : null

  const prevRootChroma = prevChord ? (Note.chroma(noteToAscii(prevChord.root)) ?? null) : null
  const prevBassChroma = prevChord
    ? (Note.chroma(noteToAscii(prevChord.bassNote ?? prevChord.root)) ?? null) : null
  const prevQuality = prevChord?.quality ?? null
  const nextRootChroma = nextChordRoot ? (Note.chroma(noteToAscii(nextChordRoot)) ?? null) : null
  const nextBassChroma = nextChordBass
    ? (Note.chroma(noteToAscii(nextChordBass)) ?? null) : nextRootChroma
  const nextHarmonicChromas = (nextChordRoot != null && nextChordQuality != null)
    ? getHarmonicChromas(nextChordRoot, nextChordQuality) : null
  const prevHarmonicChromas = (prevChord != null)
    ? getHarmonicChromas(prevChord.root, prevChord.quality) : null

  // Generate diatonic chords from current tonics + next chord's root (so secondary doms/dims always appear)
  const tonicSet = new Set<NoteName>([chordTonic])
  if (barTonic !== chordTonic) tonicSet.add(barTonic)
  if (nextChordRoot && !tonicSet.has(nextChordRoot)) tonicSet.add(nextChordRoot)
  const tonics = [...tonicSet]
  const candidates: SearchResult[] = []
  const seen = new Set<string>()

  for (const tonic of tonics) {
    for (const mode of Object.keys(MODE_SCALES_ORDERED) as ModeName[]) {
      for (const c of generateDiatonic(tonic, mode)) {
        const key = `${c.root}|${c.quality}|${c.tonic}|${c.modeName}`
        if (seen.has(key)) continue
        seen.add(key)
        candidates.push(c)
      }
    }
  }

  // Score each candidate
  for (const c of candidates) {
    const bd: string[] = []
    let score = 0
    const rootChroma = Note.chroma(noteToAscii(c.root)) ?? -1

    const resultIsSeventh = IS_SEVENTH.has(c.quality)
    const resultIsPower = c.quality === ChordQuality.Power

    // ── From previous chord ─────────────────────────────────────────────────
    if (prevRootChroma != null && rootChroma >= 0) {
      const downFifth = (prevRootChroma - rootChroma + 12) % 12 === 7
      const downFourth = (prevRootChroma - rootChroma + 12) % 12 === 5
      if (downFifth) {
        if (prevQuality != null && IS_DOM.has(prevQuality)) {
          score += 0.25; bd.push('+0.25 prev dominant resolves down a fifth')
        } else {
          score += 0.125; bd.push('+0.125 prev chord resolves down a fifth')
        }
      } else if (downFourth) {
        score += 0.0625; bd.push('+0.0625 prev chord resolves down a fourth')
      }

      const prevIsSecDim =
        ((prevRootChroma - rootChroma + 12) % 12 === 11) &&
        prevQuality != null && IS_DIM.has(prevQuality)
      if (prevIsSecDim) { score += 0.25; bd.push('+0.25 prev chord is its dim leading tone') }

      if (prevQuality != null) {
        const prevIsSeventh = IS_SEVENTH.has(prevQuality)
        const prevIsPower = prevQuality === ChordQuality.Power
        const sameType = (prevIsPower && resultIsPower)
          || (!prevIsPower && !resultIsPower && prevIsSeventh === resultIsSeventh)
        if (sameType) { score += 0.25; bd.push('+0.25 same type as prev chord') }
        if (c.quality === prevQuality) { score += 0.0625; bd.push('+0.0625 same quality as prev chord') }
      }
    }

    // ── Lookahead (next chord) ───────────────────────────────────────────────
    if (nextRootChroma != null && rootChroma >= 0) {
      const resolvesDown = (rootChroma - nextRootChroma + 12) % 12 === 7
      if (resolvesDown && IS_DOM.has(c.quality)) {
        score += 0.25; bd.push('+0.25 dom resolves down a fifth to next chord')
      }
      const leadingTone = (nextRootChroma - rootChroma + 12) % 12 === 1
      if (leadingTone && IS_DIM.has(c.quality)) {
        score += 0.25; bd.push('+0.25 dim leads by half step to next chord')
      }
if (nextChordQuality != null) {
        const nextIsSeventh = IS_SEVENTH.has(nextChordQuality)
        const nextIsPower = nextChordQuality === ChordQuality.Power
        const sameType = (nextIsPower && resultIsPower)
          || (!nextIsPower && !resultIsPower && nextIsSeventh === resultIsSeventh)
        if (sameType) { score += 0.25; bd.push('+0.25 same type as next chord') }
        if (c.quality === nextChordQuality) { score += 0.0625; bd.push('+0.0625 same quality as next chord') }
      }

    }

    // ── Harmony similarity (Dice coefficient of harmonic chromas) ────────────
    const candChromas = (nextHarmonicChromas != null || prevHarmonicChromas != null)
      ? getHarmonicChromas(c.root, c.quality) : null
    if (candChromas != null && nextHarmonicChromas != null) {
      let intersection = 0
      for (const ch of candChromas) { if (nextHarmonicChromas.has(ch)) intersection++ }
      if (candChromas.size + nextHarmonicChromas.size > 0) {
        const dice = (2 * intersection) / (candChromas.size + nextHarmonicChromas.size)
        if (dice > 0) {
          const bonus = dice * 0.125
          score += bonus
          bd.push(`+${bonus.toFixed(4)} harmony similarity (next)`)
        }
      }
    }
    if (candChromas != null && prevHarmonicChromas != null) {
      let intersection = 0
      for (const ch of candChromas) { if (prevHarmonicChromas.has(ch)) intersection++ }
      if (candChromas.size + prevHarmonicChromas.size > 0) {
        const dice = (2 * intersection) / (candChromas.size + prevHarmonicChromas.size)
        if (dice > 0) {
          const bonus = dice * 0.125
          score += bonus
          bd.push(`+${bonus.toFixed(4)} harmony similarity (prev)`)
        }
      }
    }

    // ── Bass stepwise motion ──────────────────────────────────────────────
    if (prevBassChroma != null && rootChroma >= 0) {
      const ascStep = (rootChroma - prevBassChroma + 12) % 12
      if (ascStep === 1 || ascStep === 2) {
        const stepLabel = ascStep === 1 ? 'minor second' : 'major second'
        score += 0.0625
        bd.push(`+0.0625 bass ascending ${stepLabel} (prev)`)
        // Double if the ascending motion continues to the next chord
        if (nextBassChroma != null) {
          const nextAscStep = (nextBassChroma - rootChroma + 12) % 12
          if (nextAscStep === 1 || nextAscStep === 2) {
            score += 0.0625
            bd.push(`+0.0625 bass ascending ${nextAscStep === 1 ? 'minor second' : 'major second'} (next)`)
          }
        }
      }
    }

    // ── Pedal point (prev and next share same bass) ───────────────────────
    if (prevBassChroma != null && nextBassChroma != null && rootChroma >= 0) {
      if (prevBassChroma === rootChroma && nextBassChroma === rootChroma) {
        score += 0.0625
        bd.push('+0.0625 pedal point (same bass as both prev and next)')
      }
    }

    c.score = score
    c.scoreBreakdown = bd
  }

  // ── Lament bass expansion ──────────────────────────────────────────────────
  // For each candidate, find inversions whose bass is 1–2 semitones above the
  // next chord's bass (or below the prev chord's bass). Different inversions
  // qualifying for prev vs next are emitted as separate result entries.
  const lamentExpansions: SearchResult[] = []
  for (const c of candidates) {
    if (c.quality === ChordQuality.Power || c.quality === ChordQuality.Tritone) continue
    const rootCh = Note.chroma(noteToAscii(c.root)) ?? -1
    if (rootCh < 0) continue
    const tones = CHORD_TONE_INTERVALS[c.quality] ?? [0, 4, 7]
    // If the root arrived by ascending step from prev, the chord is in an ascending
    // context — suppress "above next" lament (ascending ≠ descending approach).
    const rootAscendedFromPrev = prevBassChroma != null &&
      (() => { const s = (rootCh - prevBassChroma + 12) % 12; return s === 1 || s === 2 })()
    // Find first qualifying inversion for each direction (at most 1 each)
    type LamentHit = { inv: number; bassCh: number; bonus: number; label: string }
    let nextHit: LamentHit | null = null
    let prevHit: LamentHit | null = null
    for (let inv = 0; inv < tones.length; inv++) {
      const bassCh = (rootCh + tones[inv]) % 12
      if (nextBassChroma != null && nextHit == null && !rootAscendedFromPrev) {
        const above = (bassCh - nextBassChroma + 12) % 12
        if (above === 1 || above === 2) {
          const bonus = above === 1 ? 0.125 : 0.0625
          nextHit = { inv, bassCh, bonus, label: `+${bonus} lament bass (${above === 1 ? 'half' : 'whole'} step above next bass)` }
        }
      }
      if (prevBassChroma != null && prevHit == null) {
        const above = (prevBassChroma - bassCh + 12) % 12
        if (above === 1 || above === 2) {
          const bonus = above === 1 ? 0.125 : 0.0625
          prevHit = { inv, bassCh, bonus, label: `+${bonus} lament bass (${above === 1 ? 'half' : 'whole'} step below prev bass)` }
        }
      }
    }
    // Merge hits that share the same inversion; emit at most 2 results
    const invData = new Map<number, { bassCh: number; bonus: number; labels: string[] }>()
    for (const hit of [nextHit, prevHit]) {
      if (!hit) continue
      const e = invData.get(hit.inv) ?? { bassCh: hit.bassCh, bonus: 0, labels: [] }
      e.bonus += hit.bonus
      e.labels.push(hit.label)
      invData.set(hit.inv, e)
    }
    for (const [inv, { bassCh, bonus, labels }] of invData) {
      // Double the bonus when the same inversion qualifies for both directions
      // (continuous descending line through the chord). Half-step advantage is preserved
      // since each individual hit's bonus already reflects half vs whole step.
      const finalBonus = labels.length >= 2 ? bonus * 2 : bonus
      if (inv === 0) {
        c.score += finalBonus
        c.scoreBreakdown.push(...labels)
        if (labels.length >= 2) c.scoreBreakdown.push(`+${bonus} doubled (continuous descent)`)
      } else {
        lamentExpansions.push({
          ...c,
          bassNote: chromatoNoteName(bassCh, c.tonic),
          score: c.score + finalBonus,
          scoreBreakdown: labels.length >= 2
            ? [...c.scoreBreakdown, ...labels, `+${bonus} doubled (continuous descent)`]
            : [...c.scoreBreakdown, ...labels],
        })
      }
    }
  }
  for (const e of lamentExpansions) candidates.push(e)

  // Apply filters
  let results = [...candidates]

  if (cctChromas.size > 0) {
    results = results.filter(c => {
      for (const ch of cctChromas) { if (!c.chordTones.has(ch)) return false }
      return true
    })
  }

  if (cotMin != null && prevChordTones) {
    results = results.filter(c => {
      let common = 0
      for (const ch of c.chordTones) { if (prevChordTones.has(ch)) common++ }
      return common >= cotMin
    })
  }

  if (catChromas.size > 0) {
    results = results.filter(c => {
      const harmonic = getHarmonicChromas(c.root, c.quality)
      for (const ch of catChromas) {
        if (c.chordTones.has(ch)) return false   // chord tone, not a tension
        if (!harmonic.has(ch)) return false       // not an available tension either
      }
      return true
    })
  }

  if (cattChromas.size > 0) {
    results = results.filter(c => {
      const harmonic = getHarmonicChromas(c.root, c.quality)
      for (const ch of cattChromas) {
        if (!harmonic.has(ch)) return false
      }
      return true
    })
  }

  if (rootChromas.size > 0) {
    results = results.filter(c => {
      const rootChr = Note.chroma(noteToAscii(c.root))
      return rootChr != null && rootChromas.has(rootChr)
    })
  }

  if (freeText) {
    results = results.filter(c => textMatchesResult(c, freeText))
  }

  // Sort: score desc, degree asc, modeName for stability
  results.sort((a, b) =>
    b.score - a.score || a.degree - b.degree || a.modeName.localeCompare(b.modeName)
  )

  // Deduplicate by root+quality+bassNote — prefer result whose tonic matches chord context
  const byChord = new Map<string, SearchResult[]>()
  for (const r of results) {
    const k = `${r.root}|${r.quality}|${r.bassNote ?? ''}`
    const list = byChord.get(k) ?? []
    list.push(r)
    byChord.set(k, list)
  }
  const deduped: SearchResult[] = []
  for (const list of byChord.values()) {
    const matchChord = list.find(r => r.tonic === chordTonic)
    const matchBar = list.find(r => r.tonic === barTonic)
    const best = matchChord ?? matchBar ?? list[0]
    deduped.push(best)
  }
  deduped.sort((a, b) =>
    b.score - a.score || a.degree - b.degree || a.modeName.localeCompare(b.modeName)
  )

  // Non-diatonic V replacement: if a chord's tonic is not a primary tonic (bar/chord)
  // and it's dominant quality, replace its tonic with its natural resolution target
  for (const c of deduped) {
    if (c.tonic === barTonic || c.tonic === chordTonic) continue
    if (!IS_DOM.has(c.quality)) continue
    const rootCh = Note.chroma(noteToAscii(c.root))
    if (rootCh == null) continue
    const resolveChroma = (rootCh + 5) % 12
    c.tonic = chromatoNoteName(resolveChroma, c.tonic)
  }

  // Annotate roman numerals with secondary tonic qualifier ONLY for proper secondary functions:
  // V7/X (dom7 a fifth above tonic) or vii°/X (dim/halfdim is leading tone of tonic)
  const barTonicChroma = Note.chroma(noteToAscii(barTonic))
  if (barTonicChroma != null) {
    for (const c of deduped) {
      if (c.tonic === barTonic) continue
      const tonicChroma = Note.chroma(noteToAscii(c.tonic))
      const rootChroma = Note.chroma(noteToAscii(c.root))
      if (tonicChroma == null || rootChroma == null) continue
      const isSecDom = IS_DOM.has(c.quality) && (rootChroma - tonicChroma + 12) % 12 === 7
      const isSecDim = IS_DIM.has(c.quality) && (tonicChroma - rootChroma + 12) % 12 === 1
      if (!isSecDom && !isSecDim) continue
      const si = (tonicChroma - barTonicChroma + 12) % 12
      c.roman += '/' + NUMERAL_MAP[si][0]
    }
  }

  // Limit to 2 results per root+quality (root position counts toward the limit)
  const byRootQuality = new Map<string, number>()
  const capped = deduped.filter(r => {
    const k = `${r.root}|${r.quality}`
    const count = byRootQuality.get(k) ?? 0
    if (count >= 2) return false
    byRootQuality.set(k, count + 1)
    return true
  })

  return capped
}
