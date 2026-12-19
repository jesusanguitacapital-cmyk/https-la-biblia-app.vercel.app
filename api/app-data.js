import { clearSessionCookie, getSessionFromRequest } from './_lib/auth.js'
import { readJsonBody, sendJson } from './_lib/http.js'
import { loadUserAppData, loadUserRecordById, saveUserAppData } from './_lib/store.js'

const isValidAppData = (value) => Boolean(
  value
  && typeof value === 'object'
  && Array.isArray(value.strategies)
  && Array.isArray(value.accounts)
  && Array.isArray(value.operations)
  && Array.isArray(value.algorithms)
  && value.settings
  && typeof value.settings === 'object',
)

const requireUser = async (request, response) => {
  const session = getSessionFromRequest(request)
  if (!session?.sub) {
    return { error: sendJson(response, { error: 'Tu sesion ha caducado. Vuelve a iniciar sesion.' }, 401) }
  }

  const userRecord = await loadUserRecordById(session.sub)
  if (!userRecord) {
    return {
      error: sendJson(
        response,
        { error: 'La cuenta ya no esta disponible en el backend.' },
        401,
        { 'Set-Cookie': clearSessionCookie() },
      ),
    }
  }

  return { userRecord }
}

export default async function handler(request, response) {
  const auth = await requireUser(request, response)
  if (auth.error) {
    return auth.error
  }

  const userId = auth.userRecord.id

  if (request.method === 'GET') {
    const data = await loadUserAppData(userId)
    return sendJson(response, { data })
  }

  if (request.method === 'PUT') {
    let body
    try {
      body = await readJsonBody(request)
    } catch {
      return sendJson(response, { error: 'No se pudo leer la solicitud.' }, 400)
    }

    if (!isValidAppData(body)) {
      return sendJson(response, { error: 'El formato de datos no es valido.' }, 400)
    }

    await saveUserAppData(userId, body)
    return sendJson(response, { ok: true })
  }

  return sendJson(response, { error: 'Metodo no permitido.' }, 405)
}
