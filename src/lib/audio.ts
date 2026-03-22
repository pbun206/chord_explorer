import { Note } from 'tonal'
import type { Bar, ChordName } from './types.ts'
import { noteToAscii } from './types.ts'
import { Soundfont } from 'smplr'
import { CHORD_TONE_INTERVALS, INTERVAL_SEMITONES } from './chordData.ts'

/** Semitone offsets for a chord, using custom intervals when set.
 *  Extensions (9ths, 11ths, 13ths) are stripped for audio playback. */
function chordSemitones(cn: ChordName): number[] {
  const raw = cn.intervals
    ? cn.intervals.map(iv => INTERVAL_SEMITONES[iv])
    : (CHORD_TONE_INTERVALS[cn.quality] ?? [0, 4, 7])
  return raw.filter(s => s <= 12)
}

export type Subdivision = 'whole' | 'beat' | 'eighth' | 'triplet' | 'sixteenth' | 'quintuplet' | 'doubleGallop' | 'swing' | 'bleed'
export type Instrument = 'piano' | 'strings' | 'retro' | 'marimba'

/** Beat fractions per attack (sum to 1). null = no subdivision. */
const SUB_PATTERN: Record<Subdivision, number[] | null> = {
  whole: null,
  beat: [1],
  eighth: [0.5, 0.5],
  triplet: [1/3, 1/3, 1/3],
  sixteenth: [0.25, 0.25, 0.25, 0.25],
  quintuplet: [0.2, 0.2, 0.2, 0.2, 0.2],
  doubleGallop: [0.5, 0.25, 0.25],
  swing: [2/3, 1/3],
  bleed: null,
}

const INSTRUMENT_MAP: Record<Instrument, string> = {
  piano: 'acoustic_grand_piano',
  strings: 'string_ensemble_1',
  retro: 'lead_1_square',
  marimba: 'marimba',
}

type SmplrInstrument = Soundfont

let ctx: AudioContext | null = null
const instrumentCache = new Map<Instrument, SmplrInstrument>()
const loadingPromises = new Map<Instrument, Promise<SmplrInstrument>>()

let previewGeneration = 0
let previewStopFn: (() => void) | null = null

function getAudioContext(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  return ctx
}

export async function ensureInstrument(instrument: Instrument): Promise<SmplrInstrument> {
  const cached = instrumentCache.get(instrument)
  if (cached) return cached

  const existing = loadingPromises.get(instrument)
  if (existing) return existing

  const audioCtx = getAudioContext()
  if (audioCtx.state === 'suspended') await audioCtx.resume()

  const inst = new Soundfont(audioCtx, { instrument: INSTRUMENT_MAP[instrument] })

  const promise = inst.load.then(() => {
    instrumentCache.set(instrument, inst)
    loadingPromises.delete(instrument)
    return inst
  })
  loadingPromises.set(instrument, promise)
  return promise
}

export function isInstrumentReady(instrument: Instrument): boolean {
  return instrumentCache.has(instrument)
}

export function stopAllInstruments() {
  for (const inst of instrumentCache.values()) {
    try { inst.stop() } catch { /* ignore */ }
  }
}

// ── Bass voice leading ────────────────────────────────────────────────────

/** Target register for bass voice leading (A2). */
const CENTER_BASS_MIDI = 45

/** Nearest MIDI note with pitch class `pc` to `anchor`. */
function pcToNearestMidi(pc: number, anchor: number): number {
  return pc + Math.round((anchor - pc) / 12) * 12
}

/**
 * Compute bass MIDI with voice-leading heuristics:
 * - Within a major third of prevMidi: always use nearest (smooth step)
 * - Larger leap: prefer the octave closer to CENTER_BASS_MIDI
 */
