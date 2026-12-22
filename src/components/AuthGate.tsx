import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import type { AuthUser } from '../contexts/AuthContext'

interface AuthGateProps {
  children: ReactNode
}

const LOCAL_DEVICE_SESSION_KEY = 'la-biblia-local-device-session-v1'
const LOCAL_DEVICE_EMAIL = 'local@este-dispositivo.app'
const LOGIN_ENDPOINT = '/api/auth/login'
const SESSION_ENDPOINT = '/api/auth/session'
const LOGOUT_ENDPOINT = '/api/auth/logout'

const normalizeEmail = (value: string) => value.trim().toLowerCase()

const resolveLocalEmail = (value: string) => {
  const trimmed = value.trim()
  return trimmed.includes('@') ? normalizeEmail(trimmed) : LOCAL_DEVICE_EMAIL
}

const buildLocalUser = (draftEmail = ''): AuthUser => {
  const resolvedEmail = resolveLocalEmail(draftEmail)
  const createdAt = new Date().toISOString()
  const displayName = resolvedEmail === LOCAL_DEVICE_EMAIL ? 'Acceso local' : (resolvedEmail.split('@')[0] || 'Acceso local')

  return {
    id: 'local-device-user',
    email: resolvedEmail,
    created_at: createdAt,
    email_confirmed_at: createdAt,
    user_metadata: {
      full_name: displayName,
      business_name: displayName,
      auth_mode: 'local',
    },
  }
}

