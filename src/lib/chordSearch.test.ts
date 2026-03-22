import { describe, it, expect } from 'vitest'
import { searchChords, getChordToneChromas } from './chordSearch.ts'
import { NoteName, ChordQuality, ChordName } from './types.ts'

function search(query: string) {
  return searchChords({
    query,
    chordTonic: NoteName.C,
    barTonic: NoteName.C,
    barModeName: 'ionian',
  })
}

function searchNext(nextChordRoot: NoteName, nextChordQuality: ChordQuality) {
  return searchChords({
    query: '',
    chordTonic: NoteName.C,
    barTonic: NoteName.C,
    barModeName: 'ionian',
    nextChordRoot,
    nextChordQuality,
  })
}

function searchPrev(prevRoot: NoteName, prevQuality: ChordQuality) {
  return searchChords({
    query: '',
    chordTonic: NoteName.C,
    barTonic: NoteName.C,
    barModeName: 'ionian',
    prevChord: new ChordName(prevRoot, prevQuality, NoteName.C),
  })
}

function hasChord(results: ReturnType<typeof search>, root: NoteName, quality: ChordQuality) {
  return results.some(r => r.root === root && r.quality === quality)
}

function scoreBreakdownOf(results: ReturnType<typeof search>, root: NoteName, quality: ChordQuality) {
  return results.find(r => r.root === root && r.quality === quality)?.scoreBreakdown ?? []
}

describe('cct filter', () => {
  it('cct:F,A includes F major (has F and A)', () => {
    const results = search('cct:F,A')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
  })

  it('cct:F,A excludes F minor (has Ab not A)', () => {
    const results = search('cct:F,A')
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(false)
  })

  it('cct:F cct:A (two tokens) includes F major', () => {
    const results = search('cct:F cct:A')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
  })

  it('cct:F cct:A (two tokens) excludes F minor', () => {
    const results = search('cct:F cct:A')
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(false)
  })

  it('cct:F alone includes both F major and F minor', () => {
    const results = search('cct:F')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(true)
  })

  it('cct:A alone excludes F minor (Ab chroma != A chroma)', () => {
    const results = search('cct:A')
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(false)
  })

  it('cct: F, A (space after colon, space after comma) includes F major', () => {
    const results = search('cct: F, A')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
  })

  it('cct: F, A (space after colon, space after comma) excludes F minor', () => {
    const results = search('cct: F, A')
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(false)
  })

  it('cct:F, A (space after comma only) excludes F minor', () => {
    const results = search('cct:F, A')
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(false)
  })
})

describe('excluded qualities', () => {
  const allResults = () => searchChords({
    query: '',
    chordTonic: NoteName.C,
    barTonic: NoteName.C,
    barModeName: 'ionian',
    nextChordRoot: NoteName.G,
    nextChordQuality: ChordQuality.Major,
  })

  it('AugMaj7 is never generated', () => {
    expect(allResults().some(r => r.quality === ChordQuality.AugMaj7)).toBe(false)
  })

  it('DimMaj7 is never generated', () => {
    expect(allResults().some(r => r.quality === ChordQuality.DimMaj7)).toBe(false)
  })

  it('Maj7Sus2 is never generated', () => {
    expect(allResults().some(r => r.quality === ChordQuality.Maj7Sus2)).toBe(false)
  })

  it('Maj7Sus4 is never generated', () => {
    expect(allResults().some(r => r.quality === ChordQuality.Maj7Sus4)).toBe(false)
  })
})


describe('same quality scoring', () => {
  it('same quality as next chord gives +0.0625', () => {
    const results = searchNext(NoteName.G, ChordQuality.Major)
    // F major has same quality as G major (next)
    const bd = scoreBreakdownOf(results, NoteName.F, ChordQuality.Major)
    expect(bd.some(s => s.includes('same quality as next chord'))).toBe(true)
  })

  it('different quality from next chord does not get same-quality bonus', () => {
    const results = searchNext(NoteName.G, ChordQuality.Major)
    // Am has different quality from G major
    const bd = scoreBreakdownOf(results, NoteName.A, ChordQuality.Minor)
    expect(bd.some(s => s.includes('same quality as next chord'))).toBe(false)
  })

  it('same quality as prev chord gives +0.0625', () => {
    const results = searchPrev(NoteName.G, ChordQuality.Major)
    // F major has same quality as G major (prev)
    const bd = scoreBreakdownOf(results, NoteName.F, ChordQuality.Major)
    expect(bd.some(s => s.includes('same quality as prev chord'))).toBe(true)
  })

  it('different quality from prev chord does not get same-quality bonus', () => {
    const results = searchPrev(NoteName.G, ChordQuality.Major)
    const bd = scoreBreakdownOf(results, NoteName.A, ChordQuality.Minor)
    expect(bd.some(s => s.includes('same quality as prev chord'))).toBe(false)
  })
})

