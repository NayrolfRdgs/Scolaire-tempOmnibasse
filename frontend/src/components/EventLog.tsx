// ============================================================
// EventLog.tsx — Journal des événements WebSocket
// ============================================================

import { useEffect, useRef, useState } from 'react'
import type { WsEvent, TouchSource } from '../types'
import { colors } from '../theme'

const MAX_LINES = 200

type Filter = 'all' | TouchSource

interface LogEntry {
  id: number
  time: string
  source: string
  raw: string
}

interface Props {
  lastMessage: WsEvent | null
}

let _id = 0

function formatEntry(ev: WsEvent): LogEntry {
  const time = new Date().toISOString().slice(11, 23)
  let source = 'unknown'
  if ('source' in ev) source = ev.source

  let raw: string
  if (ev.type === 'touch') {
    raw = `[touch] ${ev.state} str=${ev.string} sec=${ev.section} pos=${ev.pos.toFixed(3)} pres=${ev.pressure.toFixed(2)}`
  } else if (ev.type === 'pot') {
    raw = `[pot] id=${ev.id} val=${ev.value.toFixed(3)}`
  } else if (ev.type === 'settings') {
    const s = ev.settings
    raw = `[settings] ${ev.source} vol=${s.volume.toFixed(2)} fil=${s.filter.toFixed(2)} rev=${s.reverb.toFixed(2)} bank=${s.bank} key=${s.key} out=${s.audio_output ?? 'backend'}`
  } else {
    raw = JSON.stringify(ev)
  }

  return { id: _id++, time, source, raw }
}

export default function EventLog({ lastMessage }: Props) {
  const [entries, setEntries] = useState<LogEntry[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const bottomRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)

  useEffect(() => {
    if (!lastMessage) return
    setEntries(prev => {
      const next = [...prev, formatEntry(lastMessage)]
      if (next.length > MAX_LINES) return next.slice(next.length - MAX_LINES)
      return next
    })
  }, [lastMessage])

  useEffect(() => {
    if (autoScrollRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'instant' })
    }
  }, [entries])

  const filtered = filter === 'all'
    ? entries
    : entries.filter(e => e.source === filter)

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      minHeight: 0,
      backgroundColor: colors.surface,
      border: `1px solid ${colors.border}`,
      borderRadius: 10,
      padding: 12,
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 8, flexShrink: 0 }}>
        {(['all', 'hardware', 'simulator'] as const).map(f => (
          <label key={f} style={{ fontSize: 12, cursor: 'pointer', color: filter === f ? colors.text : colors.muted }}>
            <input
              type="radio"
              name="log-filter"
              value={f}
              checked={filter === f}
              onChange={() => setFilter(f)}
              style={{ marginRight: 4 }}
            />
            {f}
          </label>
        ))}
        <label style={{ fontSize: 12, cursor: 'pointer', color: colors.muted, marginLeft: 'auto' }}>
          <input
            type="checkbox"
            defaultChecked
            onChange={e => { autoScrollRef.current = e.target.checked }}
            style={{ marginRight: 4 }}
          />
          Auto-scroll
        </label>
        <button
          onClick={() => setEntries([])}
          style={{
            fontSize: 11,
            padding: '4px 10px',
            background: colors.surface,
            border: `1px solid ${colors.borderStrong}`,
            color: colors.text,
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          Effacer
        </button>
      </div>

      <div style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        fontFamily: 'monospace',
        fontSize: 11,
        backgroundColor: colors.surfaceAlt,
        borderRadius: 6,
        border: `1px solid ${colors.border}`,
        padding: '6px 8px',
      }}>
        {filtered.length === 0 && (
          <div style={{ color: colors.faint, padding: 8 }}>Aucun événement.</div>
        )}
        {filtered.map(e => (
          <div key={e.id} style={{ lineHeight: 1.6 }}>
            <span style={{ color: colors.faint }}>{e.time} </span>
            <span style={{ color: colors.muted, minWidth: 70, display: 'inline-block' }}>[{e.source}]</span>{' '}
            <span style={{ color: colors.text }}>{e.raw}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{ fontSize: 10, color: colors.faint, marginTop: 4, textAlign: 'right', flexShrink: 0 }}>
        {filtered.length} / {MAX_LINES} lignes
      </div>
    </div>
  )
}
