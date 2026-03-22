import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { Bar, ChordName, ChordQuality, NoteName, type IntervalName } from '../lib/types.ts'
import ProgressionView from './ProgressionView.tsx'
import ChordPicker, { type PickerTab } from './ChordPicker.tsx'
import HelpPage from './HelpPage.tsx'
import TonicPicker from './TonicPicker.tsx'
import { startPlayback, getPlayingPosition, playChordPreview, ensureInstrument, isInstrumentReady, stopAllInstruments, type Playback, type Subdivision, type Instrument } from '../lib/audio.ts'
import { detectAllBarSegments } from '../lib/modes.ts'
import { getChordToneChromas } from '../lib/chordSearch.ts'
import { nextChordOf, prevChordOf } from '../lib/barUtils.ts'
import { QUALITY_INTERVALS } from '../lib/chordData.ts'

const EXTENSION_INTERVALS: readonly IntervalName[] = ['6', 'b6', 'b9', '9', '11', '#11', 'b13', '13']

const { A, C, G, B, GSharp, F, AFlat, EFlat, E, BFlat, GFlat, DFlat, CFlat, FSharp } = NoteName
const Q = ChordQuality
const DEFAULT_BPM = 145

function makeLament(): Bar[] {
  const bar1 = new Bar(4, A)
  bar1.addChord(0, new ChordName(A, Q.Minor, A))

  const bar2 = new Bar(4, A)
  bar2.addChord(0, new ChordName(A, Q.Minor, A, C))
  bar2.addChord(1, new ChordName(G, Q.Major, A, B))
  bar2.addChord(2, new ChordName(A, Q.Minor, A))
  bar2.addChord(3, new ChordName(GSharp, Q.Diminished, A))

  const bar3 = new Bar(4, F)
  bar3.addChord(0, new ChordName(F, Q.Minor, F))

  const bar4 = new Bar(4, F)
  bar4.addChord(0, new ChordName(F, Q.Minor, F, AFlat))
  bar4.addChord(1, new ChordName(EFlat, Q.Major, F, G))
  bar4.addChord(2, new ChordName(F, Q.Minor, F))
  bar4.addChord(3, new ChordName(E, Q.Major, A))

  return [bar1, bar2, bar3, bar4]
}

function makeZeldaOverworld(): Bar[] {
  const Bb = BFlat
  const Ab = AFlat
  const Gb = GFlat
  const Db = DFlat
  const Cb = CFlat

  function bar(tonic: NoteName, ...chords: [NoteName, ChordQuality, NoteName?, NoteName?][]): Bar {
    const b = new Bar(4, tonic)
    if (chords.length === 1) {
      b.addChord(0, new ChordName(chords[0][0], chords[0][1], chords[0][2] ?? tonic, chords[0][3]))
    } else {
      const beatPer = Math.floor(4 / chords.length)
      chords.forEach(([root, qual, tn, bass], i) => {
        b.addChord(i * beatPer, new ChordName(root, qual, tn ?? tonic, bass))
      })
    }
    return b
  }

  const M = Q.Major, m = Q.Minor, d7 = Q.Dim7, dom7 = Q.Dom7

  // Row 1 — Intro: B♭ | A♭ bVII | G♭ bVI | F V
  const r1 = [bar(Bb, [Bb, M]), bar(Bb, [Ab, M]), bar(Bb, [Gb, M]), bar(Bb, [F, M])]

  // Row 2 — A section: B♭ | A♭ bVII | G♭ bVI | D♭ bIII
  const r2 = [bar(Bb, [Bb, M]), bar(Bb, [Ab, M]), bar(Bb, [Gb, M]), bar(Bb, [Db, M])]

  // Row 3 — C♭ bII | B♭m i | C V/V | F V
  const r3 = [bar(Bb, [Cb, M]), bar(Bb, [Bb, m]), bar(Bb, [C, M, F]), bar(Bb, [F, M])]

  // Row 4 — B♭ | A♭ bVII | G♭ bVI | F7 V7
  const r4 = [bar(Bb, [Bb, M]), bar(Bb, [Ab, M]), bar(Bb, [Gb, M]), bar(Bb, [F, dom7])]

  // Row 5 — E°7 viio7/V | F V | E°7 viio7/V | F V
  const r5 = [bar(Bb, [E, d7, F]), bar(Bb, [F, M]), bar(Bb, [E, d7, F]), bar(Bb, [F, M])]

  // Row 6 — C♭ bII | B♭m i | C V/V | F V
  const r6 = [bar(Bb, [Cb, M]), bar(Bb, [Bb, m]), bar(Bb, [C, M, F]), bar(Bb, [F, M])]

  return [...r1, ...r2, ...r3, ...r4, ...r5, ...r6]
}

