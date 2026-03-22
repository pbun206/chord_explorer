import { describe, it, expect } from 'vitest'
import { intervalsToSymbol, intervalsToSymbolFull } from './types.ts'
import { QUALITY_INTERVALS } from './chordData.ts'
import { ChordQuality } from './types.ts'
import type { IntervalName } from './types.ts'

const sym = (...names: IntervalName[]) => intervalsToSymbol(names)
const full = (...names: IntervalName[]) => intervalsToSymbolFull(names)

// ── Default intervals round-trip ─────────────────────────────────────────

describe('QUALITY_INTERVALS round-trip (intervalsToSymbolFull)', () => {
  const cases: [ChordQuality, string][] = [
    [ChordQuality.Power,      '5'],
    [ChordQuality.Major,      ''],
    [ChordQuality.Minor,      'm'],
    [ChordQuality.Diminished, 'dim'],
    [ChordQuality.Augmented,  'aug'],
    [ChordQuality.Dom7,       '7'],
    [ChordQuality.Maj7,       'maj7'],
    [ChordQuality.Min7,       'm7'],
    [ChordQuality.MinMaj7,    'mM7'],
    [ChordQuality.Dim7,       'dim7'],
    [ChordQuality.HalfDim7,   'ø7'],
    [ChordQuality.Sus2,       'sus2'],
    [ChordQuality.Sus4,       'sus4'],
    [ChordQuality.Dom7Sus2,   '7sus2'],
    [ChordQuality.Dom7Sus4,   '7sus4'],
    [ChordQuality.Maj7Sus4,   'maj7sus4'],
    [ChordQuality.Maj7Sus2,   'maj7sus2'],
    [ChordQuality.AugDom7,    'aug7'],
    [ChordQuality.AugMaj7,    'aug(maj7)'],
    [ChordQuality.DimMaj7,    'dim(maj7)'],
  ]

  for (const [quality, expected] of cases) {
    it(`${quality || 'Major'} → "${expected}"`, () => {
      const ivs = QUALITY_INTERVALS[quality]
      expect(full(...ivs)).toBe(expected)
    })
  }
})

// ── Triads ────────────────────────────────────────────────────────────────

describe('triads', () => {
  it('major', () => { expect(sym('root', '3', '5')).toBe('') })
  it('minor', () => { expect(sym('root', 'b3', '5')).toBe('m') })
  it('diminished', () => { expect(sym('root', 'b3', 'b5')).toBe('dim') })
  it('augmented (#5)', () => { expect(sym('root', '3', '#5')).toBe('aug') })
  it('augmented (b6, no p5)', () => { expect(sym('root', '3', 'b6')).toBe('aug') })
  it('power', () => { expect(sym('root', '5')).toBe('5') })
  it('sus2', () => { expect(sym('root', 'sus2', '5')).toBe('sus2') })
  it('sus4', () => { expect(sym('root', 'sus4', '5')).toBe('sus4') })
  it('b6 with p5 is NOT aug', () => { expect(sym('root', '3', '5', 'b6')).not.toBe('aug') })
})

// ── 7th chords ────────────────────────────────────────────────────────────

describe('7th chords', () => {
  it('dom7',    () => { expect(sym('root', '3', '5', 'b7')).toBe('7') })
  it('maj7',    () => { expect(sym('root', '3', '5', '7')).toBe('maj7') })
  it('min7',    () => { expect(sym('root', 'b3', '5', 'b7')).toBe('m7') })
  it('minmaj7', () => { expect(sym('root', 'b3', '5', '7')).toBe('mM7') })
  it('dim7',    () => { expect(sym('root', 'b3', 'b5', 'bb7')).toBe('dim7') })
  it('halfdim', () => { expect(sym('root', 'b3', 'b5', 'b7')).toBe('ø7') })
  it('dom7sus2',  () => { expect(sym('root', 'sus2', '5', 'b7')).toBe('7sus2') })
  it('dom7sus4',  () => { expect(sym('root', 'sus4', '5', 'b7')).toBe('7sus4') })
  it('maj7sus4',  () => { expect(sym('root', 'sus4', '5', '7')).toBe('maj7sus4') })
  it('maj7sus2',  () => { expect(sym('root', 'sus2', '5', '7')).toBe('maj7sus2') })
  it('aug7',      () => { expect(sym('root', '3', '#5', 'b7')).toBe('aug7') })
  it('aug(maj7)', () => { expect(sym('root', '3', '#5', '7')).toBe('aug(maj7)') })
  it('dim(maj7)', () => { expect(sym('root', 'b3', 'b5', '7')).toBe('dim(maj7)') })
})

