import { clearSessionCookie, getSessionFromRequest } from './_lib/auth.js'
import { json } from './_lib/http.js'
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

const requireUser = async (request) => {
  const session = getSessionFromRequest(request)
  if (!session?.sub) {
    return { error: json({ error: 'Tu sesion ha caducado. Vuelve a iniciar sesion.' }, 401) }
  }

  const userRecord = await loadUserRecordById(session.sub)
  if (!userRecord) {
    return {
      error: json(
        { error: 'La cuenta ya no esta disponible en el backend.' },
        401,
        { 'Set-Cookie': clearSessionCookie() },
      ),
    }
  }

  return { userRecord }
}

export default async function handler(request) {
  const auth = await requireUser(request)
  if (auth.error) {
    return auth.error
  }

  const userId = auth.userRecord.id

  if (request.method === 'GET') {
    const data = await loadUserAppData(userId)
    return json({ data })
  }

  if (request.method === 'PUT') {
    let body
    try {
      body = await request.json()
    } catch {
      return json({ error: 'No se pudo leer la solicitud.' }, 400)
    }

    if (!isValidAppData(body)) {
      return json({ error: 'El formato de datos no es valido.' }, 400)
    }

    await saveUserAppData(userId, body)
    return json({ ok: true })
  }

  return json({ error: 'Metodo no permitido.' }, 405)
}
