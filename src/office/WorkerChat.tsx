import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { LayoutWorker } from './layout'
import { chatWithWorker, type WorkerChatMessage } from './workerAi'

interface WorkerChatProps {
  worker: LayoutWorker
  onClose: () => void
}

const STORAGE_KEY = 'officeWorkerChats.v1'

const greetingFor = (worker: LayoutWorker): WorkerChatMessage => ({
  role: 'assistant',
  content: `Soy ${worker.label}. Estoy especializado en ${worker.specialty || 'asistencia general'}. Puedo ayudarte a analizar información, ordenar tareas y trabajar dentro de mi área. ¿Qué necesitas?`,
})

const readChats = (): Record<string, WorkerChatMessage[]> => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) as Record<string, WorkerChatMessage[]> : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const readWorkerChat = (worker: LayoutWorker) => {
  const history = readChats()[worker.id]
  return Array.isArray(history) && history.length ? history : [greetingFor(worker)]
}

const saveWorkerChat = (workerId: string, messages: WorkerChatMessage[]) => {
  const chats = readChats()
  chats[workerId] = messages.slice(-40)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(chats))
}

export default function WorkerChat({ worker, onClose }: WorkerChatProps) {
  const [messages, setMessages] = useState<WorkerChatMessage[]>(() => readWorkerChat(worker))
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const messagesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const next = readWorkerChat(worker)
    setMessages(next)
    setDraft('')
    setError('')
  }, [worker])

  useEffect(() => {
    saveWorkerChat(worker.id, messages)
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, worker.id])

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault()
    const content = draft.trim()
    if (!content || loading) return

    const nextMessages = [...messages, { role: 'user' as const, content }]
    setMessages(nextMessages)
    setDraft('')
    setError('')
    setLoading(true)

    try {
      const reply = await chatWithWorker(worker, nextMessages)
      setMessages((current) => [...current, { role: 'assistant', content: reply }])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo recibir la respuesta de la IA.')
    } finally {
      setLoading(false)
    }
  }

  const clearChat = () => {
    const next = [greetingFor(worker)]
    setMessages(next)
    setError('')
    saveWorkerChat(worker.id, next)
  }

  return (
    <aside className="worker-chat-panel" aria-label={`Chat con ${worker.label}`}>
      <header className="worker-chat-head">
        <div>
          <small>ASISTENTE IA PERSONALIZADO</small>
          <h2>{worker.label}</h2>
          <p>{worker.specialty || 'Asistencia general'}</p>
        </div>
        <button type="button" className="worker-chat-close" onClick={onClose} aria-label="Cerrar chat">x</button>
      </header>
      <div className="worker-chat-status"><span /> IA preparada · historial guardado en este dispositivo</div>
      <div className="worker-chat-messages" ref={messagesRef}>
        {messages.map((message, index) => <div className={`worker-chat-message ${message.role}`} key={`${message.role}-${index}`}><small>{message.role === 'user' ? 'Tú' : worker.label}</small><p>{message.content}</p></div>)}
        {loading ? <div className="worker-chat-message assistant is-thinking"><small>{worker.label}</small><p>Estoy pensando...</p></div> : null}
      </div>
      {error ? <div className="worker-chat-error">{error}<small>En Electron configura `OPENAI_API_KEY`; en web configura la ruta backend de IA.</small></div> : null}
      <form className="worker-chat-form" onSubmit={sendMessage}>
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`Habla con ${worker.label}...`} rows={2} disabled={loading} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} />
        <div className="worker-chat-actions"><button type="button" onClick={clearChat} disabled={loading}>Borrar chat</button><button type="submit" className="worker-chat-send" disabled={loading || !draft.trim()}>Enviar</button></div>
      </form>
    </aside>
  )
}