const readLocalSession = (): AuthUser | null => {
  try {
    const raw = window.localStorage.getItem(LOCAL_DEVICE_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthUser>
    const resolvedEmail = typeof parsed.email === 'string' ? resolveLocalEmail(parsed.email) : LOCAL_DEVICE_EMAIL
    const createdAt = typeof parsed.created_at === 'string' ? parsed.created_at : new Date().toISOString()
    const metadata = parsed.user_metadata && typeof parsed.user_metadata === 'object' ? parsed.user_metadata : {}
    const displayName = typeof metadata.full_name === 'string'
      ? metadata.full_name
      : resolvedEmail === LOCAL_DEVICE_EMAIL
        ? 'Acceso local'
        : (resolvedEmail.split('@')[0] || 'Acceso local')

    return {
      id: typeof parsed.id === 'string' ? parsed.id : 'local-device-user',
      email: resolvedEmail,
      created_at: createdAt,
      email_confirmed_at: typeof parsed.email_confirmed_at === 'string' ? parsed.email_confirmed_at : createdAt,
      user_metadata: {
        ...metadata,
        full_name: displayName,
        business_name: typeof metadata.business_name === 'string' ? metadata.business_name : displayName,
        auth_mode: 'local',
      },
    }
  } catch {
    return null
  }
}

const writeLocalSession = (user: AuthUser) => {
  window.localStorage.setItem(LOCAL_DEVICE_SESSION_KEY, JSON.stringify(user))
}

const parseJson = async <T,>(response: Response): Promise<T | null> => {
  try {
    return await response.json() as T
  } catch {
    return null
  }
}

const readRemoteSession = async () => {
  const response = await fetch(SESSION_ENDPOINT, {
    credentials: 'include',
    cache: 'no-store',
  })

  if (!response.ok) {
    return null
  }

  const payload = await parseJson<{ user?: AuthUser | null }>(response)
  return payload?.user ?? null
}

export function AuthGate({ children }: AuthGateProps) {
  const [remoteUser, setRemoteUser] = useState<AuthUser | null>(null)
  const [localUser, setLocalUser] = useState<AuthUser | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    let mounted = true

    const initialize = async () => {
      const storedLocalUser = readLocalSession()
      if (storedLocalUser && mounted) {
        setLocalUser(storedLocalUser)
      }

      try {
        const nextRemoteUser = await readRemoteSession()
        if (mounted) {
          setRemoteUser(nextRemoteUser)
        }
      } catch {
        if (mounted) {
          setMessage('El acceso online está reconectándose. Puedes entrar en este dispositivo mientras tanto.')
        }
      } finally {
        if (mounted) {
          setIsChecking(false)
        }
      }
    }

    void initialize()

    return () => {
      mounted = false
    }
  }, [])

  const user = remoteUser ?? localUser
  const storageMode = remoteUser ? 'online' as const : 'local' as const
  const canUseLocalMode = typeof window !== 'undefined' && Boolean(window.tradingApp)

  const signOut = async () => {
    window.localStorage.removeItem(LOCAL_DEVICE_SESSION_KEY)
    setLocalUser(null)

    try {
      await fetch(LOGOUT_ENDPOINT, {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // Si falla el logout remoto, limpiamos igualmente la sesión visible.
    }

    setRemoteUser(null)
    setMessage('')
    setPassword('')
  }

  const handleLocalDeviceAccess = async () => {
    const nextLocalUser = buildLocalUser(email)
    writeLocalSession(nextLocalUser)
    setLocalUser(nextLocalUser)
    setRemoteUser(null)
    setMessage('')
    setPassword('')

    try {
      await fetch(LOGOUT_ENDPOINT, {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // No bloqueamos el acceso local por un fallo de red.
    }
  }

  const authValue = {
    user: user as AuthUser,
    storageMode,
    refreshProfile: async () => {
      if (storageMode === 'local') return

      try {
        const nextRemoteUser = await readRemoteSession()
        setRemoteUser(nextRemoteUser)
      } catch {
        setMessage('No se pudo refrescar la sesión online.')
      }
    },
    signOut,
  }

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault()

    if (!email.trim() || !password) {
      setMessage('Introduce el correo y la contraseña.')
      return
    }

    setIsSubmitting(true)
    setMessage('')

    try {
      const response = await fetch(LOGIN_ENDPOINT, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: normalizeEmail(email),
          password,
        }),
      })

      const payload = await parseJson<{ error?: string; user?: AuthUser | null }>(response)

      if (!response.ok || !payload?.user) {
        setMessage(payload?.error ?? 'No se pudo iniciar sesión. Revisa la conexión.')
        return
      }

      window.localStorage.removeItem(LOCAL_DEVICE_SESSION_KEY)
      setLocalUser(null)
      setRemoteUser(payload.user)
      setPassword('')
      setMessage('Sesión online recuperada correctamente.')
    } catch {
      setMessage('No se pudo iniciar sesión. Revisa la conexión.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isChecking) {
    return <div className="auth-shell"><div className="auth-card"><p>Comprobando sesión...</p></div></div>
  }

  if (user) {
    const displayName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : (user.email ?? 'Usuario')
    const sessionLabel = storageMode === 'local' ? 'Modo local en este dispositivo' : (user.email ?? 'Cuenta online')

    return (
      <AuthContext.Provider value={authValue}>
        <div className="account-session-bar">
          <span>{displayName} · {sessionLabel}</span>
        </div>
        {children}
      </AuthContext.Provider>
    )
  }

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={handleLogin}>
        <span className="auth-kicker">La Biblia Trading Journal</span>
        <h1>Accede a tu cuenta</h1>
        <p>Entra con tu correo y contraseña. Tus datos volverán a cargarse desde tu cuenta online.</p>

        <label className="auth-field">
          Correo electrónico
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@email.com" autoComplete="email" />
        </label>

        <label className="auth-field">
          Contraseña
          <div className="auth-password-row">
            <input type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tu contraseña" autoComplete="current-password" />
            <button type="button" onClick={() => setShowPassword((current) => !current)}>{showPassword ? 'Ocultar' : 'Ver'}</button>
          </div>
        </label>

        {message ? <div className="auth-message">{message}</div> : null}

        <button className="button-primary auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Procesando...' : 'Iniciar sesión'}
        </button>

        {canUseLocalMode ? <>
          <button className="button-secondary auth-submit" type="button" onClick={() => void handleLocalDeviceAccess()}>
            Entrar solo en este dispositivo
          </button>
          <p>Este acceso es únicamente para la aplicación de escritorio. En la web, usa tu cuenta online para sincronizar la oficina y tus datos entre dispositivos.</p>
        </> : <p>La versión web utiliza siempre la cuenta online para que la oficina y tus datos estén disponibles desde cualquier dispositivo.</p>}
      </form>
    </div>
  )
}
