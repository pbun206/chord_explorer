import { ChordQuality, type IntervalName } from './types.ts'

// ── Chord tone intervals ──────────────────────────────────────────────────

export const CHORD_TONE_INTERVALS: Record<ChordQuality, number[]> = {
  [ChordQuality.Placeholder]: [],
  [ChordQuality.Power]:      [0, 7],
  [ChordQuality.Tritone]:    [0, 6],
  [ChordQuality.Major]:      [0, 4, 7],
  [ChordQuality.Minor]:      [0, 3, 7],
  [ChordQuality.Diminished]: [0, 3, 6],
  [ChordQuality.Augmented]:  [0, 4, 8],
  [ChordQuality.Dom7]:       [0, 4, 7, 10],
  [ChordQuality.Maj7]:       [0, 4, 7, 11],
  [ChordQuality.Min7]:       [0, 3, 7, 10],
  [ChordQuality.MinMaj7]:    [0, 3, 7, 11],
  [ChordQuality.Dim7]:       [0, 3, 6, 9],
  [ChordQuality.HalfDim7]:   [0, 3, 6, 10],
  [ChordQuality.Sus2]:       [0, 2, 7],
  [ChordQuality.Sus4]:       [0, 5, 7],
  [ChordQuality.Dom7Sus2]:   [0, 2, 7, 10],
  [ChordQuality.Dom7Sus4]:   [0, 5, 7, 10],
  [ChordQuality.Maj7Sus4]:   [0, 5, 7, 11],
  [ChordQuality.Maj7Sus2]:   [0, 2, 7, 11],
  [ChordQuality.AugDom7]:    [0, 4, 8, 10],
  [ChordQuality.AugMaj7]:    [0, 4, 8, 11],
  [ChordQuality.DimMaj7]:    [0, 3, 6, 11],
}

// ── Roman numeral lookup ──────────────────────────────────────────────────

export const NUMERAL_MAP: [string, string][] = [
  ['I', 'i'], ['♭II', '♭ii'], ['II', 'ii'], ['♭III', '♭iii'],
  ['III', 'iii'], ['IV', 'iv'], ['♭V', '♭v'],
  ['V', 'v'], ['♭VI', '♭vi'], ['VI', 'vi'],
  ['♭VII', '♭vii'], ['VII', 'vii'],
]

// ── Quality metadata ──────────────────────────────────────────────────────

export const QUALITY_IS_UPPER: Record<ChordQuality, boolean> = {
  [ChordQuality.Placeholder]: true,
  [ChordQuality.Power]: true, [ChordQuality.Tritone]: true, [ChordQuality.Major]: true,
  [ChordQuality.Minor]: false, [ChordQuality.Diminished]: false, [ChordQuality.Augmented]: true,
  [ChordQuality.Dom7]: true, [ChordQuality.Maj7]: true, [ChordQuality.Min7]: false,
  [ChordQuality.MinMaj7]: false, [ChordQuality.Dim7]: false, [ChordQuality.HalfDim7]: false,
  [ChordQuality.Sus2]: true, [ChordQuality.Sus4]: true,
  [ChordQuality.Dom7Sus2]: true, [ChordQuality.Dom7Sus4]: true, [ChordQuality.Maj7Sus4]: true,
  [ChordQuality.Maj7Sus2]: true,
  [ChordQuality.AugDom7]: true, [ChordQuality.AugMaj7]: true, [ChordQuality.DimMaj7]: false,
}

export const QUALITY_SYMBOLS: Partial<Record<ChordQuality, string>> = {
  [ChordQuality.Diminished]: '°', [ChordQuality.Augmented]: '⁺',
  [ChordQuality.Maj7]: '△⁷', [ChordQuality.Dom7]: '⁷', [ChordQuality.Min7]: '⁷',
  [ChordQuality.MinMaj7]: '△⁷', [ChordQuality.Dim7]: '°⁷', [ChordQuality.HalfDim7]: 'ø⁷',
  [ChordQuality.Sus2]: 'sus2', [ChordQuality.Sus4]: 'sus4',
  [ChordQuality.Dom7Sus2]: '⁷sus2', [ChordQuality.Dom7Sus4]: '⁷sus4',
  [ChordQuality.Power]: '⁵', [ChordQuality.Tritone]: '♭⁵',
  [ChordQuality.Maj7Sus4]: '△⁷sus4',
  [ChordQuality.Maj7Sus2]: '△⁷sus2',
  [ChordQuality.AugDom7]: '⁺⁷', [ChordQuality.AugMaj7]: '⁺△⁷', [ChordQuality.DimMaj7]: '°△⁷',
}