function makeTyranny(): Bar[] {
  function b(tonic: NoteName, root: NoteName, quality: ChordQuality, chordTonic?: NoteName): Bar {
    const bar = new Bar(4, tonic)
    bar.addChord(0, new ChordName(root, quality, chordTonic ?? tonic))
    return bar
  }
  const M = Q.Major, m = Q.Minor, dim = Q.Diminished
  return [
    b(A, A, m),            // 1  Am  i      (A aeolian)
    b(A, G, M),            // 2  G   ♭VII   (A aeolian)
    b(A, F, M),            // 3  F   ♭VI    (A aeolian)
    b(A, G, M),            // 4  G   ♭VII   (A aeolian)
    b(A, A, m),            // 5  Am  i      (A aeolian)
    b(A, G, M),            // 6  G   ♭VII   (A aeolian)
    b(A, F, M),            // 7  F   ♭VI    (A aeolian)
    b(A, GSharp, dim),     // 8  G#° vii°   (A harmonic minor)
    b(A, A, m),            // 9  Am  i      (A aeolian)
    b(A, G, M),            // 10 G   ♭VII   (A aeolian)
    b(A, FSharp, dim),     // 11 F#° vi°    (A dorian)
    b(A, E, M),            // 12 E   V      (A melodic minor)
    b(A, F, M, C),         // 13 F   IV/♭III (C melodic minor)
    b(A, G, M, C),         // 14 G   V/♭III  (C melodic minor)
    b(A, AFlat, M, C),     // 15 A♭  ♭VI/♭III (C aeolian)
    b(A, BFlat, M),        // 16 B♭  ♭II    (A phrygian)
    b(C, C, M),            // 17 C   I      (C phrygian dominant)
  ]
}

function makeEasternClearing(): Bar[] {
  return [...makeLament(), ...makeLament(), ...makeLament(), ...makeLament()]
}

const PRESETS: { name: string; make: () => Bar[] }[] = [
  { name: 'tyranny', make: makeTyranny },
  { name: 'eastern clearing', make: makeEasternClearing },
  { name: 'zelda', make: makeZeldaOverworld },
]

function makeTemplateBars(): Bar[] {
  return makeTyranny()
}

type PickerTarget = { barIndex: number; beat: number } | null

function chordAtBeat(bar: Bar, beat: number): ChordName | null {
  let cursor = 0
  for (const c of bar.chords) {
    if (beat >= cursor && beat < cursor + c.duration) return c.chordName
    cursor += c.duration
  }
  return null
}

function beatIsChordStart(bar: Bar, beat: number): boolean {
  let cursor = 0
  for (const c of bar.chords) {
    if (cursor === beat) return true
    cursor += c.duration
  }
  return false
}

