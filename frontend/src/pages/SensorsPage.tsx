import CalibMonitor from '../components/CalibMonitor'
import { colors, fontFamily } from '../theme'

export default function SensorsPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2 style={{ margin: '0 0 4px', fontSize: 20, fontFamily }}>Capteurs MPR121</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>
          Surveillez les 24 canaux capacitifs et vérifiez la calibration du matériel.
        </p>
      </div>
      <CalibMonitor />
    </div>
  )
}