function smartBassMidi(chord: ChordName, prevMidi: number): number {
  const bassName = chord.bassNote ?? chord.root
  const bassPc = Note.chroma(noteToAscii(bassName))
  if (bassPc == null) return prevMidi

  const nearest = pcToNearestMidi(bassPc, prevMidi)
  if (Math.abs(nearest - prevMidi) <= 4) {
    // Clamp to bass register: if a smooth step still lands above A3, prefer octave below
    const clamped = nearest > CENTER_BASS_MIDI + 12 ? nearest - 12 : nearest
    return clamped >= CENTER_BASS_MIDI - 12 ? clamped : nearest
  }

  // Leap > major third: pick octave that sits closer to center register
  const towardCenter = pcToNearestMidi(bassPc, CENTER_BASS_MIDI)
  if (Math.abs(towardCenter - CENTER_BASS_MIDI) < Math.abs(nearest - CENTER_BASS_MIDI)) {
    return towardCenter
  }
  return nearest
}

/**
 * For a large leap (> octave), find a chord tone of the current chord
 * closest to `target` — used as a walk-in approach note.
 */
function approachNoteMidi(semitones: number[], rootMidi: number, target: number): number {
  const rootPc = ((rootMidi % 12) + 12) % 12
  const candidates = semitones.map(s => {
    const pc = (rootPc + s) % 12
    return pcToNearestMidi(pc, target)
  })
  return candidates.reduce((best, m) =>
    Math.abs(m - target) < Math.abs(best - target) ? m : best
  )
}

function voiceLeadUpperMidi(semitones: number[], rootMidi: number, prevMidi: number[] | null): number[] {
  if (semitones.length === 0) return []
  const rootPc = ((rootMidi % 12) + 12) % 12
  // Unique pitch classes, sorted
  const pcs = [...new Set(semitones.map(s => (rootPc + s) % 12))].sort((a, b) => a - b)

  // Triads span ~a 6th (9 st), 7th chords span ~a 13th (21 st)
  const has7th = semitones.some(s => s >= 9 && s <= 11)
  const maxSpan = has7th ? 21 : 9

  // Build closed voicing: stack notes upward from the bottom pitch class
  const targetCenter = prevMidi && prevMidi.length > 0
    ? prevMidi.reduce((a, b) => a + b, 0) / prevMidi.length
    : 62
  const targetBottom = targetCenter - maxSpan / 2
  const pc0 = pcs[0]
  let bottom = pc0 + Math.round((targetBottom - pc0) / 12) * 12

  let result: number[] = []
  let prev = bottom - 1
  for (const pc of pcs) {
    let m = pc + Math.floor((bottom - pc) / 12) * 12
    while (m <= prev) m += 12
    result.push(m)
    prev = m
  }

  // Nudge whole voicing into a sensible register (C3–C6)
  while (result[result.length - 1] > 84) result = result.map(m => m - 12)
  while (result[0] < 48) result = result.map(m => m + 12)

  return result
}

export interface Playback {
  stop(): void
  totalDuration: number
  playedDuration: number
  skippedDuration: number
  startTime: number
  ctx: AudioContext
}

