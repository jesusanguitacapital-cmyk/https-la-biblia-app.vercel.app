import type { LayoutWorker } from './layout'

export type WorkerChatRole = 'user' | 'assistant'

export interface WorkerChatMessage {
  role: WorkerChatRole
  content: string
}

export interface WorkerChatPayload {
  worker: Pick<LayoutWorker, 'id' | 'label' | 'description' | 'moduleId' | 'specialty' | 'aiInstructions'>
  messages: WorkerChatMessage[]
}

const MAX_MESSAGES = 24
const MAX_MESSAGE_LENGTH = 4000

const cleanMessages = (messages: WorkerChatMessage[]) => messages
  .filter((message) => (message.role === 'user' || message.role === 'assistant') && typeof message.content === 'string')
  .map((message) => ({ role: message.role, content: message.content.trim().slice(0, MAX_MESSAGE_LENGTH) }))
  .filter((message) => message.content)
  .slice(-MAX_MESSAGES)

const buildPayload = (worker: LayoutWorker, messages: WorkerChatMessage[]): WorkerChatPayload => ({
  worker: {
    id: worker.id,
    label: worker.label,
    description: worker.description,
    moduleId: worker.moduleId,
    specialty: worker.specialty,
    aiInstructions: worker.aiInstructions,
  },
  messages: cleanMessages(messages),
})

export async function chatWithWorker(worker: LayoutWorker, messages: WorkerChatMessage[]): Promise<string> {
  const payload = buildPayload(worker, messages)

  if (typeof window !== 'undefined' && window.tradingApp?.chatWithWorker) {
    return window.tradingApp.chatWithWorker(payload)
  }

  const endpoint = import.meta.env.VITE_AI_CHAT_ENDPOINT as string | undefined
  const response = await fetch(endpoint || '/api/office-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })

  let result: { reply?: string; error?: string } | null = null
  try {
    result = await response.json() as { reply?: string; error?: string }
  } catch {
    result = null
  }

  if (!response.ok || !result?.reply) {
    throw new Error(result?.error || 'No se pudo conectar con la IA.')
  }

  return result.reply
}