// ── Harmonic function ─────────────────────────────────────────────────────

export type HarmonicFunction = 'tonic' | 'subdominant' | 'dominant'

export function harmonicFunctionOf(interval: number, quality: ChordQuality): HarmonicFunction {
  if (quality === ChordQuality.Dim7) return 'dominant'
  if ([0, 3, 6, 9].includes(interval)) return 'tonic'
  if ([7, 4, 10, 1].includes(interval)) return 'dominant'
  if ([5, 2, 8, 11].includes(interval)) return 'subdominant'
  return 'tonic'
}

export const HARMONIC_FUNCTION_COLORS: Record<HarmonicFunction, string> = {
  tonic:       '#508829',
  dominant:    '#c74240',
  subdominant: '#556ece',
}

// ── Circle of fifths helpers ──────────────────────────────────────────────

export const FIFTHS_CHROMAS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]
export const FIFTHS_SHARP_NAMES      = ['C', 'G', 'D', 'A', 'E', 'B',  'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F']
export const FIFTHS_FLAT_NAMES       = ['C', 'G', 'D', 'A', 'E', 'B',  'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F']
/** Used for tonics with actual flats (Bb, Eb, Ab, Db, Gb, Cb): shows C♭ instead of B at position 5. */
export const FIFTHS_DEEP_FLAT_NAMES  = ['C', 'G', 'D', 'A', 'E', 'C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F']

/** Chromatic sharp/flat name tables (indexed 0–11 by pitch class).
 *  CHROMA_FLAT_NAMES uses the "extended flat" spellings (F♭, C♭) so that
 *  the circle-of-fifths tritone split works for flat tonics (e.g. E/F♭ for B♭, B/C♭ for F). */
export const CHROMA_SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E',  'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const CHROMA_FLAT_NAMES  = ['C', 'D♭', 'D', 'E♭', 'F♭', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'C♭']

// ── Interval data ────────────────────────────────────────────────────────

/** Semitone value for each named interval. */
export const INTERVAL_SEMITONES: Record<IntervalName, number> = {
  'root': 0, 'b3': 3, '3': 4, 'b5': 6, '5': 7, '#5': 8, 'b6': 8,
  '6': 9, 'bb7': 9, 'b7': 10, '7': 11,
  'b9': 13, '9': 14, '11': 17, '#11': 18, 'b13': 20, '13': 21,
  'sus2': 2, 'sus4': 5,
}

/** Default interval names for each chord quality (starting state for the extension row). */
export const QUALITY_INTERVALS: Record<ChordQuality, IntervalName[]> = {
  [ChordQuality.Placeholder]: [],
  [ChordQuality.Power]:      ['root', '5'],
  [ChordQuality.Tritone]:    ['root', 'b5'],
  [ChordQuality.Major]:      ['root', '3', '5'],
  [ChordQuality.Minor]:      ['root', 'b3', '5'],
  [ChordQuality.Diminished]: ['root', 'b3', 'b5'],
  [ChordQuality.Augmented]:  ['root', '3', '#5'],
  [ChordQuality.Dom7]:       ['root', '3', '5', 'b7'],
  [ChordQuality.Maj7]:       ['root', '3', '5', '7'],
  [ChordQuality.Min7]:       ['root', 'b3', '5', 'b7'],
  [ChordQuality.MinMaj7]:    ['root', 'b3', '5', '7'],
  [ChordQuality.Dim7]:       ['root', 'b3', 'b5', 'bb7'],
  [ChordQuality.HalfDim7]:   ['root', 'b3', 'b5', 'b7'],
  [ChordQuality.Sus2]:       ['root', 'sus2', '5'],
  [ChordQuality.Sus4]:       ['root', 'sus4', '5'],
  [ChordQuality.Dom7Sus2]:   ['root', 'sus2', '5', 'b7'],
  [ChordQuality.Dom7Sus4]:   ['root', 'sus4', '5', 'b7'],
  [ChordQuality.Maj7Sus4]:   ['root', 'sus4', '5', '7'],
  [ChordQuality.Maj7Sus2]:   ['root', 'sus2', '5', '7'],
  [ChordQuality.AugDom7]:    ['root', '3', '#5', 'b7'],
  [ChordQuality.AugMaj7]:    ['root', '3', '#5', '7'],
  [ChordQuality.DimMaj7]:    ['root', 'b3', 'b5', '7'],
}

export function isFlatTonic(tonic: string): boolean {
  if (tonic.includes('♭')) return true
  if (tonic.includes('♯')) return false
  return tonic === 'C' || tonic === 'F'
}
