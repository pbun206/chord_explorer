import { describe, it, expect } from 'vitest'
import { chromatoNoteName } from './chordSearch.ts'
import { NoteName } from './types.ts'

describe('chromatoNoteName enharmonic spelling', () => {
  describe('deep-flat tonics (contain ♭)', () => {
    it('spells chroma 4 (E) as F♭ in B♭ context', () => {
      expect(chromatoNoteName(4, NoteName.BFlat)).toBe(NoteName.FFlat)
    })

    it('spells chroma 11 (B) as C♭ in B♭ context', () => {
      expect(chromatoNoteName(11, NoteName.BFlat)).toBe(NoteName.CFlat)
    })

    it('spells chroma 4 as F♭ in E♭ context', () => {
      expect(chromatoNoteName(4, NoteName.EFlat)).toBe(NoteName.FFlat)
    })

    it('spells chroma 4 as F♭ in A♭ context', () => {
      expect(chromatoNoteName(4, NoteName.AFlat)).toBe(NoteName.FFlat)
    })

    it('spells chroma 11 as C♭ in G♭ context', () => {
      expect(chromatoNoteName(11, NoteName.GFlat)).toBe(NoteName.CFlat)
    })

    it('spells chroma 6 as G♭ (not F♯) in B♭ context', () => {
      expect(chromatoNoteName(6, NoteName.BFlat)).toBe(NoteName.GFlat)
    })
  })

  describe('shallow-flat tonics (C, F — isFlatTonic but no ♭ symbol)', () => {
    it('spells chroma 4 as E (not F♭) in C context', () => {
      expect(chromatoNoteName(4, NoteName.C)).toBe(NoteName.E)
    })

    it('spells chroma 11 as B (not C♭) in F context', () => {
      expect(chromatoNoteName(11, NoteName.F)).toBe(NoteName.B)
    })

    it('spells chroma 1 as D♭ in F context', () => {
      expect(chromatoNoteName(1, NoteName.F)).toBe(NoteName.DFlat)
    })
  })

  describe('sharp tonics', () => {
    it('spells chroma 6 as F♯ in G context', () => {
      expect(chromatoNoteName(6, NoteName.G)).toBe(NoteName.FSharp)
    })

    it('spells chroma 1 as C♯ in A context', () => {
      expect(chromatoNoteName(1, NoteName.A)).toBe(NoteName.CSharp)
    })
  })
})
