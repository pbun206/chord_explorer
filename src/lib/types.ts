export enum NoteName {
  C      = 'C',
  CSharp = 'C♯',
  DFlat  = 'D♭',
  D      = 'D',
  DSharp = 'D♯',
  EFlat  = 'E♭',
  E      = 'E',
  ESharp = 'E♯',
  FFlat  = 'F♭',
  F      = 'F',
  FSharp = 'F♯',
  GFlat  = 'G♭',
  G      = 'G',
  GSharp = 'G♯',
  AFlat  = 'A♭',
  A      = 'A',
  ASharp = 'A♯',
  BFlat  = 'B♭',
  B      = 'B',
  BSharp = 'B♯',
  CFlat  = 'C♭',
}

export type IntervalName =
  | 'root' | 'b3' | '3' | 'b5' | '5' | '#5' | 'b6' | '6'
  | 'bb7' | 'b7' | '7' | 'b9' | '9' | '11' | '#11' | 'b13' | '13'
  | 'sus2' | 'sus4'

/** Compute chord quality suffix (without root) from a set of interval names. */
export function intervalsToSymbol(ivs: readonly IntervalName[]): string {
  const h = (n: IntervalName) => ivs.includes(n)
  const b3 = h('b3'), t3 = h('3')
  const b5 = h('b5'), p5 = h('5'), s5 = h('#5') || (h('b6') && !p5)
  const d7 = h('bb7'), b7 = h('b7'), p7 = h('7')
  const sus2 = h('sus2'), sus4 = h('sus4')
  const b9 = h('b9'), p9 = h('9')
  const p11 = h('11'), s11 = h('#11')
  // b6 with a perfect 5th present is a flat-13 extension, not an augmented 5th
  const b13 = h('b13') || (h('b6') && p5)
  const hasAny7 = b7 || p7 || d7
  const p6raw = h('6')
  const p6  = p6raw && !hasAny7              // natural 6th (triad context only)
  const p13 = h('13') || (p6raw && hasAny7)  // natural 13th (or 6th in 7th-chord context)
  const hasAnyExt = b9 || p9 || p11 || s11 || b13 || p13

  // Power chord
  if (!t3 && !b3 && !sus2 && !sus4) return p5 ? '5' : b5 ? '(b5)' : ''

  // Base quality (triad + 7th combined)
  let base: string
  if      (b3 && b5 && !p5 && d7)  base = 'dim7'
  else if (b3 && b5 && !p5 && b7)  base = 'ø7'
  else if (b3 && b5 && !p5 && p7)  base = 'dim(maj7)'
  else if (b3 && b5 && !p5)        base = 'dim'
  else if (t3 && s5 && !p5 && b7)  base = 'aug7'
  else if (t3 && s5 && !p5 && p7)  base = 'aug(maj7)'
  else if (t3 && s5 && !p5)        base = 'aug'
  else if (sus4 && p7)             base = 'maj7sus4'
  else if (sus4 && b7)             base = '7sus4'
  else if (sus2 && p7)             base = 'maj7sus2'
  else if (sus2 && b7)             base = '7sus2'
  else if (sus4)                   base = 'sus4'
  else if (sus2)                   base = 'sus2'
  else if (t3 && p7)               base = 'maj7'
  else if (t3 && b7)               base = '7'
  else if (b3 && p7)               base = 'mM7'
  else if (b3 && b7)               base = 'm7'
  else if (b3)                     base = 'm'
  // bb7 on non-dim chord is enharmonically a major 6th
  else if (t3 && d7)               base = '6'
  else if (b3 && d7)               base = 'm6'
  else                             base = ''

  if (b5 && !p5 && !b3) base = `${base}(b5)`

  if (!hasAnyExt) {
    if (p6) return `${b3 ? 'm' : ''}6`
    return base
  }

  // 6/9 chord: 6th + 9th without 7th (no other extensions)
  if (p6 && p9 && !b9 && !p11 && !s11 && !b13 && !p13) return `${b3 ? 'm' : ''}6/9`

  // Extensions without 7th: simplified = just base quality
  if (!hasAny7) return base

  // 7th + extensions: highest natural extension "absorbs", altered shown in parens
  let umbrella = ''
  if      (p13 && !b13 && p9 && p11)  umbrella = '13'
  else if (p11 && p9)                  umbrella = '11'
  else if (p9)                         umbrella = '9'

  const alteredSimple = [b9&&'b9', s11&&'#11', b13&&'b13', (umbrella !== '13' && p13)&&'13'].filter((x): x is string => !!x)
  const altStrSimple = alteredSimple.length ? `(${alteredSimple.join(',')})` : ''

  if (!umbrella) return `${base}${altStrSimple}`

  // Strip 7th number from base so umbrella replaces it: 'maj7'→'maj', 'm7'→'m', '7'→'', 'mM7'→'mM'
  const baseNoSeven = base
    .replace('mM7', 'mM').replace('maj7', 'maj').replace('m7', 'm').replace(/(?<![a-z])7/, '')

  return `${baseNoSeven}${umbrella}${altStrSimple}`
}

