// ============================================================
// konami.ts — Easter egg « Code Konami » pour Omnibasse
// ↑ ↑ ↓ ↓ ← → ← → B A  →  Daft Punk « One More Time »
// ============================================================

// La séquence secrète. Les flèches ne sont pas dans KEY_MAP : elles sont libres.
export const KONAMI_CODE = [
  'arrowup', 'arrowup',
  'arrowdown', 'arrowdown',
  'arrowleft', 'arrowright',
  'arrowleft', 'arrowright',
  'b', 'a',
] as const

/** Banque de samples utilisée pour l'easter egg (remplace les 24 samples). */
//export const ONE_MORE_TIME_BANK = 'bass-electric'

/** Tempo de « One More Time » (source : Hooktheory). */
export const ONE_MORE_TIME_BPM = 123

/** Événement window pour synchroniser le sélecteur de banque des PotSliders. */
export const BANK_CHANGE_EVENT = 'omnibasse:bank-change'

/** Une touche = [corde, frette]. */
export type Pad = readonly [stringIdx: number, sectionIdx: number]

export interface SequenceStep {
  pads: readonly Pad[]
  beats: number
}

// ---------------------------------------------------------------------------
// Pads utilisés par le riff
//
// Le riff d'origine est en G → Asus4 → F#m7. On le transpose d'un ton
// en dessous (G→F, Asus4→Gsus4, F#m7→Em7) pour qu'il tombe exactement
// sur les 24 samples de l'instrument. Les doublures permettent de jouer
// les accords sur des cordes différentes (une voix par corde).
// ---------------------------------------------------------------------------
const F2: Pad = [1, 1]   // D2 + 3
const G2: Pad = [2, 4]   // A1 + 12
const A2: Pad = [2, 5]   // A1 + 15
const C3: Pad = [0, 2]   // G2 + 5
const D3: Pad = [1, 5]   // D2 + 12
const E2: Pad = [3, 5]   // E1 + 12

/** Riff principal : F majeur → Gsus4 (8 croches). */
const RIFF_A: readonly SequenceStep[] = [
  { pads: [F2],                 beats: 0.5 },
  { pads: [F2, A2, C3],         beats: 0.5 },
  { pads: [F2],                 beats: 0.5 },
  { pads: [F2, A2, C3],         beats: 0.5 },
  { pads: [F2],                 beats: 0.5 },
  { pads: [G2],                 beats: 0.5 },
  { pads: [G2, C3, D3],         beats: 0.5 },
  { pads: [G2, C3, D3],         beats: 0.5 },
]

/** Second riff : Em7, I'équivalent transposé du F#m7 de Daft Punk. */
const RIFF_B: readonly SequenceStep[] = [
  { pads: [E2],                 beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
  { pads: [E2, G2, D3],         beats: 0.5 },
]

/** Arrangement complet : A A B A B — environ 10 secondes à 123 BPM. */
export const ONE_MORE_TIME_SEQUENCE: readonly SequenceStep[] = [
  ...RIFF_A, ...RIFF_A, ...RIFF_B, ...RIFF_A, ...RIFF_B,
]

// ---------------------------------------------------------------------------
// Détecteur de séquence
// ---------------------------------------------------------------------------

export type KonamiResult = 'matched' | 'progress' | 'reset'

export class KonamiDetector {
  private index = 0
  private lastKeyAt = 0
  private static readonly TIMEOUT_MS = 2500

  reset(): void {
    this.index = 0
    this.lastKeyAt = 0
  }

  /** Touche attendue à la prochaine saisie (utile pour gérer le « B »). */
  get expected(): string | null {
    return KONAMI_CODE[this.index] ?? null
  }

  push(key: string): KonamiResult {
    const now = Date.now()
    if (this.index > 0 && now - this.lastKeyAt > KonamiDetector.TIMEOUT_MS) {
      this.reset()
    }
    this.lastKeyAt = now

    if (key === this.expected) {
      this.index += 1
      return this.index === KONAMI_CODE.length ? 'matched' : 'progress'
    }

    // Erreur : on repart de zéro, sauf si la touche est un nouveau départ.
    this.reset()
    if (key === KONAMI_CODE[0]) {
      this.index = 1
      return 'progress'
    }
    return 'reset'
  }
}

// ---------------------------------------------------------------------------
// Séquenceur
// ---------------------------------------------------------------------------

/**
 * Joue la séquence en appelant onStep à chaque mesure.
 * Retourne une fonction d'annulation (à appeler au démontage / nouveau code).
 */
export function playSequence(
  steps: readonly SequenceStep[],
  bpm: number,
  onStep: (pads: readonly Pad[], index: number) => void,
  onDone: () => void,
  leadMs = 0,
): () => void {
  const timers: number[] = []
  // Petite avance : laisse la note du « B » finir avant le premier accord.
  let elapsedMs = leadMs

  steps.forEach((step, index) => {
    const durationMs = (60_000 / bpm) * step.beats
    timers.push(window.setTimeout(() => onStep(step.pads, index), elapsedMs))
    elapsedMs += durationMs
  })
  timers.push(window.setTimeout(onDone, elapsedMs + 200))

  return () => timers.forEach(id => window.clearTimeout(id))
}