describe('lament bass scoring', () => {
  it('root 1 semitone above next bass gets half-step lament bass +0.125', () => {
    // C is 1 semitone above B, so C major root position gets lament bass when next bass = B
    const results = searchNext(NoteName.B, ChordQuality.Major)
    const bd = scoreBreakdownOf(results, NoteName.C, ChordQuality.Major)
    expect(bd.some(s => s.includes('lament bass') && s.includes('half') && s.includes('next'))).toBe(true)
  })

  it('root 2 semitones above next bass gets whole-step lament bass +0.0625', () => {
    // B is 2 semitones above A, so B dim with nextChord=Am gets whole-step lament
    const results = searchNext(NoteName.A, ChordQuality.Minor)
    const bd = scoreBreakdownOf(results, NoteName.B, ChordQuality.Diminished)
    expect(bd.some(s => s.includes('lament bass') && s.includes('whole') && s.includes('next'))).toBe(true)
  })

  it('no lament bass when no chord tone is 1 or 2 semitones above/below neighbor bass', () => {
    // Am tones: A(9), C(0), E(4) — none are Db(1) or D(2) relative to C
    const results = searchNext(NoteName.C, ChordQuality.Major)
    const bd = scoreBreakdownOf(results, NoteName.A, ChordQuality.Minor)
    expect(bd.some(s => s.includes('lament bass'))).toBe(false)
  })

  it('inversion lament bass appears as a separate result with bassNote set', () => {
    // F major [F, A, C]: 2nd inversion bass = C, which is 1 above B
    // Should appear as a separate F/C result in search list
    const results = searchNext(NoteName.B, ChordQuality.Major)
    const fMajInv = results.find(r => r.root === NoteName.F && r.quality === ChordQuality.Major && r.bassNote != null)
    expect(fMajInv?.bassNote).toBeDefined()
    expect(fMajInv?.scoreBreakdown.some(s => s.includes('lament bass'))).toBe(true)
  })

  it('prev chord lament bass: chord tone 1 step below prev bass gets bonus', () => {
    // A harmonic minor has G#dim (vii°). prevChord = Am (bass A, chroma 9).
    // G# (chroma 8) is 1 below A → half-step lament below prev bass.
    const results = searchChords({
      query: '',
      chordTonic: NoteName.A,
      barTonic: NoteName.A,
      barModeName: 'harmonic minor',
      prevChord: new ChordName(NoteName.A, ChordQuality.Minor, NoteName.A),
    })
    const lamentPrevResult = results.find(r =>
      r.scoreBreakdown.some(s => s.includes('lament bass') && s.includes('prev'))
    )
    expect(lamentPrevResult).toBeDefined()
  })

  it('no chord ever has more than two total results (root position counts)', () => {
    // Run with both prev and next to maximise lament expansion, then verify
    const results = searchChords({
      query: '',
      chordTonic: NoteName.C,
      barTonic: NoteName.C,
      barModeName: 'ionian',
      prevChord: new ChordName(NoteName.G, ChordQuality.Major, NoteName.C),
      nextChordRoot: NoteName.F,
      nextChordQuality: ChordQuality.Major,
    })
    const countByChord = new Map<string, number>()
    for (const r of results) {
      const k = `${r.root}|${r.quality}`
      countByChord.set(k, (countByChord.get(k) ?? 0) + 1)
    }
    for (const [chord, count] of countByChord) {
      expect(count, `${chord} has ${count} results (max 2)`).toBeLessThanOrEqual(2)
    }
  })

  it('two separate inversion results when prev and next lament use different inversions', () => {
    // A harmonic minor, E7 = V7. Tones: E(4), G#(8), B(11), D(2)
    // prevChord = Am (bass A=9): G#(8) is 1 below A  → E7/G# gets prev lament
    // nextChordRoot = C  (bass C=0): D(2) is 2 above C → E7/D  gets next lament
    const results = searchChords({
      query: '',
      chordTonic: NoteName.A,
      barTonic: NoteName.A,
      barModeName: 'harmonic minor',
      prevChord: new ChordName(NoteName.A, ChordQuality.Minor, NoteName.A),
      nextChordRoot: NoteName.C,
      nextChordQuality: ChordQuality.Major,
    })
    const e7Results = results.filter(r => r.root === NoteName.E && r.quality === ChordQuality.Dom7)
    expect(e7Results).toHaveLength(2)
    const e7Inversions = e7Results.filter(r => r.bassNote != null)
    expect(e7Inversions).toHaveLength(2) // both slots taken by inversions (higher score than root position)
    // G# variant comes from prev lament, D variant from next lament
    const gsVariant = e7Inversions.find(r => r.bassNote === NoteName.GSharp)
    const dVariant  = e7Inversions.find(r => r.bassNote === NoteName.D)
    expect(gsVariant?.scoreBreakdown.some(s => s.includes('prev'))).toBe(true)
    expect(dVariant?.scoreBreakdown.some(s => s.includes('next'))).toBe(true)
  })
})

