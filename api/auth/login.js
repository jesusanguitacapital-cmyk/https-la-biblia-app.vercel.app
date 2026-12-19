import { buildSessionCookie, createSessionToken, toAuthUser, verifyPassword } from '../_lib/auth.js'
import { json } from '../_lib/http.js'
import { loadUserRecordByEmail, normalizeEmail } from '../_lib/store.js'

export default async function handler(request) {
  if (request.method !== 'POST') {
    return json({ error: 'Metodo no permitido.' }, 405)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'No se pudo leer la solicitud.' }, 400)
  }

  const email = normalizeEmail(body?.email ?? '')
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!email || !password) {
    return json({ error: 'Introduce el correo y la contraseña.' }, 400)
  }

  const userRecord = await loadUserRecordByEmail(email)

  if (!userRecord || !verifyPassword(password, userRecord.passwordHash)) {
    return json({ error: 'Correo o contraseña incorrectos.' }, 401)
  }

  const sessionToken = createSessionToken(userRecord)

  return json(
    { user: toAuthUser(userRecord) },
    200,
    { 'Set-Cookie': buildSessionCookie(sessionToken) },
  )
}
