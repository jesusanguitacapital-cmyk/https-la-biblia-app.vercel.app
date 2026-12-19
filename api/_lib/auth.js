import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const SESSION_COOKIE_NAME = 'la_biblia_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

const base64UrlEncode = (value) => Buffer.from(value).toString('base64url')
const base64UrlDecode = (value) => Buffer.from(value, 'base64url').toString('utf8')

const getSecret = () => {
  const secret = process.env.APP_AUTH_SECRET || process.env.BLOB_READ_WRITE_TOKEN
  if (!secret) {
    throw new Error('Falta el secreto de autenticación del backend.')
  }
  return secret
}

const signValue = (value) => createHmac('sha256', getSecret()).update(value).digest('base64url')

export const hashPassword = (password, salt = randomBytes(16).toString('hex')) => {
  const passwordHash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${passwordHash}`
}

export const verifyPassword = (password, storedHash) => {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false
  }

  const [salt, expectedHash] = storedHash.split(':')
  if (!salt || !expectedHash) {
    return false
  }

  const actualHash = scryptSync(password, salt, 64).toString('hex')
  const expectedBuffer = Buffer.from(expectedHash, 'hex')
  const actualBuffer = Buffer.from(actualHash, 'hex')

  if (expectedBuffer.length !== actualBuffer.length) {
    return false
  }

  return timingSafeEqual(expectedBuffer, actualBuffer)
}

export const toAuthUser = (userRecord) => ({
  id: userRecord.id,
  email: userRecord.email,
  created_at: userRecord.createdAt,
  email_confirmed_at: userRecord.createdAt,
  user_metadata: {
    full_name: userRecord.fullName,
    business_name: userRecord.fullName,
    auth_mode: 'vercel',
  },
})

export const createSessionToken = (userRecord) => {
  const now = Math.floor(Date.now() / 1000)
  const payload = {
    sub: userRecord.id,
    email: userRecord.email,
    fullName: userRecord.fullName,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  }

  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const signature = signValue(encodedPayload)
  return `${encodedPayload}.${signature}`
}

const parseCookies = (headerValue = '') => Object.fromEntries(
  headerValue
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separatorIndex = entry.indexOf('=')
      if (separatorIndex === -1) return [entry, '']
      return [entry.slice(0, separatorIndex), decodeURIComponent(entry.slice(separatorIndex + 1))]
    }),
)

export const getSessionFromRequest = (request) => {
  const headers = request?.headers
  const cookieHeader = typeof headers?.get === 'function'
    ? headers.get('cookie') ?? ''
    : headers?.cookie ?? headers?.Cookie ?? ''
  const cookies = parseCookies(cookieHeader)
  const token = cookies[SESSION_COOKIE_NAME]

  if (!token) {
    return null
  }

  const [encodedPayload, signature] = token.split('.')
  if (!encodedPayload || !signature) {
    return null
  }

  const expectedSignature = signValue(encodedPayload)
  const expectedBuffer = Buffer.from(expectedSignature)
  const providedBuffer = Buffer.from(signature)

  if (expectedBuffer.length !== providedBuffer.length || !timingSafeEqual(expectedBuffer, providedBuffer)) {
    return null
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload))
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export const buildSessionCookie = (token) => `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`
export const clearSessionCookie = () => `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
