import { buildSessionCookie, createSessionToken, toAuthUser, verifyPassword } from '../_lib/auth.js'
import { readJsonBody, sendJson } from '../_lib/http.js'
import { loadUserRecordByEmail, normalizeEmail } from '../_lib/store.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return sendJson(response, { error: 'Metodo no permitido.' }, 405)
  }

  let body
  try {
    body = await readJsonBody(request)
  } catch {
    return sendJson(response, { error: 'No se pudo leer la solicitud.' }, 400)
  }

  const email = normalizeEmail(body?.email ?? '')
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!email || !password) {
    return sendJson(response, { error: 'Introduce el correo y la contraseña.' }, 400)
  }

  const userRecord = await loadUserRecordByEmail(email)

  if (!userRecord || !verifyPassword(password, userRecord.passwordHash)) {
    return sendJson(response, { error: 'Correo o contraseña incorrectos.' }, 401)
  }

  const sessionToken = createSessionToken(userRecord)

  return sendJson(
    response,
    { user: toAuthUser(userRecord) },
    200,
    { 'Set-Cookie': buildSessionCookie(sessionToken) },
  )
}
