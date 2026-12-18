// ============================================================
// App.tsx — Interface Omnibasse avec navigation latérale
// ============================================================

import { useState } from 'react'
import { useWebSocket } from './api'
import { InstrumentSettingsProvider } from './instrumentSettings'
import HomePage from './pages/HomePage'
import PlayPage from './pages/PlayPage'
import ConfigPage from './pages/ConfigPage'
import SensorsPage from './pages/SensorsPage'
import LogPage from './pages/LogPage'
import { colors, fontFamily } from './theme'

type Page = 'home' | 'play' | 'config' | 'sensors' | 'log'

const NAV: { id: Page; label: string }[] = [
  { id: 'home', label: 'Accueil' },
  { id: 'play', label: 'Table de jeu' },
  { id: 'config', label: 'Configuration' },
  { id: 'sensors', label: 'Capteurs' },
  { id: 'log', label: 'Journal direct' },
]

export default function App() {
  const { connected, lastMessage, sendEvent } = useWebSocket('/ws')
  const [page, setPage] = useState<Page>('home')

  return (
    <InstrumentSettingsProvider lastMessage={lastMessage}>
      <div style={{
        height: '100%',
        overflow: 'hidden',
        backgroundColor: colors.bg,
        color: colors.text,
        fontFamily,
        display: 'flex',
        flexDirection: 'column',
      }}>
        <header style={{
          backgroundColor: colors.surface,
          borderBottom: `1px solid ${colors.border}`,
          padding: '12px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              backgroundColor: colors.primary,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 13,
            }}>OM</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>Omnibasse Studio</div>
              <div style={{ fontSize: 11, color: colors.muted }}>Simulateur et contrôleur tactile</div>
            </div>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 12px',
            borderRadius: 20,
            border: `1px solid ${colors.border}`,
            backgroundColor: colors.surface,
          }}>
            <span style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: connected ? colors.success : colors.danger,
            }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: colors.muted }}>
              {connected ? 'Serveur connecté' : 'Mode navigateur'}
            </span>
          </div>
        </header>

        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <nav style={{
            width: 220,
            flexShrink: 0,
            backgroundColor: colors.surface,
            borderRight: `1px solid ${colors.border}`,
            padding: '18px 12px',
          }}>
            <div style={{
              fontSize: 10,
              color: colors.faint,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              margin: '0 8px 10px',
            }}>Navigation</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {NAV.map(item => {
                const selected = page === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setPage(item.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      border: 'none',
                      borderRadius: 8,
                      backgroundColor: selected ? colors.activeBg : 'transparent',
                      color: selected ? colors.text : colors.muted,
                      fontSize: 13,
                      fontWeight: selected ? 700 : 500,
                      cursor: 'pointer',
                      fontFamily,
                    }}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </nav>

          <main style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: 24 }}>
            <div style={{ maxWidth: 1100, margin: '0 auto', height: '100%' }}>
              {page === 'home' && <HomePage />}
              {page === 'play' && <PlayPage sendEvent={sendEvent} lastMessage={lastMessage} />}
              {page === 'config' && <ConfigPage />}
              {page === 'sensors' && <SensorsPage />}
              {page === 'log' && <LogPage lastMessage={lastMessage} />}
            </div>
          </main>
        </div>
      </div>
    </InstrumentSettingsProvider>
  )
}
