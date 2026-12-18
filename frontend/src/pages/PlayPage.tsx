import type { WsEvent } from '../types'
import TouchGrid from '../components/TouchGrid'
import { colors, fontFamily } from '../theme'

export default function PlayPage({
  sendEvent,
  lastMessage,
}: {
  sendEvent: (e: WsEvent) => void
  lastMessage: WsEvent | null
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2 style={{ margin: '0 0 4px', fontSize: 20, fontFamily }}>Table de jeu</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>
          Page de test : joue sur la grille avec la souris, le doigt ou le clavier. Chaque appui garde sa propre voix. Le son de l'instrument est géré par le backend ; ici, l'audio local sert uniquement à tester sans matériel.
        </p>
      </div>
      <TouchGrid sendEvent={sendEvent} lastMessage={lastMessage} />
    </div>
  )
}
