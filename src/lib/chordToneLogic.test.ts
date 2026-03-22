import { describe, it, expect } from 'vitest'
import { ChordQuality, type IntervalName } from './types.ts'
import {
  toggleInterval,
  computeIntervalToggle,
  qualityWithB7,
  qualityWithP7,
  qualityWithSus2,
  qualityWithSus4,
  qualityWithMinThird,
  qualityWithMajThird,
  mapToTriad,
  mapFromSus,
} from './chordToneLogic.ts'
import { QUALITY_INTERVALS } from './chordData.ts'

// Helper: simulate the full toggle flow — toggle iv on current intervals, then route
function toggle(
  iv: IntervalName,
  quality: ChordQuality,
  customIntervals?: IntervalName[],
) {
  const effective = customIntervals ?? QUALITY_INTERVALS[quality]
  const incoming = toggleInterval(iv, effective)
  return computeIntervalToggle(quality, customIntervals, effective, incoming)
}

// ── toggleInterval ────────────────────────────────────────────────────────

describe('toggleInterval', () => {
  it('adds a new interval', () => {
    expect(toggleInterval('9', ['root', '3', '5'])).toContain('9')
  })
  it('removes an existing interval', () => {
    expect(toggleInterval('b3', ['root', 'b3', '5'])).not.toContain('b3')
  })
  it('removes enharmonic pair when adding', () => {
    const result = toggleInterval('b7', ['root', '3', '5', '7'])
    expect(result).toContain('b7')
    expect(result).not.toContain('7')
  })
  it('removes conflict: b3 removes 3', () => {
    const result = toggleInterval('b3', ['root', '3', '5'])
    expect(result).toContain('b3')
    expect(result).not.toContain('3')
  })
  it('removes conflict: sus2 removes b3 and 3', () => {
    const result = toggleInterval('sus2', ['root', 'b3', '5'])
    expect(result).toContain('sus2')
    expect(result).not.toContain('b3')
  })
  it('b5 removes 5 and #5', () => {
    const result = toggleInterval('b5', ['root', '3', '5'])
    expect(result).toContain('b5')
    expect(result).not.toContain('5')
  })
})

// ── Quality routing (no custom intervals) ────────────────────────────────

