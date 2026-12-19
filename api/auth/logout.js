import { clearSessionCookie } from '../_lib/auth.js'
import { json } from '../_lib/http.js'

export default async function handler(request) {
  if (request.method !== 'POST') {
    return json({ error: 'Metodo no permitido.' }, 405)
  }

  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() })
}