// ── 6th chords ────────────────────────────────────────────────────────────

describe('6th chords (no 7th, no extensions)', () => {
  it('major 6',   () => { expect(sym('root', '3', '5', '6')).toBe('6') })
  it('minor 6',   () => { expect(sym('root', 'b3', '5', '6')).toBe('m6') })
  it('full-sym major 6', () => { expect(full('root', '3', '5', '6')).toBe('6') })
  it('full-sym minor 6', () => { expect(full('root', 'b3', '5', '6')).toBe('m6') })
})

describe('6/9 chords (6+9, no 7th, no other ext)', () => {
  it('major 6/9', () => { expect(sym('root', '3', '5', '6', '9')).toBe('6/9') })
  it('minor 6/9', () => { expect(sym('root', 'b3', '5', '6', '9')).toBe('m6/9') })
  it('full-sym major 6/9', () => { expect(full('root', '3', '5', '6', '9')).toBe('6/9') })
  it('full-sym minor 6/9', () => { expect(full('root', 'b3', '5', '6', '9')).toBe('m6/9') })
  // 6/9+11 is NOT 6/9 — has extra extension
  it('6+9+11 is NOT 6/9', () => { expect(full('root', '3', '5', '6', '9', '11')).not.toBe('6/9') })
  it('6+9+b13 is NOT 6/9', () => { expect(full('root', '3', '5', '6', '9', 'b13')).not.toBe('6/9') })
})

describe('6 in 7th chord context = 13', () => {
  it('dom7 + 6 → 7(13)',    () => { expect(sym('root', '3', '5', 'b7', '6')).toBe('7(13)') })
  it('maj7 + 6 → maj7(13)', () => { expect(sym('root', '3', '5', '7', '6')).toBe('maj7(13)') })
  it('full dom7 + 6 → 7(13)',    () => { expect(full('root', '3', '5', 'b7', '6')).toBe('7(13)') })
  it('full maj7 + 6 → maj7(13)', () => { expect(full('root', '3', '5', '7', '6')).toBe('maj7(13)') })
  it('dom7 + 6 + 9 + 11 = 13 umbrella', () => { expect(full('root', '3', '5', 'b7', '9', '11', '6')).toBe('13') })
})

// ── Extensions with 7th ───────────────────────────────────────────────────

describe('extensions with 7th (intervalsToSymbol simplified)', () => {
  it('dom9',    () => { expect(sym('root', '3', '5', 'b7', '9')).toBe('9') })
  it('maj9',    () => { expect(sym('root', '3', '5', '7', '9')).toBe('maj9') })
  it('min9',    () => { expect(sym('root', 'b3', '5', 'b7', '9')).toBe('m9') })
  it('dom11',   () => { expect(sym('root', '3', '5', 'b7', '9', '11')).toBe('11') })
  it('dom13',   () => { expect(sym('root', '3', '5', 'b7', '9', '11', '13')).toBe('13') })
  it('7b9',     () => { expect(sym('root', '3', '5', 'b7', 'b9')).toBe('7(b9)') })
  it('9#11',    () => { expect(sym('root', '3', '5', 'b7', '9', '#11')).toBe('9(#11)') })
  it('7b9b13',  () => { expect(sym('root', '3', '5', 'b7', 'b9', 'b13')).toBe('7(b9,b13)') })
  it('7#11',    () => { expect(sym('root', '3', '5', 'b7', '#11')).toBe('7(#11)') })
  it('7b13',    () => { expect(sym('root', '3', '5', 'b7', 'b13')).toBe('7(b13)') })
})

describe('extensions with 7th (intervalsToSymbolFull)', () => {
  it('dom9',    () => { expect(full('root', '3', '5', 'b7', '9')).toBe('9') })
  it('maj9',    () => { expect(full('root', '3', '5', '7', '9')).toBe('maj9') })
  it('min9',    () => { expect(full('root', 'b3', '5', 'b7', '9')).toBe('m9') })
  it('dom11',   () => { expect(full('root', '3', '5', 'b7', '9', '11')).toBe('11') })
  it('dom13',   () => { expect(full('root', '3', '5', 'b7', '9', '11', '13')).toBe('13') })
  it('dom13 without 9 → NOT 13 umbrella', () => {
    expect(full('root', '3', '5', 'b7', '11', '13')).not.toBe('13')
  })
  it('dom13 without 11 → NOT 13 umbrella', () => {
    expect(full('root', '3', '5', 'b7', '9', '13')).not.toBe('13')
  })
  it('7b9',     () => { expect(full('root', '3', '5', 'b7', 'b9')).toBe('7(b9)') })
  it('9#11',    () => { expect(full('root', '3', '5', 'b7', '9', '#11')).toBe('9(#11)') })
  it('7b9b13',  () => { expect(full('root', '3', '5', 'b7', 'b9', 'b13')).toBe('7(b9,b13)') })
  it('7#11',    () => { expect(full('root', '3', '5', 'b7', '#11')).toBe('7(#11)') })
  it('7b13',    () => { expect(full('root', '3', '5', 'b7', 'b13')).toBe('7(b13)') })
  it('13+b9',   () => { expect(full('root', '3', '5', 'b7', '9', '11', '13', 'b9')).toBe('13(b9)') })
  it('13+#11',  () => { expect(full('root', '3', '5', 'b7', '9', '11', '13', '#11')).toBe('13(#11)') })
})

