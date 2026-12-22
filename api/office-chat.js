import { getSessionFromRequest } from './_lib/auth.js'
import { readJsonBody, sendJson } from './_lib/http.js'

const MAX_MESSAGES = 24
const MAX_MESSAGE_LENGTH = 4000

const text = (value, fallback = '') => typeof value === 'string' ? value.trim().slice(0, MAX_MESSAGE_LENGTH) : fallback

const normalizePayload = (body) => {
  const worker = body?.worker && typeof body.worker === 'object' ? body.worker : {}
  const messages = Array.isArray(body?.messages)
    ? body.messages
      .filter((message) => message && (message.role === 'user' || message.role === 'assistant'))
      .map((message) => ({ role: message.role, content: text(message.content) }))
      .filter((message) => message.content)
      .slice(-MAX_MESSAGES)
    : []

  return {
    worker: {
      label: text(worker.label, 'Trabajador de la oficina'),
      description: text(worker.description, 'sin descripción'),
      specialty: text(worker.specialty, 'asistencia general'),
      aiInstructions: text(worker.aiInstructions),
    },
    messages,
  }
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return sendJson(response, { error: 'Metodo no permitido.' }, 405)
  }

  if (!getSessionFromRequest(request)?.sub) {
    return sendJson(response, { error: 'Inicia sesión para utilizar el chat IA.' }, 401)
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return sendJson(response, { error: 'El servidor no tiene configurada la clave OPENAI_API_KEY.' }, 503)
  }

  let body
  try {
    body = await readJsonBody(request)
  } catch {
    return sendJson(response, { error: 'No se pudo leer la solicitud.' }, 400)
  }

  const payload = normalizePayload(body)
  const systemPrompt = `Eres ${payload.worker.label} de Jesús Anguita Capital. Tu especialidad es: ${payload.worker.specialty}. Descripción del puesto: ${payload.worker.description}. Instrucciones específicas del director: ${payload.worker.aiInstructions || `Actúa como especialista en ${payload.worker.specialty}.`}. Responde en español, de forma útil y concreta. No inventes datos, no afirmes que has ejecutado operaciones y separa hechos, hipótesis y riesgos. Si la conversación trata de trading o finanzas, ofrece análisis educativo y gestión del riesgo, no promesas de rentabilidad ni asesoramiento personalizado.`

  try {
    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_CHAT_MODEL || 'gpt-4.1-mini',
        temperature: 0.35,
        max_tokens: 700,
        messages: [{ role: 'system', content: systemPrompt }, ...payload.messages],
      }),
    })

    if (!aiResponse.ok) {
      return sendJson(response, { error: `La IA devolvió ${aiResponse.status}.` }, 502)
    }

    const result = await aiResponse.json()
    const reply = result?.choices?.[0]?.message?.content
    if (typeof reply !== 'string' || !reply.trim()) {
      return sendJson(response, { error: 'La IA no devolvió una respuesta interpretable.' }, 502)
    }

    return sendJson(response, { reply: reply.trim() })
  } catch {
    return sendJson(response, { error: 'No se pudo conectar con el proveedor de IA.' }, 502)
  }
}
