import type { OfficeLayout } from '../office/layout'

const OFFICE_LAYOUT_ENDPOINT = '/api/office-layout'

const parseJson = async <T,>(response: Response): Promise<T | null> => {
  try {
    return await response.json() as T
  } catch {
    return null
  }
}

export const loadOnlineOfficeLayout = async (): Promise<OfficeLayout | null> => {
  const response = await fetch(OFFICE_LAYOUT_ENDPOINT, { credentials: 'include', cache: 'no-store' })
  const payload = await parseJson<{ error?: string; layout?: OfficeLayout | null }>(response)
  if (!response.ok) throw new Error(payload?.error ?? 'No se pudo cargar la oficina online.')
  return payload?.layout ?? null
}

export const saveOnlineOfficeLayout = async (layout: OfficeLayout) => {
  const response = await fetch(OFFICE_LAYOUT_ENDPOINT, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ layout }),
  })
  const payload = await parseJson<{ error?: string }>(response)
  if (!response.ok) throw new Error(payload?.error ?? 'No se pudo guardar la oficina online.')
}