export async function startPlayback(
  bars: Bar[], bpm: number, fromBarIndex: number = 0, fromBeat: number = 0,
  subdivision: Subdivision = 'whole', instrument: Instrument = 'piano',
): Promise<Playback> {
  const audioCtx = getAudioContext()
  if (audioCtx.state === 'suspended') await audioCtx.resume()
  const inst = await ensureInstrument(instrument)

  const beatDur = 60 / bpm
  const pattern = SUB_PATTERN[subdivision]

  let totalDuration = 0
  for (const bar of bars) {
    for (const chord of bar.chords) totalDuration += chord.duration * beatDur
  }

  // Pre-compute smart bass MIDI for every chord in order (global voice leading chain)
  interface BassEntry { midi: number; semitones: number[]; rootMidi: number }
  const bassEntries: BassEntry[] = []
  let prevBassTracked = CENTER_BASS_MIDI
  for (const bar of bars) {
    for (const c of bar.chords) {
      const rootMidi = Note.midi(noteToAscii(c.chordName.root) + '4') ?? 60
      const sem = chordSemitones(c.chordName)
      if (sem.length === 0) {
        // Silence (e.g. placeholder) — hold bass position so voice leading chains across it
        bassEntries.push({ midi: prevBassTracked, semitones: [], rootMidi })
      } else {
        const bMidi = smartBassMidi(c.chordName, prevBassTracked)
        bassEntries.push({ midi: bMidi, semitones: sem, rootMidi })
        prevBassTracked = bMidi
      }
    }
  }

  // Skip entire bars before fromBarIndex
  let skippedDuration = 0
  for (let i = 0; i < fromBarIndex && i < bars.length; i++) {
    for (const chord of bars[i].chords) skippedDuration += chord.duration * beatDur
  }

  // Advance chord index to fromBarIndex
  let chordIdx = 0
  for (let i = 0; i < fromBarIndex && i < bars.length; i++) {
    chordIdx += bars[i].chords.length
  }

  const t0 = audioCtx.currentTime + 0.1
  let t = t0
  let prevMidi: number[] | null = null
  const stopHandles: Array<(time?: number) => void> = []

  // Bleed polymeter phase — persists across chord/bar boundaries
  const BLEED_FRACS = [1/8, 1/8, 1/4, 1/4]
  const BLEED_CYCLE = BLEED_FRACS.reduce((a, b) => a + b, 0) * beatDur  // 3/4 beat
  let bleedPhase = 0
  // Advance phase for bars skipped before fromBarIndex
  if (subdivision === 'bleed') {
    for (let i = 0; i < fromBarIndex && i < bars.length; i++)
      for (const c of bars[i].chords)
        bleedPhase = (bleedPhase + c.duration * beatDur) % BLEED_CYCLE
  }

  for (let i = fromBarIndex; i < bars.length; i++) {
    const inStartBar = i === fromBarIndex
    let beatCursor = 0

    for (const chord of bars[i].chords) {
      const chordEnd = beatCursor + chord.duration
      const dur = chord.duration * beatDur

      // In the starting bar, skip chords that end at or before fromBeat
      if (inStartBar && chordEnd <= fromBeat) {
        skippedDuration += dur
        if (subdivision === 'bleed') bleedPhase = (bleedPhase + dur) % BLEED_CYCLE
        beatCursor = chordEnd
        chordIdx++
        continue
      }

      const { midi: currentBass, semitones, rootMidi } = bassEntries[chordIdx]
      const nextBassEntry = chordIdx + 1 < bassEntries.length ? bassEntries[chordIdx + 1] : null
      const leap = nextBassEntry != null ? Math.abs(nextBassEntry.midi - currentBass) : 0
      const needsApproach = leap > 12 && semitones.length > 0

      // Approach note: chord tone of current chord closest to midpoint toward next bass
      let approachMidi: number | null = null
      if (needsApproach && nextBassEntry != null) {
        const midpoint = (currentBass + nextBassEntry.midi) / 2
        approachMidi = approachNoteMidi(semitones, rootMidi, midpoint)
      }

      const upperMidi = voiceLeadUpperMidi(semitones, rootMidi, prevMidi)
      const upperVelocity = 75

      const startBass = (note: number, time: number, duration: number) => {
        if (semitones.length === 0) return
        stopHandles.push(inst.start({ note, time, duration, velocity: 75 }))
        stopHandles.push(inst.start({ note: note - 12, time, duration, velocity: 55 }))
      }

      if (subdivision === 'bleed') {
        // Polymeter: [32nd, 32nd, 16th, 16th] = [1/8, 1/8, 1/4, 1/4] of a beat
        // Phase is maintained across chord boundaries — cycle never resets
        const totalDur = chord.duration * beatDur
        // Find position in cycle at chord start
        let cyclePhase = bleedPhase
        let patIdx = 0
        while (cyclePhase >= BLEED_FRACS[patIdx % BLEED_FRACS.length] * beatDur) {
          cyclePhase -= BLEED_FRACS[patIdx % BLEED_FRACS.length] * beatDur
          patIdx++
        }
        // First note: play remaining portion of the current cycle note
        let offset = 0
        const firstDur = BLEED_FRACS[patIdx % BLEED_FRACS.length] * beatDur - cyclePhase
        const firstSubDur = Math.min(firstDur, totalDur)
        startBass(currentBass, t, firstSubDur)
        for (const m of upperMidi)
          stopHandles.push(inst.start({ note: m, time: t, duration: firstSubDur, velocity: upperVelocity }))
        offset += firstDur
        patIdx++
        // Remaining notes
        while (offset < totalDur - 0.001) {
          const frac = BLEED_FRACS[patIdx % BLEED_FRACS.length]
          const subDur = Math.min(frac * beatDur, totalDur - offset)
          startBass(currentBass, t + offset, subDur)
          for (const m of upperMidi)
            stopHandles.push(inst.start({ note: m, time: t + offset, duration: subDur, velocity: upperVelocity }))
          offset += frac * beatDur
          patIdx++
        }
        bleedPhase = (bleedPhase + totalDur) % BLEED_CYCLE
        t += totalDur
      } else if (!pattern || pattern.length === 0) {
        if (needsApproach && approachMidi != null) {
          const halfDur = dur / 2
          startBass(currentBass, t, halfDur)
          startBass(approachMidi, t + halfDur, halfDur)
        } else {
          startBass(currentBass, t, dur)
        }
        for (const m of upperMidi) {
          stopHandles.push(inst.start({ note: m, time: t, duration: dur, velocity: upperVelocity }))
        }
        t += dur
      } else {
        // Approach note kicks in at the halfway beat of the chord
        const halfBeat = chord.duration / 2
        let offset = 0
        for (let b = 0; b < chord.duration; b++) {
          const absoluteBeat = beatCursor + b
          const skipBeat = inStartBar && absoluteBeat < fromBeat
          const bassNote = (needsApproach && approachMidi != null && b >= halfBeat)
            ? approachMidi
            : currentBass
          for (const frac of pattern) {
            const subDur = frac * beatDur
            if (skipBeat) {
              skippedDuration += subDur
            } else {
              startBass(bassNote, t + offset, subDur)
              for (const m of upperMidi) {
                stopHandles.push(inst.start({ note: m, time: t + offset, duration: subDur, velocity: upperVelocity }))
              }
              offset += subDur
            }
          }
        }
        t += offset
      }

      prevMidi = upperMidi
      beatCursor = chordEnd
      chordIdx++
    }
  }

  return {
    stop: () => {
      for (const fn of stopHandles) { try { fn() } catch { /* already stopped */ } }
      try { inst.stop() } catch { /* fallback cleanup */ }
    },
    totalDuration,
    playedDuration: t - t0,
    skippedDuration,
    startTime: t0,
    ctx: audioCtx,
  }
}

