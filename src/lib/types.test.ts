import { describe, it, expect } from 'vitest'
import { Bar, ChordName, ChordQuality, NoteName, intervalsToSymbol } from './types.ts'
import type { IntervalName } from './types.ts'

const C = NoteName.C
const E = NoteName.E
const G = NoteName.G
const Q = ChordQuality

const chord = (root: NoteName = C, quality: ChordQuality = Q.Major, tonic?: NoteName, bassNote?: NoteName) =>
  new ChordName(root, quality, tonic, bassNote)

const bar = (length = 4, tonic: NoteName = C) => new Bar(length, tonic)

describe('Bar', () => {
  describe('constructor', () => {
    it('initialises with an empty chord list', () => {
      expect(bar().chords).toHaveLength(0)
    })

    it('stores the bar length', () => {
      expect(new Bar(3, C).length).toBe(3)
    })

    it('stores the bar tonic', () => {
      expect(new Bar(4, G).tonic).toBe(G)
    })
  })

  describe('addChord', () => {
    it('fills the whole bar when empty', () => {
      const b = bar()
      b.addChord(0, chord())
      expect(b.chords).toHaveLength(1)
      expect(b.chords[0].duration).toBe(4)
    })

    it('splits an existing chord when beat lands inside it', () => {
      const b = bar()
      b.addChord(0, chord(C))
      b.addChord(2, chord(G))

      expect(b.chords).toHaveLength(2)
      expect(b.chords[0].duration).toBe(2)
      expect(b.chords[1].duration).toBe(2)
    })

    it('new chord takes exactly until the next chord after a split', () => {
      const b = bar(8, C)
      b.addChord(0, chord(C))
      b.addChord(6, chord(G))
      b.addChord(2, chord(E))

      expect(b.chords).toHaveLength(3)
      expect(b.chords[0].duration).toBe(2)
      expect(b.chords[1].duration).toBe(4)
      expect(b.chords[2].duration).toBe(2)
    })

    it('is a no-op when beat lands exactly on an existing chord start', () => {
      const b = bar()
      b.addChord(0, chord(C))
      b.addChord(0, chord(G))

      expect(b.chords).toHaveLength(1)
      expect(b.chords[0].chordName.root).toBe(C)
    })

    it('durations always sum to bar length', () => {
      const b = bar(8, C)
      b.addChord(0, chord())
      b.addChord(3, chord())
      b.addChord(5, chord())

      const total = b.chords.reduce((sum, c) => sum + c.duration, 0)
      expect(total).toBe(8)
    })
  })

  describe('ChordName', () => {
    it('returns root + quality', () => {
      expect(new ChordName(NoteName.A, Q.Minor).toString()).toBe('Am')
    })

    it('returns just the root for major', () => {
      expect(new ChordName(C).toString()).toBe('C')
    })

    it('returns root/bass for slash chords', () => {
      expect(new ChordName(C, Q.Major, C, E).toString()).toBe('C/E')
    })

    it('includes quality in slash chords', () => {
      expect(new ChordName(C, Q.Minor, C, E).toString()).toBe('Cm/E')
    })

    it('uses unicode flat and sharp symbols', () => {
      expect(new ChordName(NoteName.BFlat, Q.Minor).toString()).toBe('B♭m')
      expect(new ChordName(NoteName.FSharp, Q.Major).toString()).toBe('F♯')
    })

    it('omits slash when bassNote equals root', () => {
      expect(new ChordName(C, Q.Major, C, C).toString()).toBe('C')
    })

    it('defaults tonic to root', () => {
      expect(new ChordName(G, Q.Major).tonic).toBe(G)
    })

    it('stores explicit tonic', () => {
      expect(new ChordName(G, Q.Major, C).tonic).toBe(C)
    })

    it('formats all quality variants', () => {
      expect(new ChordName(C, Q.Power).toString()).toBe('C5')
      expect(new ChordName(C, Q.Augmented).toString()).toBe('Caug')
      expect(new ChordName(C, Q.Diminished).toString()).toBe('Cdim')
      expect(new ChordName(C, Q.Dim7).toString()).toBe('Cdim7')
      expect(new ChordName(C, Q.Maj7).toString()).toBe('Cmaj7')
      expect(new ChordName(C, Q.MinMaj7).toString()).toBe('CmM7')
      expect(new ChordName(C, Q.Dom7).toString()).toBe('C7')
      expect(new ChordName(C, Q.Min7).toString()).toBe('Cm7')
      expect(new ChordName(C, Q.HalfDim7).toString()).toBe('Cø7')
      expect(new ChordName(C, Q.Sus2).toString()).toBe('Csus2')
      expect(new ChordName(C, Q.Sus4).toString()).toBe('Csus4')
    })
  })

  describe('intervals field', () => {
    it('stores custom intervals on the chord', () => {
      const ivs: IntervalName[] = ['root', '3', '5', 'b7', '9']
      const cn = new ChordName(NoteName.C, ChordQuality.Dom7, NoteName.C, undefined, ivs)
      expect(cn.intervals).toEqual(ivs)
    })

    it('toString uses intervalsToSymbol when intervals are set', () => {
      const cn = new ChordName(NoteName.C, ChordQuality.Dom7, NoteName.C, undefined, ['root', '3', '5', 'b7', '9'])
      expect(cn.toString()).toBe('C9')
    })

    it('toString shows just base quality for add-chords (no 7th + extension)', () => {
      const cn = new ChordName(NoteName.C, ChordQuality.Major, NoteName.C, undefined, ['root', '3', '5', '9'])
      expect(cn.toString()).toBe('C')
    })
  })

  describe('Bar.toString', () => {
    it('shows (empty) for a bar with no chords', () => {
      expect(bar().toString()).toBe('| (empty) |')
    })

    it('shows chord name and duration', () => {
      const b = bar()
      b.addChord(0, chord(NoteName.A, Q.Minor))
      expect(b.toString()).toBe('| Am(4) |')
    })

    it('shows slash notation when bassNote differs from root', () => {
      const b = bar()
      b.addChord(0, chord(C, Q.Major, C, E))
      expect(b.toString()).toBe('| C/E(4) |')
    })

    it('lists all chords separated by spaces', () => {
      const b = bar()
      b.addChord(0, chord(C))
      b.addChord(2, chord(G))
      expect(b.toString()).toBe('| C(2) G(2) |')
    })
  })
})

