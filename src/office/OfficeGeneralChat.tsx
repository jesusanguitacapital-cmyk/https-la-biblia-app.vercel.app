import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { LayoutWorker } from './layout'
import { chatWithWorker, type WorkerChatMessage } from './workerAi'

interface OfficeGeneralChatProps {
  workers: LayoutWorker[]
  onClose: () => void
}

type GeneralMessage = WorkerChatMessage & { speakerId?: string; speakerLabel?: string }

const STORAGE_KEY = 'officeGeneralChat.v1'

const readMessages = (): GeneralMessage[] => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) as GeneralMessage[] : []
    return Array.isArray(parsed) && parsed.length ? parsed : [{ role: 'assistant', speakerLabel: 'Sala general', content: 'La sala está abierta. Selecciona qué especialistas quieres que respondan y escribe tu mensaje.' }]
  } catch {
    return [{ role: 'assistant', speakerLabel: 'Sala general', content: 'La sala está abierta. Selecciona qué especialistas quieres que respondan y escribe tu mensaje.' }]
  }
}

const saveMessages = (messages: GeneralMessage[]) => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60)))

export default function OfficeGeneralChat({ workers, onClose }: OfficeGeneralChatProps) {
  const [messages, setMessages] = useState<GeneralMessage[]>(() => readMessages())
  const [selectedIds, setSelectedIds] = useState<string[]>(() => workers.slice(0, 3).map((worker) => worker.id))
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const messagesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    saveMessages(messages)
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const toggleWorker = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  const selectAll = () => setSelectedIds((current) => current.length === workers.length ? [] : workers.map((worker) => worker.id))

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault()
    const content = draft.trim()
    const selectedWorkers = workers.filter((worker) => selectedIds.includes(worker.id))
    if (!content || loading) return
    if (!selectedWorkers.length) { setError('Selecciona al menos un trabajador para que responda.'); return }

    const userMessage: GeneralMessage = { role: 'user', content }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setDraft('')
    setError('')
    setLoading(true)
    const history: WorkerChatMessage[] = nextMessages.map((message) => ({
      role: message.role,
      content: message.speakerLabel && message.role === 'assistant' ? `[${message.speakerLabel}] ${message.content}` : message.content,
    }))

    const results = await Promise.all(selectedWorkers.map(async (worker) => {
      try {
        const reply = await chatWithWorker(worker, history)
        return { worker, reply, error: '' }
      } catch (reason) {
        return { worker, reply: '', error: reason instanceof Error ? reason.message : 'No se pudo recibir la respuesta.' }
      }
    }))
    const replies = results.filter((result) => result.reply).map((result) => ({ role: 'assistant' as const, speakerId: result.worker.id, speakerLabel: result.worker.label, content: result.reply }))
    const failed = results.filter((result) => result.error)
    if (replies.length) setMessages((current) => [...current, ...replies])
    if (failed.length) setError(failed.length === selectedWorkers.length ? failed[0].error : `${failed.length} trabajador(es) no pudieron responder.`)
    setLoading(false)
  }

  const clearChat = () => {
    const next: GeneralMessage[] = [{ role: 'assistant', speakerLabel: 'Sala general', content: 'Conversación limpia. ¿Qué quieres consultar al equipo?' }]
    setMessages(next)
    setError('')
    saveMessages(next)
  }

  return (
    <aside className="office-general-chat" aria-label="Chat general de la oficina">
      <header className="general-chat-head"><div><small>SALA GENERAL · EQUIPO IA</small><h2>Chat de la oficina</h2><p>Varios especialistas pueden responder al mismo mensaje.</p></div><button type="button" onClick={onClose} aria-label="Cerrar chat general">x</button></header>
      <div className="general-chat-roster"><div className="general-chat-roster-head"><span>Responderán</span><button type="button" onClick={selectAll}>{selectedIds.length === workers.length ? 'Quitar todos' : 'Seleccionar todos'}</button></div><div className="general-chat-worker-list">{workers.map((worker) => <button type="button" key={worker.id} className={selectedIds.includes(worker.id) ? 'selected' : ''} onClick={() => toggleWorker(worker.id)} title={worker.specialty}>{worker.label}</button>)}</div></div>
      <div className="general-chat-messages" ref={messagesRef}>{messages.map((message, index) => <div className={`general-chat-message ${message.role}`} key={`${message.role}-${message.speakerId ?? 'user'}-${index}`}><small>{message.role === 'user' ? 'Tú' : message.speakerLabel || 'Sala general'}</small><p>{message.content}</p></div>)}{loading ? <div className="general-chat-message assistant is-thinking"><small>Equipo IA</small><p>Los especialistas están preparando sus respuestas...</p></div> : null}</div>
      {error ? <div className="general-chat-error">{error}<small>En Electron configura `OPENAI_API_KEY`; en web configura la ruta backend de IA.</small></div> : null}
      <form className="general-chat-form" onSubmit={sendMessage}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Escribe al equipo completo..." rows={2} disabled={loading} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} /><div className="general-chat-actions"><button type="button" onClick={clearChat} disabled={loading}>Borrar chat</button><button type="submit" disabled={loading || !draft.trim()}>Enviar al equipo</button></div></form>
    </aside>
  )
}