export function getPlayingPosition(bars: Bar[], elapsed: number, bpm: number): { barIndex: number; beat: number } | null {
  const beatDur = 60 / bpm
  let t = 0
  for (let bi = 0; bi < bars.length; bi++) {
    let beatCursor = 0
    for (const chord of bars[bi].chords) {
      const dur = chord.duration * beatDur
      if (elapsed < t + dur) {
        const beatsIntoChord = Math.floor((elapsed - t) / beatDur)
        return { barIndex: bi, beat: beatCursor + beatsIntoChord }
      }
      t += dur
      beatCursor += chord.duration
    }
  }
  return null
}


export async function playChordPreview(
  chord: ChordName,
  prevChord?: ChordName,
  instrument: Instrument = 'piano',
  opts?: { nextChord?: ChordName; bpm?: number }
): Promise<void> {
  // Cancel any in-progress preview
  previewStopFn?.()
  previewStopFn = null
  const gen = ++previewGeneration

  const audioCtx = getAudioContext()
  if (audioCtx.state === 'suspended') await audioCtx.resume()
  const inst = await ensureInstrument(instrument)

  // Bail if superseded while loading
  if (gen !== previewGeneration) return

  // Kill any notes still ringing from previous previews
  try { inst.stop() } catch { /* ignore */ }

  const bpm = opts?.bpm ?? 120
  const beatDur = 60 / bpm
  const oneBeat = beatDur
  const twoBeats = beatDur * 2

  const t0 = audioCtx.currentTime
  let prevMidi: number[] | null = null
  const hasPrev = !!prevChord

  const stopHandles: Array<(time?: number) => void> = []
  let nextTimeout: ReturnType<typeof setTimeout> | null = null

  previewStopFn = () => {
    for (const fn of stopHandles) { try { fn() } catch { /* already stopped */ } }
    if (nextTimeout != null) { clearTimeout(nextTimeout); nextTimeout = null }
    previewStopFn = null
  }

  // Bass positions via smart voice leading
  const prevBassPos = prevChord ? smartBassMidi(prevChord, CENTER_BASS_MIDI) : CENTER_BASS_MIDI
  const thisBassPos = smartBassMidi(chord, prevBassPos)

  const startBass = (note: number, time: number, duration: number) => {
    stopHandles.push(inst.start({ note, time, duration, velocity: 75 }))
    stopHandles.push(inst.start({ note: note - 12, time, duration, velocity: 60 }))
  }

  // 1. Prev chord at t0 (1 beat)
  if (prevChord) {
    const pRoot = Note.midi(noteToAscii(prevChord.root) + '4')
    if (pRoot != null) {
      const pIntervals = chordSemitones(prevChord)
      const pUpper = voiceLeadUpperMidi(pIntervals, pRoot, null)
      startBass(prevBassPos, t0 + 0.01, oneBeat)
      for (const m of pUpper) {
        stopHandles.push(inst.start({ note: m, time: t0 + 0.01, duration: oneBeat, velocity: 95 }))
      }
      prevMidi = pUpper
    }
  }

  // 2. New chord: at t0+oneBeat if prev, else t0 (2 beats)
  const rootM = Note.midi(noteToAscii(chord.root) + '4')
  let upperMidi: number[] = []
  if (rootM != null) {
    const intervals = chordSemitones(chord)
    upperMidi = voiceLeadUpperMidi(intervals, rootM, prevMidi)
    const t1 = t0 + 0.01 + (hasPrev ? oneBeat : 0)
    startBass(thisBassPos, t1, twoBeats)
    for (const m of upperMidi) {
      stopHandles.push(inst.start({ note: m, time: t1, duration: twoBeats, velocity: 95 }))
    }
  }

  // 3. Next chord: at t1 + twoBeats (1 beat), via setTimeout
  const nextChord = opts?.nextChord
  if (nextChord && rootM != null) {
    const capturedUpperMidi = upperMidi
    const capturedThisBass = thisBassPos
    nextTimeout = setTimeout(async () => {
      if (audioCtx.state === 'suspended') await audioCtx.resume()
      const rootNext = Note.midi(noteToAscii(nextChord.root) + '4')
      if (rootNext == null) return
      const nextBassPos = smartBassMidi(nextChord, capturedThisBass)
      const nextIntervals = chordSemitones(nextChord)
      const upperNext = voiceLeadUpperMidi(nextIntervals, rootNext, capturedUpperMidi)
      const now = audioCtx.currentTime + 0.01
      startBass(nextBassPos, now, oneBeat)
      for (const m of upperNext) {
        stopHandles.push(inst.start({ note: m, time: now, duration: oneBeat, velocity: 95 }))
      }
      nextTimeout = null
    }, ((hasPrev ? oneBeat : 0) + twoBeats) * 1000)
  }
}