// Helper
const ivs = (...names: IntervalName[]) => intervalsToSymbol(names)

describe('intervalsToSymbol', () => {
  describe('triads', () => {
    it('major triad', () => { expect(ivs('root', '3', '5')).toBe('') })
    it('minor triad', () => { expect(ivs('root', 'b3', '5')).toBe('m') })
    it('diminished triad', () => { expect(ivs('root', 'b3', 'b5')).toBe('dim') })
    it('augmented triad', () => { expect(ivs('root', '3', '#5')).toBe('aug') })
    it('power chord', () => { expect(ivs('root', '5')).toBe('5') })
    it('sus2', () => { expect(ivs('root', 'sus2', '5')).toBe('sus2') })
    it('sus4', () => { expect(ivs('root', 'sus4', '5')).toBe('sus4') })
  })

  describe('7th chords', () => {
    it('dominant 7', () => { expect(ivs('root', '3', '5', 'b7')).toBe('7') })
    it('major 7', () => { expect(ivs('root', '3', '5', '7')).toBe('maj7') })
    it('minor 7', () => { expect(ivs('root', 'b3', '5', 'b7')).toBe('m7') })
    it('minor-major 7', () => { expect(ivs('root', 'b3', '5', '7')).toBe('mM7') })
    it('dim7', () => { expect(ivs('root', 'b3', 'b5', 'bb7')).toBe('dim7') })
    it('half-dim7', () => { expect(ivs('root', 'b3', 'b5', 'b7')).toBe('ø7') })
    it('dom7sus2', () => { expect(ivs('root', 'sus2', '5', 'b7')).toBe('7sus2') })
    it('dom7sus4', () => { expect(ivs('root', 'sus4', '5', 'b7')).toBe('7sus4') })
    it('maj7sus4', () => { expect(ivs('root', 'sus4', '5', '7')).toBe('maj7sus4') })
  })

  describe('6th chords', () => {
    it('major 6', () => { expect(ivs('root', '3', '5', '6')).toBe('6') })
    it('minor 6', () => { expect(ivs('root', 'b3', '5', '6')).toBe('m6') })
  })

  describe('extensions with 7th', () => {
    it('dominant 9', () => { expect(ivs('root', '3', '5', 'b7', '9')).toBe('9') })
    it('major 9', () => { expect(ivs('root', '3', '5', '7', '9')).toBe('maj9') })
    it('minor 9', () => { expect(ivs('root', 'b3', '5', 'b7', '9')).toBe('m9') })
    it('dominant 11', () => { expect(ivs('root', '3', '5', 'b7', '9', '11')).toBe('11') })
    it('dominant 13', () => { expect(ivs('root', '3', '5', 'b7', '9', '11', '13')).toBe('13') })
    it('7b9 altered', () => { expect(ivs('root', '3', '5', 'b7', 'b9')).toBe('7(b9)') })
    it('9#11 lydian dominant', () => { expect(ivs('root', '3', '5', 'b7', '9', '#11')).toBe('9(#11)') })
    it('7b9b13 altered', () => { expect(ivs('root', '3', '5', 'b7', 'b9', 'b13')).toBe('7(b9,b13)') })
  })

  describe('extensions without 7th → just base quality', () => {
    it('add9 triad → C', () => { expect(ivs('root', '3', '5', '9')).toBe('') })
    it('add#11 triad → C', () => { expect(ivs('root', '3', '5', '#11')).toBe('') })
    it('minor add9 → Cm', () => { expect(ivs('root', 'b3', '5', '9')).toBe('m') })
  })

  describe('dropped 5th (silent)', () => {
    it('dom7 no5 → just 7', () => { expect(ivs('root', '3', 'b7')).toBe('7') })
    it('maj7 no5 → just maj7', () => { expect(ivs('root', '3', '7')).toBe('maj7') })
    it('min7 no5 → just m7', () => { expect(ivs('root', 'b3', 'b7')).toBe('m7') })
    it('dom9 no5 → just 9', () => { expect(ivs('root', '3', 'b7', '9')).toBe('9') })
    it('maj no5 → empty string', () => { expect(ivs('root', '3')).toBe('') })
    it('dim keeps b5 implied', () => { expect(ivs('root', 'b3', 'b5')).toBe('dim') })
    it('aug keeps #5 implied', () => { expect(ivs('root', '3', '#5')).toBe('aug') })
  })

  describe('enharmonic interval pairs', () => {
    it('#5 same chroma as b6', () => {
      // Both produce aug triad base (aug uses #5)
      expect(ivs('root', '3', '#5')).toBe('aug')
    })
    it('bb7 same chroma as 6', () => {
      // bb7 as a 7th in dim7
      expect(ivs('root', 'b3', 'b5', 'bb7')).toBe('dim7')
    })
  })
})
