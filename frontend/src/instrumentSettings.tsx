// ============================================================
// instrumentSettings.tsx — Réglages sonores gérés par le backend
// ============================================================

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AudioOutput, RuntimeSettings, WsEvent } from './types'
import { getSamples, getSettings, putSettings } from './api'
import { browserSynth, KEYS, SOUND_BANKS } from './audioSynthesizer'
import { BANK_CHANGE_EVENT } from './konami'

export interface InstrumentSettingsValue extends RuntimeSettings {
  banks: string[]
  synced: boolean
  error: string | null
  setVolume: (value: number) => void
  setFilter: (value: number) => void
  setReverb: (value: number) => void
  setBank: (bank: string) => void
  setKey: (semitones: number) => void
  setAudioOutput: (output: AudioOutput) => void
  reset: () => void
}

const DEFAULTS: RuntimeSettings = {
  volume: 0.6,
  filter: 0.85,
  reverb: 0.2,
  bank: 'rhodes-mark1',
  key: 0,
  audio_output: 'backend',
}

const DEBOUNCE_MS = 180
const InstrumentSettingsContext = createContext<InstrumentSettingsValue | null>(null)

export function InstrumentSettingsProvider({
  children,
  lastMessage,
}: {
  children: ReactNode
  lastMessage: WsEvent | null
}) {
  const [settings, setSettings] = useState<RuntimeSettings>(DEFAULTS)
  const settingsRef = useRef<RuntimeSettings>(DEFAULTS)
  const [banks, setBanks] = useState<string[]>(() => SOUND_BANKS.map(b => b.id))
  const [synced, setSynced] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pendingRef = useRef<Partial<RuntimeSettings>>({})
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Applique les valeurs au synthé local (table de jeu) sans jamais en faire
  // la source de vérité : le backend reste propriétaire des réglages.
  const applyLocal = useCallback((next: RuntimeSettings) => {
    const previous = settingsRef.current
    if (previous.bank !== next.bank) browserSynth.setBank(next.bank)
    if (previous.volume !== next.volume) browserSynth.setVolume(next.volume)
    if (previous.filter !== next.filter) browserSynth.setFilter(next.filter)
    if (previous.key !== next.key) browserSynth.setKey(next.key)
    settingsRef.current = next
    setSettings(next)
  }, [])

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    const patch = pendingRef.current
    pendingRef.current = {}
    if (Object.keys(patch).length === 0) return

    try {
      const saved = await putSettings({ ...settingsRef.current, ...patch })
      applyLocal(saved)
      setSynced(true)
      setError(null)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setSynced(false)
      setError(`Backend injoignable : ${message}`)
      // On relit l'état du backend pour ne pas rester sur une valeur fantôme.
      try {
        const current = await getSettings()
        applyLocal(current)
      } catch {
        // Le backend est vraiment hors ligne : on garde les valeurs locales.
      }
    }
  }, [applyLocal])

  const commit = useCallback((patch: Partial<RuntimeSettings>, immediate = false) => {
    applyLocal({ ...settingsRef.current, ...patch })
    pendingRef.current = { ...pendingRef.current, ...patch }

    if (immediate) {
      void flush()
      return
    }
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      void flush()
    }, DEBOUNCE_MS)
  }, [applyLocal, flush])

  // Chargement initial depuis le backend : c'est lui qui détient les paramètres.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [saved, catalogue] = await Promise.all([getSettings(), getSamples()])
        if (cancelled) return
        if (timerRef.current) clearTimeout(timerRef.current)
        pendingRef.current = {}
        applyLocal(saved)
        const available = catalogue.banks ?? []
        if (available.length > 0) setBanks(available)
        if (!available.includes(saved.bank)) {
          setBanks(previous => previous.includes(saved.bank) ? previous : [saved.bank, ...previous])
        }
        setSynced(true)
        setError(null)
      } catch (e) {
        if (cancelled) return
        const message = e instanceof Error ? e.message : String(e)
        setSynced(false)
        setError(`Backend injoignable : ${message}`)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [applyLocal])

  // Un pot physique ou un autre client change les réglages : on se resynchronise.
  useEffect(() => {
    if (!lastMessage || lastMessage.type !== 'settings') return
    if (Object.keys(pendingRef.current).length > 0) return
    applyLocal(lastMessage.settings)
    setSynced(true)
    setError(null)
  }, [lastMessage, applyLocal])

  // Le code secret change aussi la banque de l'instrument, pas seulement le web.
  useEffect(() => {
    const onBankChange = (event: Event) => {
      const bank = (event as CustomEvent<string>).detail
      if (bank) commit({ bank })
    }
    window.addEventListener(BANK_CHANGE_EVENT, onBankChange)
    return () => window.removeEventListener(BANK_CHANGE_EVENT, onBankChange)
  }, [commit])

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const setVolume = useCallback((value: number) => {
    commit({ volume: Math.max(0, Math.min(2, value)) })
  }, [commit])

  const setFilter = useCallback((value: number) => {
    commit({ filter: Math.max(0, Math.min(1, value)) })
  }, [commit])

  const setReverb = useCallback((value: number) => {
    commit({ reverb: Math.max(0, Math.min(1, value)) })
  }, [commit])

  const setBank = useCallback((bank: string) => {
    commit({ bank })
  }, [commit])

  const setKey = useCallback((semitones: number) => {
    commit({ key: Math.max(0, Math.min(11, semitones)) })
  }, [commit])

  const setAudioOutput = useCallback((output: AudioOutput) => {
    commit({ audio_output: output })
  }, [commit])

  const reset = useCallback(() => {
    browserSynth.resetAllSettings()
    commit(DEFAULTS, true)
  }, [commit])

  const value = useMemo(() => ({
    ...settings,
    banks,
    synced,
    error,
    setVolume,
    setFilter,
    setReverb,
    setBank,
    setKey,
    setAudioOutput,
    reset,
  }), [settings, banks, synced, error, setVolume, setFilter, setReverb, setBank, setKey, setAudioOutput, reset])

  return (
    <InstrumentSettingsContext.Provider value={value}>
      {children}
    </InstrumentSettingsContext.Provider>
  )
}

export function useInstrumentSettings() {
  const value = useContext(InstrumentSettingsContext)
  if (!value) throw new Error('useInstrumentSettings must be used inside InstrumentSettingsProvider')
  return value
}

export function keyLabel(semitones: number) {
  return KEYS.find(k => k.semitones === semitones)?.label ?? 'Mi (E)'
}

export { BANK_CHANGE_EVENT }
