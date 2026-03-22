import { describe, it, expect } from 'vitest'
import { Bar, ChordName, ChordQuality, NoteName } from './types.ts'
import { nextChordOf, prevChordOf } from './barUtils.ts'

const { C, D, E, F, G, A, B } = NoteName
const Q = ChordQuality

describe('nextChordOf', () => {
  it('returns next chord in same bar', () => {
    const bar = new Bar(4, C)
    bar.addChord(0, new ChordName(C, Q.Major, C))
    bar.addChord(1, new ChordName(G, Q.Major, C))
    bar.addChord(2, new ChordName(A, Q.Minor, C))
    const bars = [bar]
    expect(nextChordOf(bars, 0, 0)?.toString()).toBe('G')
    expect(nextChordOf(bars, 0, 1)?.toString()).toBe('Am')
    expect(nextChordOf(bars, 0, 2)).toBe(null)
  })

  it('returns first chord of next bar when editing last chord', () => {
    const bar1 = new Bar(4, C)
    bar1.addChord(0, new ChordName(C, Q.Major, C))
    bar1.addChord(2, new ChordName(G, Q.Major, C))
    const bar2 = new Bar(4, C)
    bar2.addChord(0, new ChordName(F, Q.Major, C))
    const bars = [bar1, bar2]
    expect(nextChordOf(bars, 0, 2)?.toString()).toBe('F')
  })

  it('returns null when editing last chord of last bar', () => {
    const bar = new Bar(4, C)
    bar.addChord(0, new ChordName(C, Q.Major, C))
    bar.addChord(2, new ChordName(G, Q.Major, C))
    const bars = [bar]
    expect(nextChordOf(bars, 0, 2)).toBe(null)
  })

  it('finds next chord when beat is inside a chord (not at start)', () => {
    const bar = new Bar(4, C)
    bar.addChord(0, new ChordName(C, Q.Major, C))  // beats 0-1
    bar.addChord(2, new ChordName(G, Q.Major, C)) // beats 2-3
    const bars = [bar]
    expect(nextChordOf(bars, 0, 0)?.toString()).toBe('G')
    expect(nextChordOf(bars, 0, 1)?.toString()).toBe('G')  // beat 1 is inside C chord
  })
})

describe('prevChordOf', () => {
  it('returns prev chord in same bar', () => {
    const bar = new Bar(4, C)
    bar.addChord(0, new ChordName(C, Q.Major, C))
    bar.addChord(1, new ChordName(G, Q.Major, C))
    bar.addChord(2, new ChordName(A, Q.Minor, C))
    const bars = [bar]
    expect(prevChordOf(bars, 0, 1)?.toString()).toBe('C')
    expect(prevChordOf(bars, 0, 2)?.toString()).toBe('G')
    expect(prevChordOf(bars, 0, 0)).toBe(null)
  })
})
