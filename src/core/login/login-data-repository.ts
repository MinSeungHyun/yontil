import { onSessionRefreshed } from './refresh-session'

const LOGIN_DATA_KEY = 'loginData'
const LEGACY_LOGIN_DATA_KEY = 'yontilAuthData'

export interface LoginData {
  id: string
  password: string
}

export async function setLoginData(loginData: LoginData): Promise<void> {
  const loginDataString = btoa(JSON.stringify(loginData))
  await chrome.storage.local.set({ [LOGIN_DATA_KEY]: loginDataString })

  await onSessionRefreshed()
}

export async function getLoginData(): Promise<LoginData | null> {
  const { loginData } = await chrome.storage.local.get(LOGIN_DATA_KEY)
  if (!loginData) return null

  return JSON.parse(atob(loginData))
}

export async function removeLoginData(): Promise<void> {
  await Promise.all([
    chrome.storage.local.remove([LOGIN_DATA_KEY, LEGACY_LOGIN_DATA_KEY]),
    chrome.storage.sync.remove(LEGACY_LOGIN_DATA_KEY),
  ])
}
