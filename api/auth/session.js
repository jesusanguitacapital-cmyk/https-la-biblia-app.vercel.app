import { clearSessionCookie, getSessionFromRequest, toAuthUser } from '../_lib/auth.js'
import { sendJson } from '../_lib/http.js'
import { loadUserRecordById } from '../_lib/store.js'

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    return sendJson(response, { error: 'Metodo no permitido.' }, 405)
  }

  const session = getSessionFromRequest(request)
  if (!session?.sub) {
    return sendJson(response, { user: null }, 401)
  }

  const userRecord = await loadUserRecordById(session.sub)

  if (!userRecord) {
    return sendJson(
      response,
      { user: null, error: 'La cuenta ya no existe en el backend.' },
      401,
      { 'Set-Cookie': clearSessionCookie() },
    )
  }

  return sendJson(response, { user: toAuthUser(userRecord) })
}
