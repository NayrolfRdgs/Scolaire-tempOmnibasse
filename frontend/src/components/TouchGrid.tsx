// ============================================================
// TouchGrid.tsx — Grille tactile polyphonique avec glissement continu
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import type { TouchEvent as OmniTouchEvent, WsEvent } from '../types'
import { browserSynth, SOUND_BANKS } from '../audioSynthesizer'
import { useInstrumentSettings } from '../instrumentSettings'
import { colors } from '../theme'
import {
  BANK_CHANGE_EVENT,
  KonamiDetector,
  ONE_MORE_TIME_BANK,
  ONE_MORE_TIME_BPM,
  ONE_MORE_TIME_SEQUENCE,
  playSequence,
} from '../konami'

const SECTIONS = 6

const STRING_INFO = [
  { id: 0, note: 'G2', label: 'Corde 1 (G2)' },
  { id: 1, note: 'D2', label: 'Corde 2 (D2)' },
  { id: 2, note: 'A1', label: 'Corde 3 (A1)' },
  { id: 3, note: 'E1', label: 'Corde 4 (E1)' },
]

const KEY_MAP: Record<string, { string: number; section: number }> = {
  'w': { string: 3, section: 0 },
  'x': { string: 3, section: 1 },
  'c': { string: 3, section: 2 },
  'v': { string: 3, section: 3 },
  'b': { string: 3, section: 4 },
  'n': { string: 3, section: 5 },

  's': { string: 2, section: 0 },
  'd': { string: 2, section: 1 },
  'f': { string: 2, section: 2 },
  'g': { string: 2, section: 3 },
  'h': { string: 2, section: 4 },
  'j': { string: 2, section: 5 },

  'e': { string: 1, section: 0 },
  'r': { string: 1, section: 1 },
  't': { string: 1, section: 2 },
  'y': { string: 1, section: 3 },
  'u': { string: 1, section: 4 },
  'i': { string: 1, section: 5 },

  '3': { string: 0, section: 0 },
  '4': { string: 0, section: 1 },
  '5': { string: 0, section: 2 },
  '6': { string: 0, section: 3 },
  '7': { string: 0, section: 4 },
  '8': { string: 0, section: 5 },
}

const padKey = (string: number, section: number) => `${string}_${section}`

interface PointerNote {
  string: number
  section: number
  pos: number
  voiceId: string
}

interface Props {
  sendEvent: (e: WsEvent) => void
  lastMessage: WsEvent | null
}

