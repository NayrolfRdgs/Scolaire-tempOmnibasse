import type { WsEvent } from '../types'
import EventLog from '../components/EventLog'
import { colors, fontFamily } from '../theme'

export default function LogPage({ lastMessage }: { lastMessage: WsEvent | null }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', minHeight: 0 }}>
      <div style={{ flexShrink: 0 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 20, fontFamily }}>Journal direct</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>
          Suivez les événements tactiles et les réglages reçus en temps réel.
        </p>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <EventLog lastMessage={lastMessage} />
      </div>
    </div>
  )
}