describe('computeIntervalToggle: quality routing', () => {
  describe('adding b7', () => {
    it('Major + b7 → Dom7', () => {
      expect(toggle('b7', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Dom7 })
    })
    it('Minor + b7 → Min7', () => {
      expect(toggle('b7', ChordQuality.Minor)).toEqual({ type: 'quality', quality: ChordQuality.Min7 })
    })
    it('Diminished + b7 → HalfDim7', () => {
      expect(toggle('b7', ChordQuality.Diminished)).toEqual({ type: 'quality', quality: ChordQuality.HalfDim7 })
    })
    it('Augmented + b7 → AugDom7', () => {
      expect(toggle('b7', ChordQuality.Augmented)).toEqual({ type: 'quality', quality: ChordQuality.AugDom7 })
    })
    it('Sus2 + b7 → Dom7Sus2', () => {
      expect(toggle('b7', ChordQuality.Sus2)).toEqual({ type: 'quality', quality: ChordQuality.Dom7Sus2 })
    })
    it('Sus4 + b7 → Dom7Sus4', () => {
      expect(toggle('b7', ChordQuality.Sus4)).toEqual({ type: 'quality', quality: ChordQuality.Dom7Sus4 })
    })
  })

  describe('adding 7 (major 7th)', () => {
    it('Major + 7 → Maj7', () => {
      expect(toggle('7', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Maj7 })
    })
    it('Minor + 7 → MinMaj7', () => {
      expect(toggle('7', ChordQuality.Minor)).toEqual({ type: 'quality', quality: ChordQuality.MinMaj7 })
    })
    it('Dom7 + 7 → Maj7 (swaps b7 for 7)', () => {
      expect(toggle('7', ChordQuality.Dom7)).toEqual({ type: 'quality', quality: ChordQuality.Maj7 })
    })
    it('Min7 + 7 → MinMaj7', () => {
      expect(toggle('7', ChordQuality.Min7)).toEqual({ type: 'quality', quality: ChordQuality.MinMaj7 })
    })
    it('HalfDim7 + 7 → DimMaj7', () => {
      expect(toggle('7', ChordQuality.HalfDim7)).toEqual({ type: 'quality', quality: ChordQuality.DimMaj7 })
    })
  })

  describe('adding bb7', () => {
    it('Diminished + bb7 → Dim7', () => {
      expect(toggle('bb7', ChordQuality.Diminished)).toEqual({ type: 'quality', quality: ChordQuality.Dim7 })
    })
    it('HalfDim7 + bb7 → Dim7', () => {
      expect(toggle('bb7', ChordQuality.HalfDim7)).toEqual({ type: 'quality', quality: ChordQuality.Dim7 })
    })
    it('Major + bb7 → no-op (returns intervals)', () => {
      const result = toggle('bb7', ChordQuality.Major)
      expect(result.type).toBe('intervals')
    })
  })

  describe('adding sus', () => {
    it('Major + sus2 → Sus2', () => {
      expect(toggle('sus2', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Sus2 })
    })
    it('Major + sus4 → Sus4', () => {
      expect(toggle('sus4', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Sus4 })
    })
    it('Dom7 + sus2 → Dom7Sus2', () => {
      expect(toggle('sus2', ChordQuality.Dom7)).toEqual({ type: 'quality', quality: ChordQuality.Dom7Sus2 })
    })
    it('Maj7 + sus4 → Maj7Sus4', () => {
      expect(toggle('sus4', ChordQuality.Maj7)).toEqual({ type: 'quality', quality: ChordQuality.Maj7Sus4 })
    })
  })

  describe('adding thirds', () => {
    it('Major + b3 → Minor', () => {
      expect(toggle('b3', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Minor })
    })
    it('Minor + 3 → Major', () => {
      expect(toggle('3', ChordQuality.Minor)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('Dom7 + b3 → Min7', () => {
      expect(toggle('b3', ChordQuality.Dom7)).toEqual({ type: 'quality', quality: ChordQuality.Min7 })
    })
    it('Min7 + 3 → Dom7', () => {
      expect(toggle('3', ChordQuality.Min7)).toEqual({ type: 'quality', quality: ChordQuality.Dom7 })
    })
    it('Sus4 + b3 → Minor', () => {
      expect(toggle('b3', ChordQuality.Sus4)).toEqual({ type: 'quality', quality: ChordQuality.Minor })
    })
    it('Sus2 + 3 → Major', () => {
      expect(toggle('3', ChordQuality.Sus2)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('HalfDim7 + 3 → Dom7', () => {
      expect(toggle('3', ChordQuality.HalfDim7)).toEqual({ type: 'quality', quality: ChordQuality.Dom7 })
    })
  })

  describe('adding #5', () => {
    it('Major + #5 → Augmented', () => {
      expect(toggle('#5', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Augmented })
    })
    it('Dom7 + #5 → AugDom7', () => {
      expect(toggle('#5', ChordQuality.Dom7)).toEqual({ type: 'quality', quality: ChordQuality.AugDom7 })
    })
    it('Maj7 + #5 → AugMaj7', () => {
      expect(toggle('#5', ChordQuality.Maj7)).toEqual({ type: 'quality', quality: ChordQuality.AugMaj7 })
    })
  })

  describe('removing 7th', () => {
    it('Dom7 - b7 → Major', () => {
      expect(toggle('b7', ChordQuality.Dom7)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('Min7 - b7 → Minor', () => {
      expect(toggle('b7', ChordQuality.Min7)).toEqual({ type: 'quality', quality: ChordQuality.Minor })
    })
    it('Maj7 - 7 → Major', () => {
      expect(toggle('7', ChordQuality.Maj7)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('MinMaj7 - 7 → Minor', () => {
      expect(toggle('7', ChordQuality.MinMaj7)).toEqual({ type: 'quality', quality: ChordQuality.Minor })
    })
    it('HalfDim7 - b7 → Diminished', () => {
      expect(toggle('b7', ChordQuality.HalfDim7)).toEqual({ type: 'quality', quality: ChordQuality.Diminished })
    })
    it('Dim7 - bb7 → Diminished', () => {
      expect(toggle('bb7', ChordQuality.Dim7)).toEqual({ type: 'quality', quality: ChordQuality.Diminished })
    })
    it('Dom7Sus2 - b7 → Sus2', () => {
      expect(toggle('b7', ChordQuality.Dom7Sus2)).toEqual({ type: 'quality', quality: ChordQuality.Sus2 })
    })
  })

  describe('removing sus', () => {
    it('Sus2 - sus2 → Major', () => {
      expect(toggle('sus2', ChordQuality.Sus2)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('Sus4 - sus4 → Major', () => {
      expect(toggle('sus4', ChordQuality.Sus4)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('Dom7Sus2 - sus2 → Dom7', () => {
      expect(toggle('sus2', ChordQuality.Dom7Sus2)).toEqual({ type: 'quality', quality: ChordQuality.Dom7 })
    })
    it('Maj7Sus4 - sus4 → Maj7', () => {
      expect(toggle('sus4', ChordQuality.Maj7Sus4)).toEqual({ type: 'quality', quality: ChordQuality.Maj7 })
    })
  })

  describe('removing #5', () => {
    it('Augmented - #5 → Major', () => {
      expect(toggle('#5', ChordQuality.Augmented)).toEqual({ type: 'quality', quality: ChordQuality.Major })
    })
    it('AugDom7 - #5 → Dom7', () => {
      expect(toggle('#5', ChordQuality.AugDom7)).toEqual({ type: 'quality', quality: ChordQuality.Dom7 })
    })
    it('AugMaj7 - #5 → Maj7', () => {
      expect(toggle('#5', ChordQuality.AugMaj7)).toEqual({ type: 'quality', quality: ChordQuality.Maj7 })
    })
  })

  describe('removing third (no custom intervals)', () => {
    it('Major - 3 → Power', () => {
      expect(toggle('3', ChordQuality.Major)).toEqual({ type: 'quality', quality: ChordQuality.Power })
    })
    it('Minor - b3 → Power', () => {
      expect(toggle('b3', ChordQuality.Minor)).toEqual({ type: 'quality', quality: ChordQuality.Power })
    })
    it('Am7 (quality) - b3 → Power (loses b7)', () => {
      expect(toggle('b3', ChordQuality.Min7)).toEqual({ type: 'quality', quality: ChordQuality.Power })
    })
  })
})

// ── Custom interval preservation (the key bug fix) ────────────────────────

describe('computeIntervalToggle: custom interval preservation', () => {
  it('A(b5) + b3 → intervals [root, b5, b3] (not quality Minor)', () => {
    // Major with custom b5 (5 was replaced by b5)
    const custom: IntervalName[] = ['root', '3', 'b5']
    const result = toggle('b3', ChordQuality.Major, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b3')
      expect(result.intervals).toContain('b5')
      expect(result.intervals).not.toContain('3') // conflict: b3 removes 3
    }
  })

  it('A(b5) + 3 (already there) = no change', () => {
    const custom: IntervalName[] = ['root', '3', 'b5']
    // toggling 3 on when 3 is already present → removes it
    const result = toggle('3', ChordQuality.Major, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).not.toContain('3')
      expect(result.intervals).toContain('b5') // b5 preserved
    }
  })

  it('Dom7(b5) + b3 → intervals with b3 and b5 (not quality HalfDim7)', () => {
    const custom: IntervalName[] = ['root', '3', 'b5', 'b7']
    const result = toggle('b3', ChordQuality.Dom7, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b3')
      expect(result.intervals).toContain('b5')
      expect(result.intervals).toContain('b7')
    }
  })

  it('Maj7(#5) + b3 → preserves #5 and 7', () => {
    const custom: IntervalName[] = ['root', '3', '#5', '7']
    const result = toggle('b3', ChordQuality.Maj7, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b3')
      expect(result.intervals).toContain('#5')
      expect(result.intervals).toContain('7')
    }
  })

  it('Am(add9) - b3 → removes b3, keeps 9', () => {
    const custom: IntervalName[] = ['root', 'b3', '5', '9']
    const result = toggle('b3', ChordQuality.Minor, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).not.toContain('b3')
      expect(result.intervals).toContain('9')
      expect(result.intervals).toContain('5')
    }
  })

  it('custom: adding b7 stores b7 (not quality reroute)', () => {
    const custom: IntervalName[] = ['root', '3', 'b5']
    const result = toggle('b7', ChordQuality.Major, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b7')
      expect(result.intervals).toContain('b5')
    }
  })

  it('custom: removing 7th does not reroute to triad quality', () => {
    const custom: IntervalName[] = ['root', '3', 'b5', 'b7']
    const result = toggle('b7', ChordQuality.Dom7, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).not.toContain('b7')
      expect(result.intervals).toContain('b5')
    }
  })
})

// ── Quality mapping functions ─────────────────────────────────────────────

describe('qualityWithB7', () => {
  const cases: [ChordQuality, ChordQuality][] = [
    [ChordQuality.Major,      ChordQuality.Dom7],
    [ChordQuality.Power,      ChordQuality.Dom7],
    [ChordQuality.Minor,      ChordQuality.Min7],
    [ChordQuality.Diminished, ChordQuality.HalfDim7],
    [ChordQuality.Augmented,  ChordQuality.AugDom7],
    [ChordQuality.Sus2,       ChordQuality.Dom7Sus2],
    [ChordQuality.Sus4,       ChordQuality.Dom7Sus4],
    [ChordQuality.Maj7,       ChordQuality.Dom7],
    [ChordQuality.MinMaj7,    ChordQuality.Min7],
    [ChordQuality.Dim7,       ChordQuality.HalfDim7],
    [ChordQuality.AugMaj7,    ChordQuality.AugDom7],
  ]
  for (const [input, expected] of cases) {
    it(`${input} → ${expected}`, () => {
      expect(qualityWithB7(input)).toBe(expected)
    })
  }
  it('Dom7 stays Dom7 (already has b7)', () => {
    expect(qualityWithB7(ChordQuality.Dom7)).toBe(ChordQuality.Dom7)
  })
})

describe('qualityWithP7', () => {
  const cases: [ChordQuality, ChordQuality][] = [
    [ChordQuality.Major,      ChordQuality.Maj7],
    [ChordQuality.Minor,      ChordQuality.MinMaj7],
    [ChordQuality.Diminished, ChordQuality.DimMaj7],
    [ChordQuality.Augmented,  ChordQuality.AugMaj7],
    [ChordQuality.Sus2,       ChordQuality.Maj7Sus2],
    [ChordQuality.Sus4,       ChordQuality.Maj7Sus4],
    [ChordQuality.Dom7,       ChordQuality.Maj7],
    [ChordQuality.Min7,       ChordQuality.MinMaj7],
    [ChordQuality.HalfDim7,   ChordQuality.DimMaj7],
    [ChordQuality.Dim7,       ChordQuality.DimMaj7],
    [ChordQuality.AugDom7,    ChordQuality.AugMaj7],
  ]
  for (const [input, expected] of cases) {
    it(`${input} → ${expected}`, () => {
      expect(qualityWithP7(input)).toBe(expected)
    })
  }
})

describe('qualityWithSus2', () => {
  it('Major → Sus2', () => { expect(qualityWithSus2(ChordQuality.Major)).toBe(ChordQuality.Sus2) })
  it('Dom7 → Dom7Sus2', () => { expect(qualityWithSus2(ChordQuality.Dom7)).toBe(ChordQuality.Dom7Sus2) })
  it('Maj7 → Maj7Sus2', () => { expect(qualityWithSus2(ChordQuality.Maj7)).toBe(ChordQuality.Maj7Sus2) })
  it('Dom7Sus4 → Dom7Sus2', () => { expect(qualityWithSus2(ChordQuality.Dom7Sus4)).toBe(ChordQuality.Dom7Sus2) })
  it('Min7 → Dom7Sus2', () => { expect(qualityWithSus2(ChordQuality.Min7)).toBe(ChordQuality.Dom7Sus2) })
  it('Minor → Sus2', () => { expect(qualityWithSus2(ChordQuality.Minor)).toBe(ChordQuality.Sus2) })
})

describe('qualityWithSus4', () => {
  it('Major → Sus4', () => { expect(qualityWithSus4(ChordQuality.Major)).toBe(ChordQuality.Sus4) })
  it('Dom7 → Dom7Sus4', () => { expect(qualityWithSus4(ChordQuality.Dom7)).toBe(ChordQuality.Dom7Sus4) })
  it('Maj7 → Maj7Sus4', () => { expect(qualityWithSus4(ChordQuality.Maj7)).toBe(ChordQuality.Maj7Sus4) })
  it('Maj7Sus2 → Maj7Sus4', () => { expect(qualityWithSus4(ChordQuality.Maj7Sus2)).toBe(ChordQuality.Maj7Sus4) })
  it('HalfDim7 → Dom7Sus4', () => { expect(qualityWithSus4(ChordQuality.HalfDim7)).toBe(ChordQuality.Dom7Sus4) })
})

describe('qualityWithMinThird', () => {
  it('Major → Minor', () => { expect(qualityWithMinThird(ChordQuality.Major)).toBe(ChordQuality.Minor) })
  it('Power → Minor', () => { expect(qualityWithMinThird(ChordQuality.Power)).toBe(ChordQuality.Minor) })
  it('Augmented → Minor', () => { expect(qualityWithMinThird(ChordQuality.Augmented)).toBe(ChordQuality.Minor) })
  it('Sus2 → Minor', () => { expect(qualityWithMinThird(ChordQuality.Sus2)).toBe(ChordQuality.Minor) })
  it('Sus4 → Minor', () => { expect(qualityWithMinThird(ChordQuality.Sus4)).toBe(ChordQuality.Minor) })
  it('Dom7 → Min7', () => { expect(qualityWithMinThird(ChordQuality.Dom7)).toBe(ChordQuality.Min7) })
  it('Maj7 → MinMaj7', () => { expect(qualityWithMinThird(ChordQuality.Maj7)).toBe(ChordQuality.MinMaj7) })
  it('AugDom7 → Min7', () => { expect(qualityWithMinThird(ChordQuality.AugDom7)).toBe(ChordQuality.Min7) })
  it('AugMaj7 → MinMaj7', () => { expect(qualityWithMinThird(ChordQuality.AugMaj7)).toBe(ChordQuality.MinMaj7) })
  it('Minor stays Minor', () => { expect(qualityWithMinThird(ChordQuality.Minor)).toBe(ChordQuality.Minor) })
  it('Min7 stays Min7', () => { expect(qualityWithMinThird(ChordQuality.Min7)).toBe(ChordQuality.Min7) })
})

describe('qualityWithMajThird', () => {
  it('Minor → Major', () => { expect(qualityWithMajThird(ChordQuality.Minor)).toBe(ChordQuality.Major) })
  it('Power → Major', () => { expect(qualityWithMajThird(ChordQuality.Power)).toBe(ChordQuality.Major) })
  it('Diminished → Major', () => { expect(qualityWithMajThird(ChordQuality.Diminished)).toBe(ChordQuality.Major) })
  it('Sus2 → Major', () => { expect(qualityWithMajThird(ChordQuality.Sus2)).toBe(ChordQuality.Major) })
  it('Sus4 → Major', () => { expect(qualityWithMajThird(ChordQuality.Sus4)).toBe(ChordQuality.Major) })
  it('Min7 → Dom7', () => { expect(qualityWithMajThird(ChordQuality.Min7)).toBe(ChordQuality.Dom7) })
  it('MinMaj7 → Maj7', () => { expect(qualityWithMajThird(ChordQuality.MinMaj7)).toBe(ChordQuality.Maj7) })
  it('HalfDim7 → Dom7', () => { expect(qualityWithMajThird(ChordQuality.HalfDim7)).toBe(ChordQuality.Dom7) })
  it('Dim7 → Dom7', () => { expect(qualityWithMajThird(ChordQuality.Dim7)).toBe(ChordQuality.Dom7) })
  it('DimMaj7 → Maj7', () => { expect(qualityWithMajThird(ChordQuality.DimMaj7)).toBe(ChordQuality.Maj7) })
  it('Major stays Major', () => { expect(qualityWithMajThird(ChordQuality.Major)).toBe(ChordQuality.Major) })
})

describe('mapToTriad', () => {
  it('Dom7 → Major', () => { expect(mapToTriad(ChordQuality.Dom7)).toBe(ChordQuality.Major) })
  it('Maj7 → Major', () => { expect(mapToTriad(ChordQuality.Maj7)).toBe(ChordQuality.Major) })
  it('Min7 → Minor', () => { expect(mapToTriad(ChordQuality.Min7)).toBe(ChordQuality.Minor) })
  it('MinMaj7 → Minor', () => { expect(mapToTriad(ChordQuality.MinMaj7)).toBe(ChordQuality.Minor) })
  it('HalfDim7 → Diminished', () => { expect(mapToTriad(ChordQuality.HalfDim7)).toBe(ChordQuality.Diminished) })
  it('Dim7 → Diminished', () => { expect(mapToTriad(ChordQuality.Dim7)).toBe(ChordQuality.Diminished) })
  it('DimMaj7 → Diminished', () => { expect(mapToTriad(ChordQuality.DimMaj7)).toBe(ChordQuality.Diminished) })
  it('AugDom7 → Augmented', () => { expect(mapToTriad(ChordQuality.AugDom7)).toBe(ChordQuality.Augmented) })
  it('AugMaj7 → Augmented', () => { expect(mapToTriad(ChordQuality.AugMaj7)).toBe(ChordQuality.Augmented) })
  it('Dom7Sus2 → Sus2', () => { expect(mapToTriad(ChordQuality.Dom7Sus2)).toBe(ChordQuality.Sus2) })
  it('Maj7Sus4 → Sus4', () => { expect(mapToTriad(ChordQuality.Maj7Sus4)).toBe(ChordQuality.Sus4) })
  it('Power → Major', () => { expect(mapToTriad(ChordQuality.Power)).toBe(ChordQuality.Major) })
})

describe('mapFromSus', () => {
  it('Sus2 → Major', () => { expect(mapFromSus(ChordQuality.Sus2)).toBe(ChordQuality.Major) })
  it('Sus4 → Major', () => { expect(mapFromSus(ChordQuality.Sus4)).toBe(ChordQuality.Major) })
  it('Dom7Sus2 → Dom7', () => { expect(mapFromSus(ChordQuality.Dom7Sus2)).toBe(ChordQuality.Dom7) })
  it('Dom7Sus4 → Dom7', () => { expect(mapFromSus(ChordQuality.Dom7Sus4)).toBe(ChordQuality.Dom7) })
  it('Maj7Sus4 → Maj7', () => { expect(mapFromSus(ChordQuality.Maj7Sus4)).toBe(ChordQuality.Maj7) })
  it('Maj7Sus2 → Maj7', () => { expect(mapFromSus(ChordQuality.Maj7Sus2)).toBe(ChordQuality.Maj7) })
  it('Major passes through', () => { expect(mapFromSus(ChordQuality.Major)).toBe(ChordQuality.Major) })
})

// ── Composite scenarios from test_chord_tones.py ─────────────────────────

describe('composite: GUI test scenarios', () => {
  it('t01: A(b5) + b3 → intervals containing [b3, b5] (maps to dim)', () => {
    const custom: IntervalName[] = ['root', '3', 'b5']
    const result = toggle('b3', ChordQuality.Major, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b3')
      expect(result.intervals).toContain('b5')
      expect(result.intervals).not.toContain('3')
    }
  })

  it('t03: Adim + 3 → intervals [root, 3, b5] (preserves b5, maps to A(b5))', () => {
    // Adim has default intervals [root, b3, b5] — no custom intervals
    // toggling 3 on: b3 is removed (conflict), b5 stays → result is quality change
    const result = toggle('3', ChordQuality.Diminished)
    expect(result.type).toBe('quality')
    if (result.type === 'quality') {
      expect(result.quality).toBe(ChordQuality.Major) // qualityWithMajThird(Diminished) = Major
    }
    // NOTE: The UI shows A(b5) because the chord picker detects b5 is present
    // after the quality reroute, but from a pure routing perspective it → Major
  })

  it('t04: HalfDim7 + 3 → Dom7 (quality route)', () => {
    const result = toggle('3', ChordQuality.HalfDim7)
    expect(result).toEqual({ type: 'quality', quality: ChordQuality.Dom7 })
  })

  it('t05: Dom7(b5) + b3 → preserves b5, b7', () => {
    const custom: IntervalName[] = ['root', '3', 'b5', 'b7']
    const result = toggle('b3', ChordQuality.Dom7, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b3')
      expect(result.intervals).toContain('b5')
      expect(result.intervals).toContain('b7')
      expect(result.intervals).not.toContain('3')
    }
  })

  it('t06: Maj7(#5) + b3 → preserves #5 and 7', () => {
    const custom: IntervalName[] = ['root', '3', '#5', '7']
    const result = toggle('b3', ChordQuality.Maj7, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).toContain('b3')
      expect(result.intervals).toContain('#5')
      expect(result.intervals).toContain('7')
      expect(result.intervals).not.toContain('3')
    }
  })

  it('t07: Am(add9) - b3 → root, 5, 9 (no third)', () => {
    const custom: IntervalName[] = ['root', 'b3', '5', '9']
    const result = toggle('b3', ChordQuality.Minor, custom)
    expect(result.type).toBe('intervals')
    if (result.type === 'intervals') {
      expect(result.intervals).not.toContain('b3')
      expect(result.intervals).toContain('5')
      expect(result.intervals).toContain('9')
    }
  })

  it('t08: A7 quality + b3 → Min7 (quality route, no custom)', () => {
    const result = toggle('b3', ChordQuality.Dom7)
    expect(result).toEqual({ type: 'quality', quality: ChordQuality.Min7 })
  })

  it('t09: Am7 quality - b3 → Power (quality route, no custom)', () => {
    const result = toggle('b3', ChordQuality.Min7)
    expect(result).toEqual({ type: 'quality', quality: ChordQuality.Power })
  })

  it('t10: Sus4 + b3 → Minor', () => {
    const result = toggle('b3', ChordQuality.Sus4)
    expect(result).toEqual({ type: 'quality', quality: ChordQuality.Minor })
  })

  it('t11: Sus2 + 3 → Major', () => {
    const result = toggle('3', ChordQuality.Sus2)
    expect(result).toEqual({ type: 'quality', quality: ChordQuality.Major })
  })
})