export default function TouchGrid({ sendEvent, lastMessage }: Props) {
  const { audio_output } = useInstrumentSettings()
  const [activePads, setActivePads] = useState<Set<string>>(new Set())
  const [konamiPlaying, setKonamiPlaying] = useState(false)

  // Le backend joue par défaut. Le synthé local ne sert que de test, ou en
  // complément si l'option « both » est choisie. On garde un ref pour que les
  // gestionnaires (pointers, clavier, WebSocket) ne captent pas une valeur périmée.
  const playLocalRef = useRef(audio_output !== 'backend')
  useEffect(() => {
    playLocalRef.current = audio_output !== 'backend'
    if (audio_output === 'backend') browserSynth.allNotesOff()
  }, [audio_output])

  const localNoteOn = useCallback((string: number, section: number, voiceId: string) => {
    if (playLocalRef.current) browserSynth.noteOn(string, section, voiceId)
  }, [])

  const localNoteSlide = useCallback((string: number, section: number, voiceId: string) => {
    if (playLocalRef.current) browserSynth.noteSlide(string, section, voiceId)
  }, [])

  const localNoteOff = useCallback((voiceId: string) => {
    if (playLocalRef.current) browserSynth.noteOff(voiceId)
  }, [])

  // Un pavé peut être maintenu par plusieurs sources en même temps
  // (un doigt + une touche clavier + le matériel, par exemple).
  const heldPadsRef = useRef<Map<string, Set<string>>>(new Map())
  const pointersRef = useRef<Map<number, PointerNote>>(new Map())
  const hardwarePadRef = useRef<Map<number, string>>(new Map())
  const konamiRef = useRef({
    detector: new KonamiDetector(),
    stop: null as (() => void) | null,
  })
  const konamiDownRef = useRef<Set<string>>(new Set())

  const holdPad = useCallback((key: string, voiceId: string) => {
    const holders = heldPadsRef.current.get(key) ?? new Set<string>()
    holders.add(voiceId)
    heldPadsRef.current.set(key, holders)
    setActivePads(new Set(heldPadsRef.current.keys()))
  }, [])

  const releasePad = useCallback((key: string, voiceId: string) => {
    const holders = heldPadsRef.current.get(key)
    if (!holders) return
    holders.delete(voiceId)
    if (holders.size === 0) heldPadsRef.current.delete(key)
    setActivePads(new Set(heldPadsRef.current.keys()))
  }, [])

  // Événements reçus depuis le WebSocket (matériel)
  useEffect(() => {
    if (!lastMessage || lastMessage.type !== 'touch') return
    const ev = lastMessage as OmniTouchEvent
    const voiceId = `hw:${ev.string}`
    const key = padKey(ev.string, ev.section)

    if (ev.state === 'down' || ev.state === 'move') {
      const previous = hardwarePadRef.current.get(ev.string)
      if (previous && previous !== key) releasePad(previous, voiceId)
      holdPad(key, voiceId)
      hardwarePadRef.current.set(ev.string, key)
      localNoteSlide(ev.string, ev.section + (ev.pos ?? 0.5), voiceId)
    } else {
      const previous = hardwarePadRef.current.get(ev.string)
      if (previous) releasePad(previous, voiceId)
      hardwarePadRef.current.delete(ev.string)
      localNoteOff(voiceId)
    }
  }, [lastMessage, holdPad, releasePad, localNoteSlide, localNoteOff])

  // Détection robuste des coordonnées même lors du glissement dans les marges ou entre touches
  const getCellFromPoint = (clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY)
    let pad = el?.closest('[data-pad]') as HTMLElement | null

    // Si on survole l'espace entre deux touches, chercher la ligne de corde la plus proche
    if (!pad) {
      const row = el?.closest('[data-string-row]') as HTMLElement | null
      if (row) {
        const pads = Array.from(row.querySelectorAll('[data-pad]')) as HTMLElement[]
        for (const p of pads) {
          const r = p.getBoundingClientRect()
          if (clientX >= r.left && clientX <= r.right) {
            pad = p
            break
          }
        }
      }
    }

    if (!pad) return null

    const stringIdx = parseInt(pad.dataset.string ?? '-1', 10)
    const sectionIdx = parseInt(pad.dataset.section ?? '-1', 10)
    if (stringIdx < 0 || sectionIdx < 0) return null

    const rect = pad.getBoundingClientRect()
    const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))

    return { stringIdx, sectionIdx, pos, fractionalSection: sectionIdx + pos }
  }

  // Chaque doigt a sa propre voix : deux doigts = deux notes qui sonnent ensemble.
  const handlePointerDown = (e: React.PointerEvent) => {
    const cell = getCellFromPoint(e.clientX, e.clientY)
    if (!cell) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)

    const voiceId = `pointer:${e.pointerId}`
    pointersRef.current.set(e.pointerId, {
      string: cell.stringIdx,
      section: cell.sectionIdx,
      pos: cell.pos,
      voiceId,
    })
    holdPad(padKey(cell.stringIdx, cell.sectionIdx), voiceId)
    localNoteOn(cell.stringIdx, cell.fractionalSection, voiceId)

    sendEvent({
      type: 'touch',
      state: 'down',
      string: cell.stringIdx,
      section: cell.sectionIdx,
      pos: cell.pos,
      pressure: 1.0,
      source: 'simulator',
      t: Date.now() / 1000,
    })
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const previous = pointersRef.current.get(e.pointerId)
    const cell = getCellFromPoint(e.clientX, e.clientY)

    // Hors d'une touche (marge, interstice) : on relâche immédiatement la note.
    if (!cell) {
      if (previous) {
        pointersRef.current.delete(e.pointerId)
        localNoteOff(previous.voiceId)
        releasePad(padKey(previous.string, previous.section), previous.voiceId)
        sendEvent({
          type: 'touch',
          state: 'up',
          string: previous.string,
          section: previous.section,
          pos: previous.pos,
          pressure: 0.0,
          source: 'simulator',
          t: Date.now() / 1000,
        })
      }
      return
    }

    // Ré-entrée sur une touche alors que le pointeur est toujours capturé.
    if (!previous) {
      if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return
      const voiceId = `pointer:${e.pointerId}`
      pointersRef.current.set(e.pointerId, {
        string: cell.stringIdx,
        section: cell.sectionIdx,
        pos: cell.pos,
        voiceId,
      })
      holdPad(padKey(cell.stringIdx, cell.sectionIdx), voiceId)
      localNoteOn(cell.stringIdx, cell.fractionalSection, voiceId)
      sendEvent({
        type: 'touch',
        state: 'down',
        string: cell.stringIdx,
        section: cell.sectionIdx,
        pos: cell.pos,
        pressure: 1.0,
        source: 'simulator',
        t: Date.now() / 1000,
      })
      return
    }

    if (previous.string !== cell.stringIdx || previous.section !== cell.sectionIdx) {
      // Changement de frette ou de corde : on déplace la voix de CE doigt seulement.
      releasePad(padKey(previous.string, previous.section), previous.voiceId)
      holdPad(padKey(cell.stringIdx, cell.sectionIdx), previous.voiceId)
      pointersRef.current.set(e.pointerId, {
        string: cell.stringIdx,
        section: cell.sectionIdx,
        pos: cell.pos,
        voiceId: previous.voiceId,
      })
      localNoteOn(cell.stringIdx, cell.fractionalSection, previous.voiceId)

      sendEvent({
        type: 'touch',
        state: 'down',
        string: cell.stringIdx,
        section: cell.sectionIdx,
        pos: cell.pos,
        pressure: 1.0,
        source: 'simulator',
        t: Date.now() / 1000,
      })
    } else {
      // Glissement continu à l'intérieur de la même touche
      pointersRef.current.set(e.pointerId, { ...previous, pos: cell.pos })
      localNoteSlide(cell.stringIdx, cell.fractionalSection, previous.voiceId)

      sendEvent({
        type: 'touch',
        state: 'move',
        string: cell.stringIdx,
        section: cell.sectionIdx,
        pos: cell.pos,
        pressure: 1.0,
        source: 'simulator',
        t: Date.now() / 1000,
      })
    }
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    const previous = pointersRef.current.get(e.pointerId)
    if (!previous) return
    pointersRef.current.delete(e.pointerId)

    localNoteOff(previous.voiceId)
    releasePad(padKey(previous.string, previous.section), previous.voiceId)
    sendEvent({
      type: 'touch',
      state: 'up',
      string: previous.string,
      section: previous.section,
      pos: previous.pos,
      pressure: 0.0,
      source: 'simulator',
      t: Date.now() / 1000,
    })
  }

  // Clavier + easter egg « Code Konami »
  useEffect(() => {
    const pressed = new Set<string>()
    const state = konamiRef.current

    // Un "appui" virtuel : même chemin que la souris / le clavier.
    const virtualDown = (string: number, section: number, voiceId: string) => {
      localNoteOn(string, section + 0.5, voiceId)
      holdPad(padKey(string, section), voiceId)
      sendEvent({
        type: 'touch', state: 'down', string, section,
        pos: 0.5, pressure: 1.0, source: 'simulator', t: Date.now() / 1000,
      })
    }

    const virtualUp = (string: number, section: number, voiceId: string) => {
      localNoteOff(voiceId)
      releasePad(padKey(string, section), voiceId)
      sendEvent({
        type: 'touch', state: 'up', string, section,
        pos: 0.5, pressure: 0.0, source: 'simulator', t: Date.now() / 1000,
      })
    }

    const releaseKonamiPads = () => {
      for (const key of konamiDownRef.current) {
        const [string, section] = key.split('_').map(Number)
        virtualUp(string, section, `konami:${key}`)
      }
      konamiDownRef.current.clear()
    }

    const stopKonami = () => {
      if (state.stop) {
        state.stop()
        state.stop = null
      }
      releaseKonamiPads()
      setKonamiPlaying(false)
    }

    const triggerKonami = () => {
      stopKonami()

      // Le code change de sample et "clique" les pavés tout seul.
      const previousCutoff = browserSynth.filterCutoff
      if (playLocalRef.current) browserSynth.setBank(ONE_MORE_TIME_BANK)
      window.dispatchEvent(new CustomEvent(BANK_CHANGE_EVENT, { detail: ONE_MORE_TIME_BANK }))

      const bankIdx = SOUND_BANKS.findIndex(b => b.id === ONE_MORE_TIME_BANK)
      if (bankIdx >= 0) {
        sendEvent({
          type: 'pot', id: 'bank',
          value: bankIdx / Math.max(1, SOUND_BANKS.length - 1),
          source: 'simulator', t: Date.now() / 1000,
        })
      }

      pressed.clear()
      setKonamiPlaying(true)

      state.stop = playSequence(
        ONE_MORE_TIME_SEQUENCE,
        ONE_MORE_TIME_BPM,
        (pads, index) => {
          releaseKonamiPads()
          const next = new Set<string>()
          for (const [string, section] of pads) {
            const key = padKey(string, section)
            next.add(key)
            konamiDownRef.current.add(key)
            virtualDown(string, section, `konami:${key}`)
          }

          // Faux effet "wah-wah" synchronisé, comme le pédale du morceau.
          // Uniquement audible quand le navigateur participe à la sortie.
          if (playLocalRef.current) {
            browserSynth.setFilter(0.45 + 0.3 * Math.abs(Math.sin(index * Math.PI / 4)))
          }
        },
        () => {
          state.stop = null
          stopKonami()
          if (playLocalRef.current) {
            const restored = Math.log(previousCutoff / 150) / Math.log(60)
            browserSynth.setFilter(Math.max(0, Math.min(1, restored)))
          }
        },
        250,
      )
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      const k = e.key.toLowerCase()
      if (k.startsWith('arrow')) e.preventDefault()

      // Ne pas voler les flèches / lettres quand on écrit dans un champ.
      const target = e.target as HTMLElement | null
      if (target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      )) return

      const result = state.detector.push(k)
      if (result === 'matched') {
        triggerKonami()
        return
      }
      if (state.stop) return

      const mapping = KEY_MAP[k]
      // Pas de `setActivePad` global : chaque touche garde sa propre voix.
      if (mapping && !pressed.has(k)) {
        pressed.add(k)
        const voiceId = `key:${k}`
        holdPad(padKey(mapping.string, mapping.section), voiceId)
        localNoteOn(mapping.string, mapping.section + 0.5, voiceId)
        sendEvent({
          type: 'touch',
          state: 'down',
          string: mapping.string,
          section: mapping.section,
          pos: 0.5,
          pressure: 1.0,
          source: 'simulator',
          t: Date.now() / 1000,
        })
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      const mapping = KEY_MAP[k]
      if (!mapping) return
      pressed.delete(k)
      const voiceId = `key:${k}`
      releasePad(padKey(mapping.string, mapping.section), voiceId)
      localNoteOff(voiceId)
      sendEvent({
        type: 'touch',
        state: 'up',
        string: mapping.string,
        section: mapping.section,
        pos: 0.5,
        pressure: 0.0,
        source: 'simulator',
        t: Date.now() / 1000,
      })
    }

    // Si la fenêtre perd le focus, on relâche tout pour éviter les notes bloquées.
    const onBlur = () => {
      for (const k of Array.from(pressed)) {
        const mapping = KEY_MAP[k]
        if (!mapping) continue
        const voiceId = `key:${k}`
        releasePad(padKey(mapping.string, mapping.section), voiceId)
        localNoteOff(voiceId)
        sendEvent({
          type: 'touch', state: 'up', string: mapping.string, section: mapping.section,
          pos: 0.5, pressure: 0.0, source: 'simulator', t: Date.now() / 1000,
        })
      }
      pressed.clear()
      releaseKonamiPads()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      if (state.stop) {
        state.stop()
        state.stop = null
      }
      releaseKonamiPads()
    }
  }, [sendEvent, holdPad, releasePad, localNoteOn, localNoteOff])

  return (
    <div style={{
      userSelect: 'none',
      width: '100%',
      maxWidth: 1000,
      margin: '0 auto',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
    }}>

      {/* Easter egg — annonce du morceau joué automatiquement */}
      {konamiPlaying && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px 18px',
          borderRadius: 12,
          color: colors.text,
          background: colors.surfaceAlt,
          border: `1px solid ${colors.border}`,
        }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.1em' }}>CODE KONAMI</span>
          <strong style={{ fontSize: 14 }}>Daft Punk — One More Time</strong>
          <span style={{ fontSize: 11, opacity: 0.9 }}>
            Sample : {SOUND_BANKS.find(b => b.id === ONE_MORE_TIME_BANK)?.name}
          </span>
        </div>
      )}

      {/* Surface tactile globale avec glissement continu et multi-touch */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        style={{
          touchAction: 'none',
          cursor: 'default',
          backgroundColor: '#ffffff',
          borderRadius: 16,
          padding: 24,
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
        }}
      >
        {/* Colonnes des Frettes */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '120px repeat(6, 1fr)',
          gap: 12,
          marginBottom: 12,
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center' }}>
            Cordes
          </div>
          {Array.from({ length: SECTIONS }, (_, i) => (
            <div
              key={i}
              style={{
                textAlign: 'center',
                fontSize: 12,
                fontWeight: 700,
                color: '#64748b',
                padding: '4px 0',
              }}
            >
              Frette {i + 1}
            </div>
          ))}
        </div>

        {/* Lignes de Cordes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {STRING_INFO.map(s => (
            <div
              key={s.id}
              data-string-row="true"
              style={{
                display: 'grid',
                gridTemplateColumns: '120px repeat(6, 1fr)',
                gap: 12,
                alignItems: 'center',
              }}
            >
              {/* Badge d'en-tête de corde */}
              <div style={{
                height: 64,
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                padding: '0 12px',
                pointerEvents: 'none',
              }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{s.note}</span>
                <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{s.label}</span>
              </div>

              {/* 6 Pavés tactiles pour cette corde */}
              {Array.from({ length: SECTIONS }, (_, sectionIdx) => {
                const isActive = activePads.has(padKey(s.id, sectionIdx))

                return (
                  <div
                    key={sectionIdx}
                    data-pad="true"
                    data-string={s.id}
                    data-section={sectionIdx}
                    style={{
                      height: 64,
                      backgroundColor: isActive ? colors.primary : colors.surfaceAlt,
                      border: isActive ? `2px solid ${colors.primaryHover}` : `1px solid ${colors.border}`,
                      borderRadius: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background-color 0.05s ease, transform 0.05s ease, box-shadow 0.05s ease',
                      transform: isActive ? 'scale(0.96)' : 'scale(1)',
                      boxShadow: 'none',
                    }}
                  >
                    <span style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: isActive ? '#ffffff' : colors.text,
                      pointerEvents: 'none',
                    }}>
                      {sectionIdx + 1}
                    </span>
                    <span style={{
                      fontSize: 10,
                      color: isActive ? '#e5e7eb' : colors.faint,
                      fontWeight: 600,
                      marginTop: 2,
                      pointerEvents: 'none',
                    }}>
                      {s.note}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Raccourcis clavier */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '12px 20px',
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        fontSize: 12,
        color: '#64748b',
      }}>
        <span style={{ fontWeight: 600, color: '#334155' }}>Raccourcis clavier :</span>
        <span><strong>G2 :</strong> 3, 4, 5, 6, 7, 8</span>
        <span><strong>D2 :</strong> E, R, T, Y, U, I</span>
        <span><strong>A1 :</strong> S, D, F, G, H, J</span>
        <span><strong>E1 :</strong> W, X, C, V, B, N</span>
        <span title="Essayez"><strong>Code secret :</strong> Haut Haut Bas Bas Gauche Droite Gauche Droite B A</span>
      </div>

    </div>
  )
}
