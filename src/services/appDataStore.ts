import type { AppData } from '../types'

const LOCAL_DEVICE_USER_ID = 'local-device-user'
const LOCAL_APP_DATA_KEY = 'trading-coach-data'
const APP_DATA_ENDPOINT = '/api/app-data'

const isLocalDeviceUser = (userId: string) => userId === LOCAL_DEVICE_USER_ID

const readLocalAppData = (): AppData | null => {
  try {
    const raw = window.localStorage.getItem(LOCAL_APP_DATA_KEY)
    return raw ? JSON.parse(raw) as AppData : null
  } catch {
    return null
  }
}

const writeLocalAppData = (appData: AppData) => {
  window.localStorage.setItem(LOCAL_APP_DATA_KEY, JSON.stringify(appData))
}

const parseJson = async <T,>(response: Response): Promise<T | null> => {
  try {
    return await response.json() as T
  } catch {
    return null
  }
}

export const loadUserAppData = async (userId: string): Promise<AppData | null> => {
  if (isLocalDeviceUser(userId)) {
    return readLocalAppData()
  }

  const response = await fetch(APP_DATA_ENDPOINT, {
    credentials: 'include',
    cache: 'no-store',
  })

  if (response.status === 404) {
    return null
  }

  const payload = await parseJson<{ error?: string; data?: AppData | null }>(response)

  if (!response.ok) {
    throw new Error(payload?.error ?? 'No se pudieron cargar los datos online.')
  }

  return payload?.data ?? null
}

export const saveUserAppData = async (userId: string, appData: AppData) => {
  if (isLocalDeviceUser(userId)) {
    writeLocalAppData(appData)
    return
  }

  const response = await fetch(APP_DATA_ENDPOINT, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(appData),
  })

  const payload = await parseJson<{ error?: string }>(response)

  if (!response.ok) {
    throw new Error(payload?.error ?? 'No se pudieron guardar los datos online.')
  }
}
