// ============================================================
// types.ts — Contrat API Omnibasse (miroir du backend Pydantic)
// ============================================================

export type TouchState = 'down' | 'move' | 'up'
export type TouchSource = 'hardware' | 'simulator'

export interface TouchEvent {
  type: 'touch'
  state: TouchState
  string: number      // 0-3 (corde)
  section: number     // 0-5 (section)
  pos: number         // 0.0-1.0 (position continue dans la section)
  pressure: number    // 0.0-1.0
  source: TouchSource
  t: number           // timestamp float
}

export interface PotEvent {
  type: 'pot'
  id: 'volume' | 'filter' | 'reverb' | 'bank' | 'key'
  value: number       // 0.0-1.0
  source: 'simulator'
  t: number
}

export type AudioOutput = 'backend' | 'browser' | 'both'

/** Réglages sonores gérés par le backend (miroir de RuntimeSettings). */
export interface RuntimeSettings {
  volume: number       // 0.0 - 2.0 (0 - 200 %)
  filter: number       // 0.0 - 1.0
  reverb: number       // 0.0 - 1.0
  bank: string         // dossier dans backend/samples/
  key: number          // 0 - 11 demi-tons depuis Mi
  audio_output: AudioOutput
}

export interface SettingsEvent {
  type: 'settings'
  settings: RuntimeSettings
  source: string
}

export type WsEvent = TouchEvent | PotEvent | SettingsEvent

// ---- Configuration complète ----

export interface StringConfig {
  id: number
  base_note: string   // ex: "E1"
}

export interface ScaleConfig {
  root: string        // ex: "E"
  mode: string        // ex: "minor_pentatonic_octave"
}

export interface TouchConfig {
  threshold: number   // ex: 12
  release: number     // ex: 6
  hysteresis: number  // ex: 0.05
}

export interface PotConfig {
  id: 'volume' | 'filter' | 'reverb' | 'bank' | 'key'
  channel: number
}

export interface SamplesConfig {
  bank: string        // ex: "bass-default"
}

export interface LayoutConfig {
  strings: number     // 4
  sections: number    // 6
}

export interface AppConfig {
  schema_version: 1
  layout: LayoutConfig
  strings: StringConfig[]
  scale: ScaleConfig
  play_mode: 'notes' | 'free'
  touch: TouchConfig
  pots: PotConfig[]
  samples: SamplesConfig
}

// ---- État serveur ----

export interface AppState {
  play_mode: string
  scale: ScaleConfig
  bank: string
  settings: RuntimeSettings
  audio: Record<string, number>
  audio_bank: string
  ws_clients: number
  connected_clients: number
  hardware_mode: string
  sound_output: string
}

// ---- Calibration ----

export interface CalibrationData {
  // canal (0-23) → valeur brute delta capacitif
  values: Record<number, number>
  max_values: Record<number, number>
}

// ---- Samples ----

export interface SamplesResponse {
  banks: string[]          // banques disponibles sur le backend
  current: string          // banque active sur le backend
  bank: string             // alias conservé pour l'ancien lecteur
  files: string[]          // chemins relatifs des fichiers WAV
}