function App() {
  const [bars, setBars] = useState<Bar[]>(makeTemplateBars)
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [playingPos, setPlayingPos] = useState<{ barIndex: number; beat: number } | null>(null)
  const [bpm, setBpm] = useState(DEFAULT_BPM)
  const [subdivision, setSubdivision] = useState<Subdivision>('beat')
  const [instrument, setInstrument] = useState<Instrument>('piano')
  const [instrumentReady, setInstrumentReady] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [tonicPickerBar, setTonicPickerBar] = useState<number | null>(null)
  const [pickerTab, setPickerTab] = useState<PickerTab>('type')
  const [helpOpen, setHelpOpen] = useState(false)
  const [clearPending, setClearPending] = useState(false)
  const [selectedBars, setSelectedBars] = useState<Set<number>>(new Set())
  const [barClipboard, setBarClipboard] = useState<Bar[]>([])
  const lastPickerKeyRef = useRef<string | null>(null)
  const lastClickedBarRef = useRef<number | null>(null)
  const selectedBarsRef = useRef(selectedBars)
  selectedBarsRef.current = selectedBars
  const barClipboardRef = useRef(barClipboard)
  barClipboardRef.current = barClipboard
  const barOpsRef = useRef<{
    copy: () => void
    cut: () => void
    paste: (pos: 'start' | 'end' | 'before' | 'after') => void
    repeat: () => void
  }>({ copy: () => {}, cut: () => {}, paste: () => {}, repeat: () => {} })
  const barsHistoryRef = useRef<Bar[][]>([])
  const playbackRef = useRef<Playback | null>(null)
  const rafRef = useRef<number>(0)
  const barsRef = useRef(bars)
  barsRef.current = bars
  const bpmRef = useRef(bpm)
  bpmRef.current = bpm
  const subdivisionRef = useRef(subdivision)
  subdivisionRef.current = subdivision
  const instrumentRef = useRef(instrument)
  instrumentRef.current = instrument
  const isPlayingRef = useRef(isPlaying)
  isPlayingRef.current = isPlaying
  const playingPosRef = useRef(playingPos)
  playingPosRef.current = playingPos

  useEffect(() => {
    return () => {
      playbackRef.current?.stop()
      cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => {
    setInstrumentReady(isInstrumentReady(instrument))
    let cancelled = false
    ensureInstrument(instrument).then(() => {
      if (!cancelled) setInstrumentReady(true)
    }).catch(() => {
      if (!cancelled) setInstrumentReady(false)
    })
    return () => { cancelled = true }
  }, [instrument])

  function cloneBar(bar: Bar): Bar {
    const b = new Bar(bar.length, bar.tonic)
    b.chords = bar.chords.map(c => ({ duration: c.duration, chordName: c.chordName }))
    return b
  }

  function modifyBars(updater: (prev: Bar[]) => Bar[]) {
    setBars(prev => {
      const next = updater(prev)
      if (next !== prev) {
        barsHistoryRef.current = [...barsHistoryRef.current.slice(-50), prev]
      }
      return next
    })
  }

  function stopPlayback() {
    playbackRef.current?.stop()
    playbackRef.current = null
    cancelAnimationFrame(rafRef.current)
    setIsPlaying(false)
    setProgress(0)
    setPlayingPos(null)
  }

  const playFrom = useCallback(async (fromBarIndex: number, fromBeat: number = 0) => {
    playbackRef.current?.stop()
    playbackRef.current = null
    cancelAnimationFrame(rafRef.current)

    const currentBars = barsRef.current
    const currentBpm = bpmRef.current
    const pb = await startPlayback(currentBars, currentBpm, fromBarIndex, fromBeat, subdivisionRef.current, instrumentRef.current)
    playbackRef.current = pb
    setIsPlaying(true)

    function tick() {
      if (!playbackRef.current || playbackRef.current !== pb) return
      const realElapsed = pb.ctx.currentTime - pb.startTime
      const elapsed = realElapsed + pb.skippedDuration
      const frac = Math.min(Math.max(elapsed / pb.totalDuration, 0), 1)
      setProgress(frac)
      setPlayingPos(getPlayingPosition(currentBars, elapsed, currentBpm))
      if (realElapsed >= pb.playedDuration) {
        stopPlayback()
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [])

  function togglePlay() {
    if (isPlaying) {
      stopPlayback()
      return
    }
    if (pickerTarget) {
      playFrom(pickerTarget.barIndex, pickerTarget.beat)
    } else if (selectedBars.size > 0) {
      playFrom(Math.min(...selectedBars))
    } else {
      playFrom(0)
    }
  }

  const togglePlayRef = useRef(togglePlay)
  togglePlayRef.current = togglePlay

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey && e.key === 'z' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        const history = barsHistoryRef.current
        if (history.length > 0) {
          const prev = history[history.length - 1]
          barsHistoryRef.current = history.slice(0, -1)
          setBars(prev)
          setPickerTarget(null)
          setTonicPickerBar(null)
          setSelectedBars(new Set())
        }
        return
      }
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        togglePlayRef.current()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    function handleBarKeys(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const isMod = e.ctrlKey || e.metaKey
      if (isMod && e.key === 'c' && selectedBarsRef.current.size > 0) {
        e.preventDefault(); barOpsRef.current.copy()
      } else if (isMod && e.key === 'x' && selectedBarsRef.current.size > 0) {
        e.preventDefault(); barOpsRef.current.cut()
      } else if (isMod && e.key === 'v' && barClipboardRef.current.length > 0) {
        e.preventDefault(); barOpsRef.current.paste('after')
      } else if (isMod && e.key === 'd' && selectedBarsRef.current.size > 0) {
        e.preventDefault(); barOpsRef.current.repeat()
      } else if (e.key === 'Escape' && !isMod && selectedBarsRef.current.size > 0) {
        setSelectedBars(new Set())
        setTonicPickerBar(null)
      }
    }
    document.addEventListener('keydown', handleBarKeys)
    return () => document.removeEventListener('keydown', handleBarKeys)
  }, [])

  function openPicker(barIndex: number, beat: number) {
    if (barIndex < 0 || barIndex >= bars.length) return
    const bar = bars[barIndex]
    if (!bar || beat < 0 || beat >= bar.length) return

    const isNewChord = !beatIsChordStart(bar, beat)

    if (isPlaying) {
      if (isNewChord) stopPlayback()
      else playFrom(barIndex)
    }

    modifyBars(prev => {
      const old = prev[barIndex]
      if (!old) return prev
      if (beatIsChordStart(old, beat)) return prev

      const existing = chordAtBeat(old, beat)
      if (!existing) return prev

      const newBar = new Bar(old.length, old.tonic)
      newBar.chords = old.chords.map(c => ({ duration: c.duration, chordName: c.chordName }))
      newBar.addChord(beat, new ChordName(old.tonic, ChordQuality.Placeholder, old.tonic))
      const updated = [...prev]
      updated[barIndex] = newBar
      return updated
    })

    // Reset to 'type' tab only when targeting a different chord
    const key = `${barIndex}:${beat}`
    if (key !== lastPickerKeyRef.current) {
      setPickerTab('type')
      lastPickerKeyRef.current = key
    }

    setPickerTarget({ barIndex, beat })
    setTonicPickerBar(null)
  }

  function handleBarClick(barIndex: number, shift: boolean, ctrl: boolean) {
    if (shift && lastClickedBarRef.current != null) {
      const min = Math.min(lastClickedBarRef.current, barIndex)
      const max = Math.max(lastClickedBarRef.current, barIndex)
      const range = new Set<number>()
      for (let i = min; i <= max; i++) range.add(i)
      setSelectedBars(range)
      setTonicPickerBar(barIndex)
      setPickerTarget(null)
    } else if (ctrl) {
      setSelectedBars(prev => {
        const next = new Set(prev)
        if (next.has(barIndex)) next.delete(barIndex)
        else next.add(barIndex)
        return next
      })
      lastClickedBarRef.current = barIndex
      setTonicPickerBar(barIndex)
      setPickerTarget(null)
    } else {
      setSelectedBars(new Set([barIndex]))
      lastClickedBarRef.current = barIndex
      setTonicPickerBar(barIndex)
      setPickerTarget(null)
      if (isPlaying) playFrom(barIndex)
    }
  }

  const restartIfPlaying = useCallback(() => {
    if (!isPlayingRef.current || !playingPosRef.current) return
    const bar = playingPosRef.current.barIndex
    playFrom(bar)
  }, [playFrom])

  function handleBpmChange(value: number) {
    setBpm(value)
  }

  const bpmRestartTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!isPlayingRef.current) return
    if (bpmRestartTimer.current) clearTimeout(bpmRestartTimer.current)
    bpmRestartTimer.current = setTimeout(() => restartIfPlaying(), 300)
    return () => { if (bpmRestartTimer.current) clearTimeout(bpmRestartTimer.current) }
  }, [bpm, restartIfPlaying])

  function handleSubdivisionChange(val: Subdivision) {
    setSubdivision(val)
    setTimeout(() => restartIfPlaying(), 0)
  }

  function handleInstrumentChange(val: Instrument) {
    stopAllInstruments()
    setInstrument(val)
    setTimeout(() => restartIfPlaying(), 0)
  }

  function handleNoteSelect(note: string) {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    const bar = bars[pickerTarget.barIndex]
    if (!bar) return
    const existing = chordAtBeat(bar, pickerTarget.beat)
    const quality = existing?.quality ?? ChordQuality.Major
    const prev = prevChordOf(bars, pickerTarget.barIndex, pickerTarget.beat)

    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b) return prevBars
      let cursor = 0
      const newChords = b.chords.map(c => {
        const start = cursor
        cursor += c.duration
        if (start === pickerTarget.beat) {
          return { ...c, chordName: new ChordName(note as NoteName, c.chordName.quality, c.chordName.tonic, undefined, c.chordName.intervals) }
        }
        return c
      })
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })

    playChordPreview(new ChordName(note as NoteName, quality, existing?.tonic ?? bar.tonic), prev ?? undefined, instrument, { nextChord: nextChordOf(bars, pickerTarget.barIndex, pickerTarget.beat) ?? undefined, bpm })
  }

  function handleQualitySelect(quality: ChordQuality) {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    const bar = bars[pickerTarget.barIndex]
    if (!bar) return
    const existing = chordAtBeat(bar, pickerTarget.beat)
    const prev = prevChordOf(bars, pickerTarget.barIndex, pickerTarget.beat)

    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b) return prevBars
      let cursor = 0
      const newChords = b.chords.map(c => {
        const start = cursor
        cursor += c.duration
        if (start === pickerTarget.beat) {
          const cn = c.chordName
          const preserved = cn.intervals?.filter(iv => EXTENSION_INTERVALS.includes(iv)) ?? []
          const newIntervals = preserved.length > 0
            ? [...QUALITY_INTERVALS[quality], ...preserved]
            : undefined
          return { ...c, chordName: new ChordName(cn.root, quality, cn.tonic, cn.bassNote, newIntervals) }
        }
        return c
      })
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })

    if (existing) {
      playChordPreview(new ChordName(existing.root, quality, existing.tonic, existing.bassNote), prev ?? undefined, instrument, { nextChord: nextChordOf(bars, pickerTarget.barIndex, pickerTarget.beat) ?? undefined, bpm })
    }
  }

  function handleBassSelect(note: NoteName | undefined) {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b) return prevBars
      let cursor = 0
      const newChords = b.chords.map(c => {
        const start = cursor
        cursor += c.duration
        if (start === pickerTarget.beat) {
          const cn = c.chordName
          return { ...c, chordName: new ChordName(cn.root, cn.quality, cn.tonic, note, cn.intervals) }
        }
        return c
      })
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })
  }

  function handleTonicSelect(note: NoteName) {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b) return prevBars
      let cursor = 0
      const newChords = b.chords.map(c => {
        const start = cursor
        cursor += c.duration
        if (start === pickerTarget.beat) {
          const cn = c.chordName
          return { ...c, chordName: new ChordName(cn.root, cn.quality, note, cn.bassNote, cn.intervals) }
        }
        return c
      })
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })
  }

  function handleIntervalsChange(intervals: IntervalName[]) {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    const bar = bars[pickerTarget.barIndex]
    const existing = chordAtBeat(bar, pickerTarget.beat)
    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b) return prevBars
      let cursor = 0
      const newChords = b.chords.map(c => {
        const start = cursor
        cursor += c.duration
        if (start === pickerTarget.beat) {
          const cn = c.chordName
          return { ...c, chordName: new ChordName(cn.root, cn.quality, cn.tonic, cn.bassNote, intervals) }
        }
        return c
      })
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })
    if (existing) {
      const prev = prevChordOf(bars, pickerTarget.barIndex, pickerTarget.beat)
      const updated = new ChordName(existing.root, existing.quality, existing.tonic, existing.bassNote, intervals)
      playChordPreview(updated, prev ?? undefined, instrument, { nextChord: nextChordOf(bars, pickerTarget.barIndex, pickerTarget.beat) ?? undefined, bpm })
    }
  }

  function handleDeleteChord() {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b || b.chords.length <= 1) return prevBars
      let cursor = 0
      const idx = b.chords.findIndex(c => {
        const start = cursor
        cursor += c.duration
        return start === pickerTarget.beat
      })
      if (idx < 0) return prevBars
      const extendIdx = idx === 0 ? 1 : idx - 1
      const newChords = b.chords
        .map((c, i) => i === extendIdx ? { ...c, duration: c.duration + b.chords[idx].duration } : c)
        .filter((_, i) => i !== idx)
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })
    closePicker()
  }

  function handleHoverChordPreview(root: NoteName, quality: ChordQuality, tonic: NoteName, bassNote?: NoteName) {
    if (!pickerTarget) return
    const prev = prevChordOf(bars, pickerTarget.barIndex, pickerTarget.beat)
    const next = nextChordOf(bars, pickerTarget.barIndex, pickerTarget.beat)
    playChordPreview(new ChordName(root, quality, tonic, bassNote), prev ?? undefined, instrument, { nextChord: next ?? undefined, bpm })
  }

  function handleChordSelect(root: NoteName, quality: ChordQuality, tonic: NoteName, bassNote?: NoteName) {
    if (!pickerTarget || pickerTarget.barIndex >= bars.length) return
    const bar = bars[pickerTarget.barIndex]
    if (!bar) return
    const prev = prevChordOf(bars, pickerTarget.barIndex, pickerTarget.beat)
    modifyBars(prevBars => {
      const b = prevBars[pickerTarget.barIndex]
      if (!b) return prevBars
      let cursor = 0
      const newChords = b.chords.map(c => {
        const start = cursor
        cursor += c.duration
        if (start === pickerTarget.beat) {
          return { ...c, chordName: new ChordName(root, quality, tonic, bassNote) }
        }
        return c
      })
      const newBar = new Bar(b.length, b.tonic)
      newBar.chords = newChords
      const updated = [...prevBars]
      updated[pickerTarget.barIndex] = newBar
      return updated
    })
    playChordPreview(new ChordName(root, quality, tonic), prev ?? undefined, instrument, { nextChord: nextChordOf(bars, pickerTarget.barIndex, pickerTarget.beat) ?? undefined, bpm })
  }

  function closePicker() {
    setPickerTarget(null)
  }

  function handleClear() {
    if (!clearPending) { setClearPending(true); return }
    modifyBars(() => [])
    setPickerTarget(null)
    setTonicPickerBar(null)
    setSelectedBars(new Set())
    setClearPending(false)
    stopPlayback()
  }

  function addBar() {
    modifyBars(prev => {
      const last = prev[prev.length - 1]
      const tonic = last?.tonic ?? NoteName.C
      const newBar = new Bar(4, tonic)
      newBar.addChord(0, new ChordName(tonic, ChordQuality.Placeholder, tonic))
      return [...prev, newBar]
    })
  }

  function handleTonicChange(barIndex: number, newTonic: NoteName) {
    modifyBars(prev => {
      if (barIndex < 0 || barIndex >= prev.length) return prev
      const old = prev[barIndex]
      const newBar = new Bar(old.length, newTonic)
      newBar.chords = old.chords.map(c => {
        const cn = c.chordName
        const updatedTonic = cn.tonic === old.tonic ? newTonic : cn.tonic
        return { duration: c.duration, chordName: new ChordName(cn.root, cn.quality, updatedTonic, cn.bassNote, cn.intervals) }
      })
      const updated = [...prev]
      updated[barIndex] = newBar
      return updated
    })
  }

  function handleMultiTonicChange(newTonic: NoteName) {
    modifyBars(prev => {
      const next = [...prev]
      for (const idx of selectedBars) {
        if (idx < 0 || idx >= next.length) continue
        const old = next[idx]
        const b = new Bar(old.length, newTonic)
        b.chords = old.chords.map(c => {
          const cn = c.chordName
          const updatedTonic = cn.tonic === old.tonic ? newTonic : cn.tonic
          return { duration: c.duration, chordName: new ChordName(cn.root, cn.quality, updatedTonic, cn.bassNote, cn.intervals) }
        })
        next[idx] = b
      }
      return next
    })
  }

  function copySelectedBars() {
    const sorted = [...selectedBars].sort((a, b) => a - b)
    setBarClipboard(sorted.map(i => cloneBar(bars[i])))
  }

  function deleteSelectedBars() {
    if (bars.length <= selectedBars.size) return
    const toDelete = selectedBars
    const sortedDeleted = [...toDelete].sort((a, b) => a - b)
    function adjustIndex(idx: number): number | null {
      if (toDelete.has(idx)) return null
      return idx - sortedDeleted.filter(d => d < idx).length
    }
    if (pickerTarget) {
      const adjusted = adjustIndex(pickerTarget.barIndex)
      if (adjusted == null) closePicker()
      else if (adjusted !== pickerTarget.barIndex) setPickerTarget({ ...pickerTarget, barIndex: adjusted })
    }
    // Auto-select the bar just before the first deleted bar, or index 0 if none
    const firstDeleted = sortedDeleted[0]
    const autoSelect = firstDeleted > 0 ? firstDeleted - 1 : 0
    modifyBars(prev => prev.filter((_, i) => !toDelete.has(i)))
    setSelectedBars(new Set([autoSelect]))
    setTonicPickerBar(autoSelect)
    lastClickedBarRef.current = autoSelect
  }

  function cutSelectedBars() {
    const sorted = [...selectedBars].sort((a, b) => a - b)
    setBarClipboard(sorted.map(i => cloneBar(bars[i])))
    deleteSelectedBars()
  }

  function pasteBarsAt(position: 'start' | 'end' | 'before' | 'after') {
    if (barClipboard.length === 0) return
    const sorted = [...selectedBars].sort((a, b) => a - b)
    modifyBars(prev => {
      const clones = barClipboard.map(cloneBar)
      if (position === 'start') return [...clones, ...prev]
      if (position === 'end') return [...prev, ...clones]
      if (position === 'before') {
        const insertAt = sorted.length > 0 ? sorted[0] : 0
        return [...prev.slice(0, insertAt), ...clones, ...prev.slice(insertAt)]
      }
      const insertAt = sorted.length > 0 ? sorted[sorted.length - 1] + 1 : prev.length
      return [...prev.slice(0, insertAt), ...clones, ...prev.slice(insertAt)]
    })
  }

  function repeatSelectedBars() {
    if (selectedBars.size === 0) return
    const sorted = [...selectedBars].sort((a, b) => a - b)
    const insertAt = sorted[sorted.length - 1] + 1
    modifyBars(prev => {
      const clones = sorted.map(i => cloneBar(prev[i]))
      return [...prev.slice(0, insertAt), ...clones, ...prev.slice(insertAt)]
    })
  }

  function addBarsAt(barIndex: number, side: 'left' | 'right') {
    modifyBars(prev => {
      const ref = prev[barIndex] ?? prev[prev.length - 1]
      const tonic = ref?.tonic ?? NoteName.C
      const lastChord = ref?.chords[ref.chords.length - 1]
      const defaultChord = lastChord?.chordName ?? new ChordName(NoteName.C, ChordQuality.Major, NoteName.C)
      const newBar = new Bar(4, tonic)
      newBar.addChord(0, defaultChord)
      const insertAt = side === 'left' ? barIndex : barIndex + 1
      return [...prev.slice(0, insertAt), newBar, ...prev.slice(insertAt)]
    })
  }

  function moveBars(fromIndices: number[], toIndex: number) {
    modifyBars(prev => {
      const fromSet = new Set(fromIndices)
      const sortedFrom = [...fromIndices].sort((a, b) => a - b)
      const moved = sortedFrom.map(i => prev[i])
      const remaining = prev.filter((_, i) => !fromSet.has(i))
      const adjustedTo = toIndex - fromIndices.filter(i => i < toIndex).length
      const clamped = Math.max(0, Math.min(adjustedTo, remaining.length))
      return [...remaining.slice(0, clamped), ...moved, ...remaining.slice(clamped)]
    })
    setSelectedBars(new Set())
  }

  function handleDeleteBars() {
    if (selectedBars.size > 1) {
      deleteSelectedBars()
    } else {
      const idx = tonicPickerBar ?? (selectedBars.size === 1 ? [...selectedBars][0] : null)
      if (idx != null) handleDeleteBar(idx)
    }
  }

  function handleDeleteBar(barIndex: number) {
    if (bars.length <= 1) return
    modifyBars(prev => prev.filter((_, i) => i !== barIndex))
    if (pickerTarget) {
      if (pickerTarget.barIndex === barIndex) closePicker()
      else if (pickerTarget.barIndex > barIndex) setPickerTarget({ barIndex: pickerTarget.barIndex - 1, beat: pickerTarget.beat })
    }
    const autoSelect = barIndex > 0 ? barIndex - 1 : 0
    setSelectedBars(new Set([autoSelect]))
    setTonicPickerBar(autoSelect)
    lastClickedBarRef.current = autoSelect
  }

  barOpsRef.current = { copy: copySelectedBars, cut: cutSelectedBars, paste: pasteBarsAt, repeat: repeatSelectedBars }

  const currentChord = pickerTarget && pickerTarget.barIndex < bars.length
    ? chordAtBeat(bars[pickerTarget.barIndex], pickerTarget.beat)
    : null
  const initialNote = currentChord?.root ?? null
  const initialQuality = currentChord?.quality ?? ChordQuality.Major
  const currentBarTonic: NoteName = pickerTarget && pickerTarget.barIndex < bars.length
    ? bars[pickerTarget.barIndex].tonic
    : NoteName.C
  const currentChordTonic: NoteName = currentChord?.tonic ?? currentBarTonic
  const currentBassNote: NoteName | undefined = currentChord?.bassNote

  const allBarSegments = useMemo(() => detectAllBarSegments(bars), [bars])

  const currentBarMode = useMemo(() => {
    if (!pickerTarget) return null
    const segments = allBarSegments[pickerTarget.barIndex] ?? []
    const segment = segments.find(s => s.tonic === currentChordTonic) ?? segments[0]
    return segment?.mode ?? null
  }, [allBarSegments, pickerTarget, currentChordTonic])

  const prevChord = pickerTarget ? prevChordOf(bars, pickerTarget.barIndex, pickerTarget.beat) : null
  const prevIsPlaceholder = prevChord?.quality === ChordQuality.Placeholder
  const prevChordForSearch = prevIsPlaceholder ? null : prevChord
  const prevChordTones = prevChordForSearch ? getChordToneChromas(prevChordForSearch.root, prevChordForSearch.quality, prevChordForSearch.intervals) : undefined
  const nextChord = pickerTarget ? nextChordOf(bars, pickerTarget.barIndex, pickerTarget.beat) : null
  const nextIsPlaceholder = nextChord?.quality === ChordQuality.Placeholder
  const nextChordRoot = !nextIsPlaceholder ? nextChord?.root : undefined
  const nextChordQuality = !nextIsPlaceholder ? nextChord?.quality : undefined
  const nextChordBass = !nextIsPlaceholder ? (nextChord?.bassNote ?? nextChord?.root) : undefined
  const nextChordTonic = !nextIsPlaceholder ? nextChord?.tonic : undefined

  const barLabel = playingPos ? `${playingPos.barIndex + 1}` : '—'
  const beatLabel = playingPos ? `${playingPos.beat + 1}` : '—'

  const subdivisionOptions: [Subdivision, string][] = [
    ['whole', 'single'], ['beat', 'per beat'], ['eighth', '×2'], ['triplet', '×3'], ['sixteenth', '×4'],
    ['doubleGallop', 'gallop'], ['swing', 'swing'], ['bleed', 'bleed'],
  ]
  const instrumentOptions: [Instrument, string][] = [
    ['piano', 'piano'], ['strings', 'strings'], ['retro', 'retro'], ['marimba', 'marimba'],
  ]

  const toggleBtnClass = (active: boolean) =>
    `flex-1 text-[13px] py-1.5 rounded border transition-colors ${
      active
        ? 'bg-neutral-700 dark:bg-neutral-200 text-white dark:text-neutral-900 border-neutral-700 dark:border-neutral-200'
        : 'bg-white dark:bg-neutral-700 text-neutral-500 dark:text-neutral-400 border-neutral-300 dark:border-neutral-500 hover:border-neutral-400 dark:hover:border-neutral-400'
    }`

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100">
      <header className="w-full px-6 py-4 border-b border-neutral-200 dark:border-neutral-700 flex items-center gap-2 shrink-0">
        <span className="text-lg font-semibold tracking-wide">chord explorer</span>
        <div className="flex items-center gap-1 ml-4">
          {PRESETS.map(p => (
            <button
              key={p.name}
              onClick={() => { stopPlayback(); modifyBars(() => p.make()) }}
              className="text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors px-2 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700"
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {clearPending ? (
            <>
              <span className="text-[13px] text-neutral-500 dark:text-neutral-400">are you sure?</span>
              <button
                onClick={handleClear}
                className="text-[13px] text-red-500 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300 border border-red-400 dark:border-red-500 hover:border-red-500 dark:hover:border-red-400 rounded px-3 py-1 transition-colors"
              >
                yes, clear
              </button>
              <button
                onClick={() => setClearPending(false)}
                className="text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 border border-neutral-300 dark:border-neutral-500 rounded px-3 py-1 transition-colors"
              >
                cancel
              </button>
            </>
          ) : (
            <button
              onClick={handleClear}
              className="text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors border border-neutral-300 dark:border-neutral-500 rounded px-3 py-1 hover:border-neutral-400 dark:hover:border-neutral-400"
            >
              clear
            </button>
          )}
          <button
            onClick={() => setHelpOpen(true)}
            className="text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors border border-neutral-300 dark:border-neutral-500 rounded px-3 py-1 hover:border-neutral-400 dark:hover:border-neutral-400"
          >
            help
          </button>
        </div>
      </header>
      {helpOpen && <HelpPage onClose={() => setHelpOpen(false)} />}
      <div className="flex flex-1 min-h-0">
        <div className="flex flex-col flex-1 min-w-0">
          <main className="flex flex-col flex-1 overflow-auto scroll-pt-12">
            <ProgressionView
              bars={bars}
              onAddBar={addBar}
              onAddChord={openPicker}
              onBarClick={handleBarClick}
              pickerTarget={pickerTarget}
              playingPosition={playingPos}
              activeBarIndex={tonicPickerBar}
              selectedBars={selectedBars}
              barClipboard={barClipboard}
              onCopy={copySelectedBars}
              onCut={cutSelectedBars}
              onPaste={pasteBarsAt}
              onDelete={handleDeleteBars}
              onRepeat={repeatSelectedBars}
              onAddBars={addBarsAt}
              onMoveBars={moveBars}
            />
          </main>
          {pickerTarget && (
            <ChordPicker
              onClose={closePicker}
              onNoteSelect={handleNoteSelect}
              onQualitySelect={handleQualitySelect}
              onBassSelect={handleBassSelect}
              onTonicSelect={handleTonicSelect}
              onDeleteChord={handleDeleteChord}
              onChordSelect={handleChordSelect}
              onPlayPreview={handleHoverChordPreview}
              onIntervalsChange={handleIntervalsChange}
              initialNote={initialNote}
              initialIntervals={currentChord?.intervals}
              initialQuality={initialQuality}
              currentBass={currentBassNote}
              currentTonic={currentChordTonic}
              barTonic={currentBarTonic}
              barModeName={currentBarMode}
              prevChordTones={prevChordTones}
              prevChord={prevChordForSearch ?? undefined}
              nextChordRoot={nextChordRoot}
              nextChordQuality={nextChordQuality}
              nextChordBass={nextChordBass}
              nextChordTonic={nextChordTonic}
              activeTab={pickerTab}
              onTabChange={setPickerTab}
            />
          )}
          {tonicPickerBar != null && bars[tonicPickerBar] && (
            <TonicPicker
              barIndex={tonicPickerBar}
              selectedBars={selectedBars}
              bars={bars}
              onSelect={selectedBars.size > 1 ? handleMultiTonicChange : t => handleTonicChange(tonicPickerBar, t)}
              onClose={() => { setTonicPickerBar(null); setSelectedBars(new Set()) }}
            />
          )}
          <div className="px-6 py-2.5 border-t border-neutral-200 dark:border-neutral-700 flex items-center gap-3 shrink-0">
            <button
              onClick={togglePlay}
              disabled={!instrumentReady && !isPlaying}
              className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors text-[13px] ${
                !instrumentReady && !isPlaying
                  ? 'border-neutral-200 dark:border-neutral-600 text-neutral-300 dark:text-neutral-600 cursor-not-allowed'
                  : 'border-neutral-300 dark:border-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700'
              }`}
            >
              {!instrumentReady && !isPlaying ? '⏳' : isPlaying ? '⏹' : '▶'}
            </button>
            <div className="flex-1 max-w-sm h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-neutral-500 dark:bg-neutral-400 rounded-full"
                style={{ width: `${progress * 100}%`, transition: isPlaying ? 'none' : 'width 0.2s' }}
              />
            </div>
            <span className="text-[13px] font-mono text-neutral-600 dark:text-neutral-300 tabular-nums shrink-0">
              {barLabel} · {beatLabel} <span className="text-neutral-400 dark:text-neutral-500">/ {bars.length}</span>
            </span>
        <button
          onClick={() => setSettingsOpen(prev => !prev)}
              className={`ml-auto w-8 h-8 flex items-center justify-center rounded-full border transition-colors text-[16px] ${
                settingsOpen
                  ? 'border-neutral-400 dark:border-neutral-400 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200'
                  : 'border-neutral-300 dark:border-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-400 dark:text-neutral-500'
              }`}
              title="Settings"
            >
              ⚙
            </button>
          </div>
        </div>
        {settingsOpen && (
          <aside className="w-52 shrink-0 border-l border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 flex flex-col overflow-y-auto">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-700">
              <span className="text-[12px] font-medium text-neutral-700 dark:text-neutral-200">settings</span>
            </div>
            <div className="flex flex-col gap-5 px-4 py-4">
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-neutral-500 dark:text-neutral-400 tracking-wider">tempo</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={bpm || ''}
                    onChange={e => {
                      const v = e.target.value.replace(/[^0-9]/g, '')
                      handleBpmChange(v === '' ? 0 : parseInt(v))
                    }}
                    onBlur={() => { if (bpm < 1) setBpm(1) }}
                    className="w-full text-[14px] font-mono text-center bg-white dark:bg-neutral-700 border border-neutral-300 dark:border-neutral-500 rounded-md px-2 py-1.5 text-neutral-700 dark:text-neutral-200 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 focus:ring-1 focus:ring-neutral-300 dark:focus:ring-neutral-500"
                  />
                  <span className="text-[13px] text-neutral-400 dark:text-neutral-500 shrink-0">bpm</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-neutral-500 dark:text-neutral-400 tracking-wider">subdivision</span>
                <div className="flex flex-col gap-1">
                  {subdivisionOptions.map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => handleSubdivisionChange(val)}
                      className={toggleBtnClass(subdivision === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-neutral-500 dark:text-neutral-400 tracking-wider">instrument</span>
                <div className="flex flex-col gap-1">
                  {instrumentOptions.map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => handleInstrumentChange(val)}
                      className={toggleBtnClass(instrument === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}

export default App
