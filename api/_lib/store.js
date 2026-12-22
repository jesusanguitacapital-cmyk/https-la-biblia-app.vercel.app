import { get, put } from '@vercel/blob'
import { createHash } from 'node:crypto'

const USER_PROFILE_PREFIX = 'users/profiles'
const USER_APP_DATA_PREFIX = 'users/app-data'
const USER_OFFICE_LAYOUT_PREFIX = 'users/office-layouts'

export const normalizeEmail = (value = '') => value.trim().toLowerCase()

export const createUserId = (email) => createHash('sha256')
  .update(normalizeEmail(email))
  .digest('hex')
  .slice(0, 32)

export const createUserProfilePath = (userId) => `${USER_PROFILE_PREFIX}/${userId}.json`
export const createUserAppDataPath = (userId) => `${USER_APP_DATA_PREFIX}/${userId}.json`
export const createUserOfficeLayoutPath = (userId) => `${USER_OFFICE_LAYOUT_PREFIX}/${userId}.json`

const streamToText = async (stream) => {
  if (!stream) return ''

  const decoder = new TextDecoder()
  let text = ''
  for await (const chunk of stream) {
    text += decoder.decode(chunk, { stream: true })
  }
  text += decoder.decode()
  return text
}

export const readJsonBlob = async (pathname) => {
  const result = await get(pathname, { access: 'private' })
  if (!result || result.statusCode !== 200 || !result.stream) {
    return null
  }

  const text = await streamToText(result.stream)
  if (!text) {
    return null
  }

  return JSON.parse(text)
}

export const writeJsonBlob = async (pathname, value) => put(
  pathname,
  JSON.stringify(value, null, 2),
  {
    access: 'private',
    allowOverwrite: true,
    contentType: 'application/json; charset=utf-8',
  },
)

export const loadUserRecordByEmail = async (email) => {
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail) return null

  const userId = createUserId(normalizedEmail)
  const record = await readJsonBlob(createUserProfilePath(userId))
  if (!record) {
    return null
  }

  return normalizeEmail(record.email) === normalizedEmail ? record : null
}

export const loadUserRecordById = async (userId) => readJsonBlob(createUserProfilePath(userId))
export const loadUserAppData = async (userId) => readJsonBlob(createUserAppDataPath(userId))
export const saveUserRecord = async (userRecord) => writeJsonBlob(createUserProfilePath(userRecord.id), userRecord)
export const saveUserAppData = async (userId, appData) => writeJsonBlob(createUserAppDataPath(userId), appData)
export const loadUserOfficeLayout = async (userId) => readJsonBlob(createUserOfficeLayoutPath(userId))
export const saveUserOfficeLayout = async (userId, layout) => writeJsonBlob(createUserOfficeLayoutPath(userId), layout)
