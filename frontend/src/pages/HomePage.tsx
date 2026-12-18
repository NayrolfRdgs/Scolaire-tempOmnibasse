import PotSliders from '../components/PotSliders'
import { card, colors, fontFamily } from '../theme'
import { keyLabel, useInstrumentSettings } from '../instrumentSettings'

export default function HomePage() {
  const settings = useInstrumentSettings()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <section>
        <h2 style={{ margin: '0 0 4px', fontSize: 20, fontFamily }}>Accueil</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>
          Préparez l'instrument avant de jouer. Les réglages sont gérés par le backend, synchronisés sur tous les appareils et appliqués au son en direct.
        </p>
        <div style={{ marginTop: 8, fontSize: 11, color: settings.synced ? colors.success : colors.danger }}>
          {settings.synced
            ? 'Réglages synchronisés avec le backend (son appliqué en direct).'
            : settings.error ?? 'Connexion au backend en cours…'}
        </div>
      </section>

      <section style={{ ...card, padding: 16 }}>
        <div style={{ fontSize: 11, color: colors.faint, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
          État rapide
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, color: colors.muted }}>Volume</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{Math.round(settings.volume * 100)}%</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: colors.muted }}>Tonalité</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{keyLabel(settings.key)}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: colors.muted }}>Filtre</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{Math.round(settings.filter * 100)}%</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: colors.muted }}>Ambiance</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{Math.round(settings.reverb * 100)}%</div>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={{ fontSize: 11, color: colors.muted }}>Banque active (backend)</div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{settings.bank}</div>
          </div>
        </div>
      </section>

      <PotSliders />
    </div>
  )
}
