// ============================================================
// PotSliders.tsx — Contrôles rapides partagés (Accueil)
// ============================================================

import { keyLabel, useInstrumentSettings } from '../instrumentSettings'
import { SOUND_BANKS } from '../audioSynthesizer'
import { button, card, colors, select } from '../theme'

const sliderStyle = {
  width: '100%',
  accentColor: colors.primary,
  cursor: 'pointer',
} as const

const panelStyle = {
  ...card,
  padding: 14,
} as const

const labelStyle = {
  fontSize: 12,
  fontWeight: 700,
  color: colors.text,
} as const

function Slider(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  hint?: string
  onChange: (value: number) => void
}) {
  return (
    <div style={panelStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
        <span style={labelStyle}>{props.label}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: colors.text, fontFamily: 'monospace' }}>{props.display}</span>
      </div>
      {props.hint && <div style={{ fontSize: 10, color: colors.faint, marginBottom: 6 }}>{props.hint}</div>}
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={e => props.onChange(parseFloat(e.target.value))}
        style={sliderStyle}
      />
    </div>
  )
}

export default function PotSliders() {
  const settings = useInstrumentSettings()

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
      <div style={panelStyle}>
        <div style={{ fontSize: 12, fontWeight: 700, color: colors.text, marginBottom: 8 }}>Instrument / Banque</div>
        <select value={settings.bank} onChange={e => settings.setBank(e.target.value)} style={select}>
          {settings.banks.map(bank => {
            const known = SOUND_BANKS.find(b => b.id === bank)
            return (
              <option key={bank} value={bank}>
                {known ? `${known.name} — ${known.desc}` : bank}
              </option>
            )
          })}
        </select>
      </div>

      <div style={panelStyle}>
        <div style={{ fontSize: 12, fontWeight: 700, color: colors.text, marginBottom: 8 }}>Sortie audio</div>
        <select
          value={settings.audio_output}
          onChange={e => settings.setAudioOutput(e.target.value as 'backend' | 'browser' | 'both')}
          style={select}
        >
          <option value="backend">Backend (son de l'instrument)</option>
          <option value="browser">Navigateur (test local)</option>
          <option value="both">Les deux</option>
        </select>
        <div style={{ fontSize: 10, color: colors.faint, marginTop: 6 }}>
          Option synchronisée sur tous les appareils.
        </div>
      </div>

      <div style={panelStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: colors.text }}>Tonalité</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: colors.muted }}>{keyLabel(settings.key)}</span>
        </div>
        <select value={settings.key} onChange={e => settings.setKey(parseInt(e.target.value, 10))} style={select}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i}>{keyLabel(i)}</option>
          ))}
        </select>
      </div>

      <Slider
        label="Volume"
        value={settings.volume}
        min={0}
        max={2}
        step={0.02}
        display={`${Math.round(settings.volume * 100)}%`}
        hint="Plage 0 à 200 %"
        onChange={settings.setVolume}
      />

      <Slider
        label="Filtre passe-bas"
        value={settings.filter}
        min={0}
        max={1}
        step={0.01}
        display={`${Math.round(settings.filter * 100)}%`}
        onChange={settings.setFilter}
      />

      <Slider
        label="Ambiance / Espace"
        value={settings.reverb}
        min={0}
        max={1}
        step={0.01}
        display={`${Math.round(settings.reverb * 100)}%`}
        onChange={settings.setReverb}
      />

      <div style={{ ...panelStyle, display: 'flex', alignItems: 'center' }}>
        <button onClick={settings.reset} style={button}>Réinitialiser les réglages</button>
      </div>
    </div>
  )
}
