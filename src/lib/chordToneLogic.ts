/**
 * Pure chord-tone routing logic, extracted from ChordPicker for testability.
 * Given the current chord state and an interval toggle, returns either a
 * quality change or a new custom interval list.
 */
import { ChordQuality, type IntervalName } from './types.ts'

export type IntervalToggleResult =
  | { type: 'quality'; quality: ChordQuality }
  | { type: 'intervals'; intervals: IntervalName[] }

export const ENHARMONIC_PAIRS: Partial<Record<IntervalName, IntervalName>> = {
  '#5': 'b6', 'b6': '#5', 'b7': '7', '7': 'b7',
}

export const INTERVAL_CONFLICTS: Partial<Record<IntervalName, readonly IntervalName[]>> = {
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

export function toggleInterval(iv: IntervalName, current: IntervalName[]): IntervalName[] {
  if (current.includes(iv)) return current.filter(x => x !== iv)
  const pair = ENHARMONIC_PAIRS[iv]
  const conflicts = INTERVAL_CONFLICTS[iv]
  let filtered = current.filter(x => x !== pair)
  if (conflicts) filtered = filtered.filter(x => !conflicts.includes(x))
  return [...filtered, iv]
}

export function qualityWithB7(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Power:
    case ChordQuality.Major:      return ChordQuality.Dom7
    case ChordQuality.Minor:      return ChordQuality.Min7
    case ChordQuality.Diminished: return ChordQuality.HalfDim7
    case ChordQuality.Augmented:  return ChordQuality.AugDom7
    case ChordQuality.Sus2:       return ChordQuality.Dom7Sus2
    case ChordQuality.Sus4:       return ChordQuality.Dom7Sus4
    case ChordQuality.Maj7:       return ChordQuality.Dom7
    case ChordQuality.Maj7Sus4:   return ChordQuality.Dom7Sus4
    case ChordQuality.Maj7Sus2:   return ChordQuality.Dom7Sus2
    case ChordQuality.MinMaj7:    return ChordQuality.Min7
    case ChordQuality.Dim7:       return ChordQuality.HalfDim7
    case ChordQuality.AugMaj7:    return ChordQuality.AugDom7
    case ChordQuality.DimMaj7:    return ChordQuality.HalfDim7
    default:                      return q
  }
}

export function qualityWithP7(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Power:
    case ChordQuality.Major:      return ChordQuality.Maj7
    case ChordQuality.Diminished: return ChordQuality.DimMaj7
    case ChordQuality.Minor:      return ChordQuality.MinMaj7
    case ChordQuality.Sus4:       return ChordQuality.Maj7Sus4
    case ChordQuality.Sus2:       return ChordQuality.Maj7Sus2
    case ChordQuality.Augmented:  return ChordQuality.AugMaj7
    case ChordQuality.Dom7:       return ChordQuality.Maj7
    case ChordQuality.Dom7Sus2:   return ChordQuality.Maj7Sus2
    case ChordQuality.Dom7Sus4:   return ChordQuality.Maj7Sus4
    case ChordQuality.Min7:       return ChordQuality.MinMaj7
    case ChordQuality.HalfDim7:   return ChordQuality.DimMaj7
    case ChordQuality.Dim7:       return ChordQuality.DimMaj7
    case ChordQuality.AugDom7:    return ChordQuality.AugMaj7
    default:                      return q
  }
}

export function qualityWithSus2(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Dom7: case ChordQuality.Dom7Sus4:
    case ChordQuality.Min7: case ChordQuality.HalfDim7: return ChordQuality.Dom7Sus2
    case ChordQuality.Maj7: case ChordQuality.Maj7Sus4: return ChordQuality.Maj7Sus2
    default: return ChordQuality.Sus2
  }
}

export function qualityWithSus4(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Maj7: case ChordQuality.Maj7Sus2: case ChordQuality.Maj7Sus4: return ChordQuality.Maj7Sus4
    case ChordQuality.Dom7: case ChordQuality.Dom7Sus2:
    case ChordQuality.Min7: case ChordQuality.HalfDim7: return ChordQuality.Dom7Sus4
    default: return ChordQuality.Sus4
  }
}

export function qualityWithMinThird(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Power:
    case ChordQuality.Major:      return ChordQuality.Minor
    case ChordQuality.Augmented:  return ChordQuality.Minor
    case ChordQuality.Sus2: case ChordQuality.Sus4: return ChordQuality.Minor
    case ChordQuality.Dom7:       return ChordQuality.Min7
    case ChordQuality.Maj7:       return ChordQuality.MinMaj7
    case ChordQuality.Dom7Sus2: case ChordQuality.Dom7Sus4: return ChordQuality.Min7
    case ChordQuality.Maj7Sus2: case ChordQuality.Maj7Sus4: return ChordQuality.MinMaj7
    case ChordQuality.AugDom7:    return ChordQuality.Min7
    case ChordQuality.AugMaj7:    return ChordQuality.MinMaj7
    default: return q
  }
}