// Helper: search with cot filter — passes prevChordTones so the filter activates
function searchCot(query: string, prevRoot: NoteName, prevQuality: ChordQuality) {
  const prevChordTones = getChordToneChromas(prevRoot, prevQuality)
  return searchChords({
    query,
    chordTonic: NoteName.C,
    barTonic: NoteName.C,
    barModeName: 'ionian',
    prevChordTones,
    prevChord: new ChordName(prevRoot, prevQuality, NoteName.C),
  })
}

describe('cot filter', () => {
  // prevChord = G major: tones G(7), B(11), D(2)
  // F major: F(5), A(9), C(0)  → 0 common tones
  // C major: C(0), E(4), G(7)  → 1 common tone  (G)
  // E minor: E(4), G(7), B(11) → 2 common tones (G, B)
  // G major: G(7), B(11), D(2) → 3 common tones (all)

  it('cot:0 does not filter anything out (F major with 0 common tones is included)', () => {
    const results = searchCot('cot:0', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
  })

  it('cot:1 excludes chords with 0 common tones (F major)', () => {
    const results = searchCot('cot:1', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(false)
  })

  it('cot:1 includes chords with 1 common tone (C major shares G with G major)', () => {
    const results = searchCot('cot:1', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(true)
  })

  it('cot:2 excludes chords with only 1 common tone (C major)', () => {
    const results = searchCot('cot:2', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(false)
  })

  it('cot:2 includes chords with 2 common tones (E minor shares G and B with G major)', () => {
    const results = searchCot('cot:2', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.E, ChordQuality.Minor)).toBe(true)
  })

  it('cot:3 excludes chords with only 2 common tones (E minor)', () => {
    const results = searchCot('cot:3', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.E, ChordQuality.Minor)).toBe(false)
  })

  it('cot:3 includes chords with 3 common tones (G major shares all tones with itself)', () => {
    const results = searchCot('cot:3', NoteName.G, ChordQuality.Major)
    expect(hasChord(results, NoteName.G, ChordQuality.Major)).toBe(true)
  })

  it('cot:1 without prevChordTones is ignored (F major still appears)', () => {
    // The basic search() helper does not pass prevChordTones → filter is skipped
    const results = search('cot:1')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
  })

  it('cot does not bleed into free-text search (no cot keyword in results)', () => {
    // After stripping cot:2, the remaining free text should be empty
    const results = searchCot('cot:2', NoteName.G, ChordQuality.Major)
    // Results should still be non-empty (valid chords exist)
    expect(results.length).toBeGreaterThan(0)
  })
})

describe('cct filter — additional cases', () => {
  it('cct:A♭ (unicode flat) includes chords with Ab chord tone', () => {
    // Fm has Ab as a chord tone
    const results = search('cct:A♭')
    expect(hasChord(results, NoteName.F, ChordQuality.Minor)).toBe(true)
  })

  it('cct:A♭ (unicode flat) excludes F major (has A natural not Ab)', () => {
    const results = search('cct:A♭')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(false)
  })

  it('cct with no notes after colon does not filter anything', () => {
    // "cct:" with empty note list should not remove all results
    const withFilter = search('cct:')
    const without = search('')
    expect(withFilter.length).toBe(without.length)
  })
})

describe('cat filter', () => {
  // C Dom7 (C7) tensions from C root: Db(1) D(2) Eb(3) F#(6) Ab(8) A(9)
  // C Maj7 tensions from C root: D(2) F#(6) A(9)
  // C minor chord tones: C(0) Eb(3) G(7)  — Eb is a chord tone here, not a tension

  it('cat:Eb includes C Dom7 (Eb is a b3 available tension)', () => {
    const results = search('cat:Eb')
    expect(hasChord(results, NoteName.C, ChordQuality.Dom7)).toBe(true)
  })

  it('cat:Eb excludes C Maj7 (Eb is not in Maj7 available tensions)', () => {
    const results = search('cat:Eb')
    expect(hasChord(results, NoteName.C, ChordQuality.Maj7)).toBe(false)
  })

  it('cat:Eb excludes C minor (Eb is a chord tone, not a tension)', () => {
    const results = search('cat:Eb')
    expect(hasChord(results, NoteName.C, ChordQuality.Minor)).toBe(false)
  })

  it('cat:F# includes C Maj7 (F# is a #11 available tension)', () => {
    const results = search('cat:F#')
    expect(hasChord(results, NoteName.C, ChordQuality.Maj7)).toBe(true)
  })

  it('cat:F# excludes C Min7 (F# is not in Min7 available tensions and is not a chord tone)', () => {
    // Min7 tensions from C: D(2) F(5) A(9) — no F#(6)
    const results = search('cat:F#')
    expect(hasChord(results, NoteName.C, ChordQuality.Min7)).toBe(false)
  })

  it('cat:Eb,F# includes C Dom7 (both Eb and F# are available tensions)', () => {
    // Dom7 tensions from C include both 'b3'→Eb and '#11'→F#
    const results = search('cat:Eb,F#')
    expect(hasChord(results, NoteName.C, ChordQuality.Dom7)).toBe(true)
  })

  it('cat:Eb,F# excludes C Maj7 (missing Eb tension)', () => {
    const results = search('cat:Eb,F#')
    expect(hasChord(results, NoteName.C, ChordQuality.Maj7)).toBe(false)
  })

  it('cat: with no notes after colon does not filter anything', () => {
    const withFilter = search('cat:')
    const without = search('')
    expect(withFilter.length).toBe(without.length)
  })

  it('cat does not bleed into free-text search (returns results, no keyword noise)', () => {
    const results = search('cat:Eb')
    expect(results.length).toBeGreaterThan(0)
  })
})

describe('catt filter', () => {
  // catt = chord tone OR available tension (i.e. note is in getHarmonicChromas)
  // C major chord tones: C(0) E(4) G(7)
  // C major available tensions: Db(1) D(2) Eb(3) F#(6) Ab(8) A(9) Bb(10) B(11)
  // C Dom7 chord tones: C(0) E(4) G(7) Bb(10)

  it('catt:E includes C major (E is a chord tone)', () => {
    const results = search('catt:E')
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(true)
  })

  it('catt:D includes C major (D is an available tension)', () => {
    // D(2) is the 9th tension of C major
    const results = search('catt:D')
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(true)
  })

  it('catt:Bb includes C Dom7 (Bb is a chord tone)', () => {
    const results = search('catt:Bb')
    expect(hasChord(results, NoteName.C, ChordQuality.Dom7)).toBe(true)
  })

  it('catt:Eb includes C Dom7 (Eb is an available tension)', () => {
    const results = search('catt:Eb')
    expect(hasChord(results, NoteName.C, ChordQuality.Dom7)).toBe(true)
  })

  it('catt:Eb also includes C minor (Eb is a chord tone)', () => {
    // Unlike cat:Eb which excludes Cm (Eb is chord tone), catt includes it
    const results = search('catt:Eb')
    expect(hasChord(results, NoteName.C, ChordQuality.Minor)).toBe(true)
  })

  it('catt:F# excludes C Min7 (F# is neither chord tone nor tension)', () => {
    // Min7 tones: C E♭ G B♭; tensions: D F A — no F#
    const results = search('catt:F#')
    expect(hasChord(results, NoteName.C, ChordQuality.Min7)).toBe(false)
  })

  it('catt:E,Bb includes C Dom7 (both are chord tones)', () => {
    const results = search('catt:E,Bb')
    expect(hasChord(results, NoteName.C, ChordQuality.Dom7)).toBe(true)
  })

  it('catt:F excludes C major (F is not a chord tone or tension of C major)', () => {
    // C major chord tones: {0,4,7}; tensions: Db D Eb F# Ab A Bb B — F(5) is not among them
    const results = search('catt:F')
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(false)
  })

  it('catt:F includes F major (F is a chord tone)', () => {
    const results = search('catt:F')
    expect(hasChord(results, NoteName.F, ChordQuality.Major)).toBe(true)
  })

  it('catt: with no notes after colon does not filter anything', () => {
    const withFilter = search('catt:')
    const without = search('')
    expect(withFilter.length).toBe(without.length)
  })
})

describe('root filter', () => {
  it('root:D returns only D-rooted chords', () => {
    const results = search('root:D')
    expect(results.length).toBeGreaterThan(0)
    expect(hasChord(results, NoteName.D, ChordQuality.Minor)).toBe(true)
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(false)
    expect(hasChord(results, NoteName.E, ChordQuality.Minor)).toBe(false)
  })

  it('root:G includes G major', () => {
    const results = search('root:G')
    expect(hasChord(results, NoteName.G, ChordQuality.Major)).toBe(true)
  })

  it('root:G excludes C major', () => {
    const results = search('root:G')
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(false)
  })

  it('root:G,D includes both G major and D minor', () => {
    const results = search('root:G,D')
    expect(hasChord(results, NoteName.G, ChordQuality.Major)).toBe(true)
    expect(hasChord(results, NoteName.D, ChordQuality.Minor)).toBe(true)
  })

  it('root:G,D excludes C major', () => {
    const results = search('root:G,D')
    expect(hasChord(results, NoteName.C, ChordQuality.Major)).toBe(false)
  })

  it('root: with no note does not filter anything', () => {
    const withFilter = search('root:')
    const without = search('')
    expect(withFilter.length).toBe(without.length)
  })

  it('root:Bb includes Bb major (flat spelling)', () => {
    const results = searchChords({
      query: 'root:Bb',
      chordTonic: NoteName.BFlat,
      barTonic: NoteName.BFlat,
      barModeName: 'ionian',
    })
    expect(hasChord(results, NoteName.BFlat, ChordQuality.Major)).toBe(true)
  })

  it('root:D can be combined with free text (root:D min)', () => {
    const results = search('root:D min')
    expect(hasChord(results, NoteName.D, ChordQuality.Minor)).toBe(true)
    expect(hasChord(results, NoteName.G, ChordQuality.Major)).toBe(false)
  })
})

describe('harmony similarity scoring', () => {
  it('next harmony similarity bonus appears when next chord shares tones/tensions', () => {
    const results = searchNext(NoteName.G, ChordQuality.Major)
    const bd = scoreBreakdownOf(results, NoteName.C, ChordQuality.Major)
    expect(bd.some(s => s.includes('harmony similarity (next)'))).toBe(true)
  })

  it('prev harmony similarity bonus appears when prev chord shares tones/tensions', () => {
    const results = searchPrev(NoteName.G, ChordQuality.Major)
    const bd = scoreBreakdownOf(results, NoteName.C, ChordQuality.Major)
    expect(bd.some(s => s.includes('harmony similarity (prev)'))).toBe(true)
  })

  it('harmony similarity (next) bonus is higher for more similar chords', () => {
    const results = searchNext(NoteName.G, ChordQuality.Major)
    const cMaj = results.find(r => r.root === NoteName.C && r.quality === ChordQuality.Major)
    const bDim = results.find(r => r.root === NoteName.B && r.quality === ChordQuality.Diminished)
    const simOf = (r: typeof cMaj) => parseFloat(
      r?.scoreBreakdown.find(s => s.includes('harmony similarity (next)'))?.match(/\+([\d.]+)/)?.[1] ?? '0'
    )
    expect(simOf(cMaj)).toBeGreaterThan(simOf(bDim))
  })
})
