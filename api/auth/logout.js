import { clearSessionCookie } from '../_lib/auth.js'
import { sendJson } from '../_lib/http.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return sendJson(response, { error: 'Metodo no permitido.' }, 405)
  }

  return sendJson(response, { ok: true }, 200, { 'Set-Cookie': clearSessionCookie() })
}
