import { useCallback, useEffect, useRef, useState } from 'react'

type Status = 'connecting' | 'open' | 'closed' | 'error'

export function useWebSocket(url: string | null, opts?: { onMessage?: (data: any) => void; enabled?: boolean }) {
  const [status, setStatus] = useState<Status>('closed')
  const [lastMessage, setLastMessage] = useState<any>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const retryRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const onMessageRef = useRef(opts?.onMessage)
  const enabled = opts?.enabled ?? true

  useEffect(() => {
    onMessageRef.current = opts?.onMessage
  }, [opts?.onMessage])

  useEffect(() => {
    if (!url || !enabled) return

    let cancelled = false
    const connect = () => {
      if (cancelled) return
      setStatus('connecting')
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled) return
        retryRef.current = 0
        setStatus('open')
      }
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data)
          setLastMessage(data)
          onMessageRef.current?.(data)
        } catch {
          setLastMessage(ev.data)
          onMessageRef.current?.(ev.data)
        }
      }
      ws.onerror = () => { if (!cancelled) setStatus('error') }
      ws.onclose = (event) => {
        if (cancelled) return
        setStatus('closed')
        if (event.code === 4401 || event.code === 4403) return
        const delay = Math.min(1000 * 2 ** retryRef.current, 15000)
        retryRef.current += 1
        timerRef.current = window.setTimeout(connect, delay)
      }
    }

    connect()
    return () => {
      cancelled = true
      if (timerRef.current) window.clearTimeout(timerRef.current)
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [url, enabled])

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data))
      return true
    }
    return false
  }, [])

  return { status: (!url || !enabled) ? 'closed' : status, lastMessage, send }
}
