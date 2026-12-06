import { useState, useEffect, useRef } from 'react'
import { api } from '../services/api.js'
import { useApp } from '../context/AppContext.jsx'
import { IconBell, IconAlert, IconPackage, IconCheck } from './Icons.jsx'

export default function NotificationBell() {
  const { user } = useApp()
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState([])
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleOutside = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const handleKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  useEffect(() => {
    if (!user) return undefined
    const fetchCount = () => {
      api.get('/notifications/unread-count')
        .then(d => setCount(d.count || 0))
        .catch(() => {})
    }
    fetchCount()
    const id = setInterval(fetchCount, 30000)
    return () => clearInterval(id)
  }, [user])

  const handleOpen = async () => {
    const nextOpen = !open
    setOpen(nextOpen)
    if (nextOpen) {
      setLoading(true)
      try {
        const res = await api.get('/notifications?limit=10')
        setNotifs(res.data || [])
      } catch {
        // silent fallback
      } finally {
        setLoading(false)
      }
    }
  }

  const handleMarkAll = async () => {
    await api.patch('/notifications/read-all').catch(() => {})
    setNotifs(prev => prev.map(n => ({ ...n, is_read: true })))
    setCount(0)
  }

  const renderIcon = (type) => {
    if (type === 'low_stock' || type === 'out_of_stock') {
      return <IconAlert size={15} />
    }
    return <IconPackage size={15} />
  }

  if (!user) return null

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Notificaciones"
        aria-expanded={open}
        style={{
          position: 'relative',
          background: open ? 'var(--surface-well)' : 'var(--surface-card)',
          border: '1px solid var(--border-strong)',
          cursor: 'pointer',
          width: 44,
          height: 44,
          borderRadius: 'var(--r-sm)',
          color: 'var(--ink-secondary)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          transition: 'background 150ms var(--ease), border-color 150ms var(--ease)',
        }}
      >
        <IconBell size={17} />
        {count > 0 && (
          <span
            className="tabular-nums"
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              background: 'var(--status-crit)',
              color: 'var(--ink-on-accent)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.68rem',
              fontWeight: 700,
              borderRadius: 'var(--r-xs)',
              minWidth: 18,
              height: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
              border: '2px solid var(--surface-card)',
            }}
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            top: 72,
            right: 16,
            zIndex: 1000,
            background: 'var(--surface-card)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--r)',
            boxShadow: 'var(--shadow-lg)',
            width: 'min(340px, calc(100vw - 32px))',
            maxHeight: 'min(420px, calc(100dvh - 96px))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 12px 8px 16px',
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--surface-well)',
            }}
          >
            <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-primary)' }}>
              Notificaciones
            </span>
            {notifs.some(n => !n.is_read) && (
              <button
                type="button"
                onClick={handleMarkAll}
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--accent-dark)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                  minHeight: 44,
                  padding: '0 10px',
                  borderRadius: 'var(--r-xs)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <IconCheck size={13} />
                Marcar todo leído
              </button>
            )}
          </div>

          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: 24, color: 'var(--ink-tertiary)', fontSize: '0.84rem' }}>
                Cargando alertas...
              </div>
            ) : notifs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 28, color: 'var(--ink-tertiary)', fontSize: '0.84rem' }}>
                Sin notificaciones pendientes
              </div>
            ) : (
              notifs.map(n => (
                <div
                  key={n.id}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--border-subtle)',
                    background: n.is_read ? 'var(--surface-card)' : 'var(--accent-tint)',
                  }}
                >
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span
                      style={{
                        color: n.type === 'out_of_stock' ? 'var(--status-crit)' : n.type === 'low_stock' ? 'var(--status-warn)' : 'var(--accent)',
                        marginTop: 2,
                        flexShrink: 0,
                      }}
                    >
                      {renderIcon(n.type)}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: n.is_read ? 500 : 700, fontSize: '0.83rem', color: 'var(--ink-primary)' }}>
                        {n.title}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', marginTop: 2, lineHeight: 1.45 }}>
                        {n.message}
                      </div>
                      <div className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                        {new Date(n.created_at).toLocaleDateString('es-DO', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
