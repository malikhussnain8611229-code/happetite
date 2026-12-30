import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'
import { Alert } from '@/components/ui/Alert'
import { config } from '@/lib/config'
import { formatDate, getErrorMessage } from '@/lib/utils'

type Message = { id: number; body: string; sender_role: string; created_at: string }

export function DeliveryMessages({ orderNumber }: { orderNumber: string }) {
  const [body, setBody] = useState('')
  const cache = useQueryClient()
  const path = `/orders/${encodeURIComponent(orderNumber)}/messages/`
  const key = ['delivery-messages', orderNumber]
  const messages = useQuery({
    queryKey: key, queryFn: () => api.get<Message[]>(path), refetchInterval: 10_000, enabled: !config.demoMode,
  })
  const send = useMutation({
    mutationFn: () => api.post(path, { body }),
    onSuccess: () => { setBody(''); void cache.invalidateQueries({ queryKey: key }) },
  })
  if (config.demoMode) return null

  return (
    <section className="surface my-4 space-y-3 p-4">
      <h3 className="font-semibold">Delivery messages</h3>
      {messages.isError && <Alert tone="error">{getErrorMessage(messages.error)}</Alert>}
      {messages.data?.map(message => <p key={message.id} className="text-sm">
        <strong>{message.sender_role.toLowerCase()}</strong> · {formatDate(message.created_at)}<br />{message.body}
      </p>)}
      <form className="space-y-2" onSubmit={event => { event.preventDefault(); send.mutate() }}>
        <Textarea label="Message" value={body} maxLength={500} onChange={event => setBody(event.target.value)} />
        {send.isError && <Alert tone="error">{getErrorMessage(send.error)}</Alert>}
        <Button type="submit" loading={send.isPending} disabled={!body.trim()}>Send message</Button>
      </form>
    </section>
  )
}
