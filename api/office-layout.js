import { clearSessionCookie, getSessionFromRequest } from './_lib/auth.js'
import { readJsonBody, sendJson } from './_lib/http.js'
import { loadUserOfficeLayout, loadUserRecordById, saveUserOfficeLayout } from './_lib/store.js'

const requireUser = async (request, response) => {
  const session = getSessionFromRequest(request)
  if (!session?.sub) {
    return { error: sendJson(response, { error: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' }, 401) }
  }

  const userRecord = await loadUserRecordById(session.sub)
  if (!userRecord) {
    return {
      error: sendJson(
        response,
        { error: 'La cuenta ya no está disponible en el backend.' },
        401,
        { 'Set-Cookie': clearSessionCookie() },
      ),
    }
  }

  return { userRecord }
}

const isValidLayout = (value) => Boolean(
  value
  && typeof value === 'object'
  && value.grid
  && Array.isArray(value.objects)
  && Array.isArray(value.workers)
  && Array.isArray(value.zones)
  && value.walls
  && Array.isArray(value.walls.ne)
  && Array.isArray(value.walls.nw),
)

export default async function handler(request, response) {
  const auth = await requireUser(request, response)
  if (auth.error) return auth.error

  if (request.method === 'GET') {
    const layout = await loadUserOfficeLayout(auth.userRecord.id)
    return sendJson(response, { layout })
  }

  if (request.method === 'PUT') {
    let body
    try {
      body = await readJsonBody(request)
    } catch {
      return sendJson(response, { error: 'No se pudo leer la solicitud.' }, 400)
    }

    if (!isValidLayout(body?.layout)) {
      return sendJson(response, { error: 'El formato de la oficina no es válido.' }, 400)
    }

    await saveUserOfficeLayout(auth.userRecord.id, body.layout)
    return sendJson(response, { ok: true })
  }

  return sendJson(response, { error: 'Método no permitido.' }, 405)
}