/** Full chord name including add-notation for extensions without 7th, and altered tensions in parentheses. */
export function intervalsToSymbolFull(ivs: readonly IntervalName[]): string {
  const h = (n: IntervalName) => ivs.includes(n)
  const b3 = h('b3'), t3 = h('3')
  const b5 = h('b5'), p5 = h('5'), s5 = h('#5') || (h('b6') && !p5)
  const d7 = h('bb7'), b7 = h('b7'), p7 = h('7')
  const sus2 = h('sus2'), sus4 = h('sus4')
  const b9 = h('b9'), p9 = h('9')
  const p11 = h('11'), s11 = h('#11')
  // b6 with a perfect 5th present is a flat-13 extension, not an augmented 5th
  const b13 = h('b13') || (h('b6') && p5)
  const hasAny7 = b7 || p7 || d7
  const p6raw = h('6')
  const p6  = p6raw && !hasAny7              // natural 6th (triad context only)
  const p13 = h('13') || (p6raw && hasAny7)  // natural 13th (or 6th in 7th-chord context)
  const hasAnyExt = b9 || p9 || p11 || s11 || b13 || p13

  if (!t3 && !b3 && !sus2 && !sus4) {
    const base = p5 ? '5' : b5 ? '(b5)' : ''
    if (!hasAnyExt) return base
    const adds = [b9&&'b9',p9&&'9',p11&&'11',s11&&'#11',b13&&'b13',p13&&'13'].filter((x): x is string => !!x)
    return `${base}(${adds.map(a => `add${a}`).join(',')})`
  }

  let base: string
  if      (b3 && b5 && !p5 && d7)  base = 'dim7'
  else if (b3 && b5 && !p5 && b7)  base = 'ø7'
  else if (b3 && b5 && !p5 && p7)  base = 'dim(maj7)'
  else if (b3 && b5 && !p5)        base = 'dim'
  else if (t3 && s5 && !p5 && b7)  base = 'aug7'
  else if (t3 && s5 && !p5 && p7)  base = 'aug(maj7)'
  else if (t3 && s5 && !p5)        base = 'aug'
  else if (sus4 && p7)             base = 'maj7sus4'
  else if (sus4 && b7)             base = '7sus4'
  else if (sus2 && p7)             base = 'maj7sus2'
  else if (sus2 && b7)             base = '7sus2'
  else if (sus4)                   base = 'sus4'
  else if (sus2)                   base = 'sus2'
  else if (t3 && p7)               base = 'maj7'
  else if (t3 && b7)               base = '7'
  else if (b3 && p7)               base = 'mM7'
  else if (b3 && b7)               base = 'm7'
  else if (b3)                     base = 'm'
  // bb7 on non-dim chord is enharmonically a major 6th
  else if (t3 && d7)               base = '6'
  else if (b3 && d7)               base = 'm6'
  else                             base = ''

  if (b5 && !p5 && !b3) base = `${base}(b5)`

  if (!hasAnyExt) {
    if (p6) return `${b3 ? 'm' : ''}6`
    return base
  }

  // 6/9 chord: 6th + 9th without 7th (no other extensions)
  if (p6 && p9 && !b9 && !p11 && !s11 && !b13 && !p13) return `${b3 ? 'm' : ''}6/9`

  // Extensions without 7th: show add-notation (include 6 if no 13)
  if (!hasAny7) {
    const adds = [p6&&'6', b9&&'b9',p9&&'9',p11&&'11',s11&&'#11',b13&&'b6'].filter((x): x is string => !!x)
    return adds.length === 1 ? `${base}add${adds[0]}` : `${base}(${adds.map(a => `add${a}`).join(',')})`
  }

  // 7th + extensions: umbrella = highest natural extension present (all three must be present for 13)
  let umbrella = ''
  if      (p13 && !b13 && p9 && p11)  umbrella = '13'
  else if (p11 && p9)                  umbrella = '11'
  else if (p9)                         umbrella = '9'

  if (!umbrella) {
    const all = [b9&&'b9',p9&&'9',p11&&'11',s11&&'#11',b13&&'b13',p13&&'13'].filter((x): x is string => !!x)
    return `${base}(${all.join(',')})`
  }

  const baseNoSeven = base
    .replace('mM7', 'mM').replace('maj7', 'maj').replace('m7', 'm').replace(/(?<![a-z])7/, '')

  const altered: string[] = []
  if (b9)  altered.push('b9')
  if (s11) altered.push('#11')
  if (b13) altered.push('b13')
  if (umbrella === '9' && p13)  altered.push('13')
  if (umbrella === '11' && p13) altered.push('13')

  const altStr = altered.length ? `(${altered.join(',')})` : ''
  return `${baseNoSeven}${umbrella}${altStr}`
}