export function qualityWithMajThird(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Power:
    case ChordQuality.Minor:      return ChordQuality.Major
    case ChordQuality.Diminished: return ChordQuality.Major
    case ChordQuality.Sus2: case ChordQuality.Sus4: return ChordQuality.Major
    case ChordQuality.Min7:       return ChordQuality.Dom7
    case ChordQuality.MinMaj7:    return ChordQuality.Maj7
    case ChordQuality.Dom7Sus2: case ChordQuality.Dom7Sus4: return ChordQuality.Dom7
    case ChordQuality.Maj7Sus2: case ChordQuality.Maj7Sus4: return ChordQuality.Maj7
    case ChordQuality.HalfDim7:   return ChordQuality.Dom7
    case ChordQuality.Dim7:       return ChordQuality.Dom7
    case ChordQuality.DimMaj7:    return ChordQuality.Maj7
    default: return q
  }
}

export function mapToTriad(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Power: return ChordQuality.Major
    case ChordQuality.Minor: case ChordQuality.Min7: case ChordQuality.MinMaj7: return ChordQuality.Minor
    case ChordQuality.Dom7Sus2: case ChordQuality.Maj7Sus2: return ChordQuality.Sus2
    case ChordQuality.Dom7Sus4: case ChordQuality.Maj7Sus4: return ChordQuality.Sus4
    case ChordQuality.Dim7: case ChordQuality.HalfDim7: case ChordQuality.DimMaj7: return ChordQuality.Diminished
    case ChordQuality.Dom7: case ChordQuality.Maj7: return ChordQuality.Major
    case ChordQuality.AugDom7: case ChordQuality.AugMaj7: return ChordQuality.Augmented
    default: return q
  }
}

export function mapFromSus(q: ChordQuality): ChordQuality {
  switch (q) {
    case ChordQuality.Sus2: case ChordQuality.Sus4: return ChordQuality.Major
    case ChordQuality.Dom7Sus2: case ChordQuality.Dom7Sus4: return ChordQuality.Dom7
    case ChordQuality.Maj7Sus4: case ChordQuality.Maj7Sus2: return ChordQuality.Maj7
    default: return q
  }
}

const DIM_FAMILY_SET = new Set([ChordQuality.Diminished, ChordQuality.Dim7, ChordQuality.HalfDim7, ChordQuality.DimMaj7])

/**
 * Pure routing logic for chord tone toggle.
 * Returns what action should be taken: either switch to a new quality, or
 * update the custom interval list.
 */
export function computeIntervalToggle(
  initialQuality: ChordQuality,
  initialIntervals: IntervalName[] | undefined,
  effectiveIntervals: IntervalName[],
  incoming: IntervalName[],
): IntervalToggleResult {
  const ivs = (incoming.includes('b7') && incoming.includes('7'))
    ? incoming.filter(iv => iv !== '7')
    : incoming
  const prev = effectiveIntervals
  const added   = ivs.find(iv => !prev.includes(iv))
  const removed = prev.find(iv => !ivs.includes(iv))

  // When chord has custom intervals, preserve them by applying changes directly
  if (initialIntervals) return { type: 'intervals', intervals: ivs }

  if (added === 'b7')   return { type: 'quality', quality: qualityWithB7(initialQuality) }
  if (added === '7')    return { type: 'quality', quality: qualityWithP7(initialQuality) }
  if (added === 'bb7') {
    if (DIM_FAMILY_SET.has(initialQuality)) return { type: 'quality', quality: ChordQuality.Dim7 }
    return { type: 'intervals', intervals: prev } // no-op for non-dim
  }
  if (added === 'sus2') return { type: 'quality', quality: qualityWithSus2(initialQuality) }
  if (added === 'sus4') return { type: 'quality', quality: qualityWithSus4(initialQuality) }
  if (added === 'b3')   return { type: 'quality', quality: qualityWithMinThird(initialQuality) }
  if (added === '3')    return { type: 'quality', quality: qualityWithMajThird(initialQuality) }
  if (added === '#5') {
    if (initialQuality === ChordQuality.Major || initialQuality === ChordQuality.Power) return { type: 'quality', quality: ChordQuality.Augmented }
    if (initialQuality === ChordQuality.Dom7) return { type: 'quality', quality: ChordQuality.AugDom7 }
    if (initialQuality === ChordQuality.Maj7) return { type: 'quality', quality: ChordQuality.AugMaj7 }
  }
  if (removed === 'b7' || removed === '7' || removed === 'bb7') return { type: 'quality', quality: mapToTriad(initialQuality) }
  if (removed === 'sus2' || removed === 'sus4') return { type: 'quality', quality: mapFromSus(initialQuality) }
  if (removed === '#5' && initialQuality === ChordQuality.Augmented) return { type: 'quality', quality: ChordQuality.Major }
  if (removed === '#5' && initialQuality === ChordQuality.AugDom7)   return { type: 'quality', quality: ChordQuality.Dom7 }
  if (removed === '#5' && initialQuality === ChordQuality.AugMaj7)   return { type: 'quality', quality: ChordQuality.Maj7 }
  if (removed === 'b3' || removed === '3') return { type: 'quality', quality: ChordQuality.Power }

  return { type: 'intervals', intervals: ivs }
}
