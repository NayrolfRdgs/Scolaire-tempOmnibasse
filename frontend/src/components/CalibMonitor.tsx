// ============================================================
// CalibMonitor.tsx — Affichage des 24 valeurs brutes MPR121
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { getCalibration } from '../api'
import type { CalibrationData } from '../types'
import { colors, fontFamily } from '../theme'

const STRINGS = 4
const SECTIONS = 6
const POLL_MS = 100

const STRING_LABELS = ['G2', 'D2', 'A1', 'E1']

export default function CalibMonitor() {
  const [data, setData] = useState<CalibrationData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState(true)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!active) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      return
    }

    const poll = async () => {
      try {
        const d = await getCalibration()
        setData(d)
        setError(null)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    }

    void poll()
    intervalRef.current = setInterval(poll, POLL_MS)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [active])

  const getChannel = (s: number, sec: number): number => {
    if (s < 2) return s * 6 + sec
    return 12 + (s - 2) * 6 + sec
  }

  const getMax = (ch: number): number => data?.max_values?.[ch] || 100
  const getValue = (ch: number): number => data?.values?.[ch] ?? 0

  return (
    <div style={{ backgroundColor: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 10, padding: 16, fontFamily }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: colors.muted, cursor: 'pointer' }}>
          <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} style={{ marginRight: 4 }} />
          Polling actif
        </label>
        {error && <span style={{ color: colors.danger, fontSize: 11 }}>{error}</span>}
        {!error && data && <span style={{ color: colors.success, fontSize: 11 }}>OK</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '36px repeat(6, 1fr)', marginBottom: 4 }}>
        <div />
        {Array.from({ length: SECTIONS }, (_, i) => (
          <div key={i} style={{ textAlign: 'center', fontSize: 10, color: colors.faint }}>S{i}</div>
        ))}
      </div>

      {Array.from({ length: STRINGS }, (_, s) => (
        <div key={s} style={{ display: 'grid', gridTemplateColumns: '36px repeat(6, 1fr)', marginBottom: 4 }}>
          <div style={{ fontSize: 11, color: colors.muted, display: 'flex', alignItems: 'center' }}>{STRING_LABELS[s]}</div>
          {Array.from({ length: SECTIONS }, (_, sec) => {
            const ch = getChannel(s, sec)
            const val = getValue(ch)
            const pct = Math.min(100, (val / getMax(ch)) * 100)
            return (
              <div key={sec} style={{ padding: '0 2px' }}>
                <div style={{ height: 32, background: colors.surfaceAlt, borderRadius: 4, position: 'relative', overflow: 'hidden', border: `1px solid ${colors.border}` }}>
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${pct}%`, background: colors.primary }} />
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontFamily: 'monospace', color: colors.text }}>
                    {val}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