export enum ChordQuality {
  Placeholder = '?',
  Power       = '5',
  Tritone     = '(b5)',
  Minor       = 'm',
  Major       = '',
  Augmented   = 'aug',
  Diminished  = 'dim',
  Dim7        = 'dim7',
  Maj7        = 'maj7',
  MinMaj7     = 'mM7',
  Dom7        = '7',
  Min7        = 'm7',
  HalfDim7    = 'ø7',
  Sus2        = 'sus2',
  Sus4        = 'sus4',
  Dom7Sus2    = '7sus2',
  Dom7Sus4    = '7sus4',
  Maj7Sus4    = 'maj7sus4',
  Maj7Sus2    = 'maj7sus2',
  AugDom7     = 'aug7',
  AugMaj7     = 'aug(maj7)',
  DimMaj7     = 'dim(maj7)',
}

/** Convert unicode ♯/♭ to ASCII #/b for tonal compatibility */
export function noteToAscii(note: NoteName): string {
  return note.replace('♯', '#').replace('♭', 'b')
}

export class ChordName {
  root: NoteName
  quality: ChordQuality
  tonic: NoteName
  bassNote?: NoteName
  intervals?: IntervalName[]

  constructor(root: NoteName, quality: ChordQuality = ChordQuality.Major, tonic?: NoteName, bassNote?: NoteName, intervals?: IntervalName[]) {
    this.root = root
    this.quality = quality
    this.tonic = tonic ?? root
    this.bassNote = bassNote
    this.intervals = intervals
  }

  toString(): string {
    if (this.quality === ChordQuality.Placeholder) return '?'
    const suffix = this.intervals ? intervalsToSymbol(this.intervals) : this.quality
    const base = `${this.root}${suffix}`
    if (this.bassNote != null && this.bassNote !== this.root) {
      return `${base}/${this.bassNote}`
    }
    return base
  }
}

export type PlayedChord = {
  duration: number
  chordName: ChordName
}

export class Bar {
  chords: PlayedChord[]
  readonly length: number
  tonic: NoteName

  constructor(length: number, tonic: NoteName) {
    this.length = length
    this.tonic = tonic
    this.chords = []
  }

  addChord(beat: number, chordName: ChordName): void {
    if (this.chords.length === 0) {
      this.chords.push({ duration: this.length, chordName })
      return
    }

    let cursor = 0
    for (let i = 0; i < this.chords.length; i++) {
      const chordStart = cursor
      const chordEnd = cursor + this.chords[i].duration

      if (beat === chordStart) {
        return
      }

      if (beat > chordStart && beat < chordEnd) {
        // Split the chord at beat: trim the existing one, insert new one after it
        this.chords[i].duration = beat - chordStart
        this.chords.splice(i + 1, 0, {
          duration: chordEnd - beat,
          chordName,
        })
        return
      }

      cursor = chordEnd
    }
  }

  toString(): string {
    if (this.chords.length === 0) return '| (empty) |'
    const chords = this.chords
      .map(c => `${c.chordName}(${c.duration})`)
      .join(' ')
    return `| ${chords} |`
  }
}
