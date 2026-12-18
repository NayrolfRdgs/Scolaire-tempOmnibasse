// ============================================================
// ConfigEditor.tsx — Éditeur JSON de la configuration
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { getConfig, putConfig } from '../api'
import type { AppConfig } from '../types'
import { colors } from '../theme'

export default function ConfigEditor() {
  const [text, setText] = useState<string>('')
  const [status, setStatus] = useState<string>('Chargement…')
  const [statusColor, setStatusColor] = useState<string>(colors.muted)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setStatus('Chargement…')
    setStatusColor(colors.muted)
    try {
      const cfg = await getConfig()
      setText(JSON.stringify(cfg, null, 2))
      setStatus('Chargé.')
      setStatusColor(colors.success)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setStatus(`Erreur: ${msg}`)
      setStatusColor(colors.danger)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const apply = async () => {
    setLoading(true)
    setStatus('Envoi…')
    setStatusColor(colors.muted)
    try {
      let parsed: AppConfig
      try {
        parsed = JSON.parse(text) as AppConfig
      } catch {
        setStatus('JSON invalide')
        setStatusColor(colors.danger)
        setLoading(false)
        return
      }
      const result = await putConfig(parsed)
      setText(JSON.stringify(result, null, 2))
      setStatus('Appliqué.')
      setStatusColor(colors.success)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      let detail = msg
      try {
        const match = msg.match(/HTTP \d+: (.+)/)
        if (match) {
          const body = JSON.parse(match[1]) as { detail: unknown }
          detail = JSON.stringify(body.detail, null, 2)
        }
      } catch { /* ignore */ }
      setStatus(`Erreur:\n${detail}`)
      setStatusColor(colors.danger)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      minHeight: 0,
      gap: 8,
      backgroundColor: colors.surface,
      border: `1px solid ${colors.border}`,
      borderRadius: 10,
      padding: 12,
    }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
        <button
          onClick={() => void load()}
          disabled={loading}
          style={{
            fontSize: 12,
            padding: '6px 12px',
            background: colors.surface,
            border: `1px solid ${colors.borderStrong}`,
            color: colors.text,
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          Recharger
        </button>
        <button
          onClick={() => void apply()}
          disabled={loading}
          style={{
            fontSize: 12,
            padding: '6px 12px',
            background: colors.primary,
            border: 'none',
            color: '#fff',
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          Appliquer
        </button>
        <span style={{ fontSize: 11, color: statusColor, flex: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {status}
        </span>
      </div>

      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        spellCheck={false}
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          fontFamily: 'monospace',
          fontSize: 12,
          lineHeight: 1.5,
          background: colors.surfaceAlt,
          color: colors.text,
          border: `1px solid ${colors.border}`,
          borderRadius: 6,
          padding: 10,
          resize: 'none',
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
    </div>
  )
}