// ── Extensions without 7th ────────────────────────────────────────────────

describe('extensions without 7th', () => {
  it('add9 → simplified drops it', () => { expect(sym('root', '3', '5', '9')).toBe('') })
  it('add9 → full shows add9',      () => { expect(full('root', '3', '5', '9')).toBe('add9') })
  it('add#11 → full',               () => { expect(full('root', '3', '5', '#11')).toBe('add#11') })
  it('add6+b9 → full includes 6',   () => { expect(full('root', '3', '5', '6', 'b9')).toBe('(add6,addb9)') })
  it('b13 without 7th → addb6 not addb13', () => { expect(full('root', '3', '5', 'b13')).toBe('addb6') })
  it('b13+6 without 7th → add6,addb6',     () => { expect(full('root', '3', '5', '6', 'b13')).toBe('(add6,addb6)') })
  it('add6+9 (not 6/9 has b9) — unique', () => {
    expect(full('root', '3', '5', '6', 'b9')).not.toBe('6/9')
  })
})

// ── b6 vs b13 ────────────────────────────────────────────────────────────

describe('b6 interval (enharmonic context)', () => {
  it('b6 without p5 acts as #5 (aug)', () => {
    expect(full('root', '3', 'b6')).toBe('aug')
  })
  it('b6 with p5 is a flat-13 extension', () => {
    // Should NOT be aug — p5 is present so b6 is an extension
    const result = full('root', '3', '5', 'b6')
    expect(result).not.toBe('aug')
    expect(result).not.toBe('')
  })
  it('b6 with 7th and p5 → b13 in alteration list', () => {
    const result = full('root', '3', '5', 'b7', 'b6')
    expect(result).toContain('b13')
  })
})

// ── Uniqueness spot-checks ────────────────────────────────────────────────

describe('uniqueness: different interval sets produce different names', () => {
  it('dom7 vs dom7+6', () => {
    expect(full('root', '3', '5', 'b7')).not.toBe(full('root', '3', '5', 'b7', '6'))
  })
  it('dom7 vs dom9', () => {
    expect(full('root', '3', '5', 'b7')).not.toBe(full('root', '3', '5', 'b7', '9'))
  })
  it('dom9 vs dom9+#11', () => {
    expect(full('root', '3', '5', 'b7', '9')).not.toBe(full('root', '3', '5', 'b7', '9', '#11'))
  })
  it('dom13 vs dom13+b9', () => {
    expect(full('root', '3', '5', 'b7', '9', '11', '13'))
      .not.toBe(full('root', '3', '5', 'b7', '9', '11', '13', 'b9'))
  })
  it('6/9 vs 6/9+11', () => {
    expect(full('root', '3', '5', '6', '9')).not.toBe(full('root', '3', '5', '6', '9', '11'))
  })
  it('aug vs aug7', () => {
    expect(full('root', '3', '#5')).not.toBe(full('root', '3', '#5', 'b7'))
  })
  it('dim vs dim7', () => {
    expect(full('root', 'b3', 'b5')).not.toBe(full('root', 'b3', 'b5', 'bb7'))
  })
  it('dim7 vs halfdim', () => {
    expect(full('root', 'b3', 'b5', 'bb7')).not.toBe(full('root', 'b3', 'b5', 'b7'))
  })
  it('aug7 vs aug(maj7)', () => {
    expect(full('root', '3', '#5', 'b7')).not.toBe(full('root', '3', '#5', '7'))
  })
})

// ── Dropped 5th ───────────────────────────────────────────────────────────

describe('dropped 5th', () => {
  it('dom7 no5', () => { expect(sym('root', '3', 'b7')).toBe('7') })
  it('maj7 no5', () => { expect(sym('root', '3', '7')).toBe('maj7') })
  it('min7 no5', () => { expect(sym('root', 'b3', 'b7')).toBe('m7') })
  it('maj no5',  () => { expect(sym('root', '3')).toBe('') })
})
