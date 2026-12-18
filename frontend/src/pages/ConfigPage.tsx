import ConfigEditor from '../components/ConfigEditor'
import { colors, fontFamily } from '../theme'

export default function ConfigPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', minHeight: 0 }}>
      <div style={{ flexShrink: 0 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 20, fontFamily }}>Configuration</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>
          Modifiez la configuration structurelle de l'instrument, puis appliquez-la sur le serveur.
        </p>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <ConfigEditor />
      </div>
    </div>
  )
}
