import { clearSessionCookie, getSessionFromRequest, toAuthUser } from '../_lib/auth.js'
import { json } from '../_lib/http.js'
import { loadUserRecordById } from '../_lib/store.js'

export default async function handler(request) {
  if (request.method !== 'GET') {
    return json({ error: 'Metodo no permitido.' }, 405)
  }

  const session = getSessionFromRequest(request)
  if (!session?.sub) {
    return json({ user: null }, 401)
  }

  const userRecord = await loadUserRecordById(session.sub)

  if (!userRecord) {
    return json(
      { user: null, error: 'La cuenta ya no existe en el backend.' },
      401,
      { 'Set-Cookie': clearSessionCookie() },
    )
  }

  return json({ user: toAuthUser(userRecord) })
}
