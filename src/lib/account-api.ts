import { api } from '@/lib/api'

export type Session = {
  token: string
  name: string
  email: string
  salonName: string
}

const SESSION_KEY = 'seve_session'
const WELCOME_KEY = 'seve_welcome'

function storageAvailable() {
  return typeof window !== 'undefined'
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function readSessionStore(store: Storage): Session | null {
  try {
    const raw = store.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Record<string, unknown> | null
    if (
      !session ||
      typeof session.token !== 'string' ||
      typeof session.email !== 'string' ||
      typeof session.name !== 'string'
    ) {
      return null
    }
    return {
      token: session.token,
      email: session.email,
      name: session.name,
      salonName: typeof session.salonName === 'string' ? session.salonName : '',
    }
  } catch {
    return null
  }
}

export function getSession(): Session | null {
  if (!storageAvailable()) return null
  return readSessionStore(localStorage) ?? readSessionStore(sessionStorage)
}

function persistSession(session: Session, remember: boolean) {
  const raw = JSON.stringify(session)
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  localStorage.removeItem('seve_token')
  const store = remember ? localStorage : sessionStorage
  store.setItem(SESSION_KEY, raw)
}

function savedSalonName(email: string): string {
  try {
    const raw = localStorage.getItem(`salon-profile-mock:${email}`)
    if (!raw) return ''
    const parsed = JSON.parse(raw) as { name?: unknown }
    return typeof parsed.name === 'string' ? parsed.name : ''
  } catch {
    return ''
  }
}

export function rememberSalonName(salonName: string) {
  const session = getSession()
  const nextName = salonName.trim()
  if (!session || !nextName || session.salonName === nextName) return
  const remember = Boolean(localStorage.getItem(SESSION_KEY))
  persistSession({ ...session, salonName: nextName }, remember)
}

export function logout() {
  if (!storageAvailable()) return
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  localStorage.removeItem('seve_token')
}

export function markWelcome() {
  try {
    sessionStorage.setItem(WELCOME_KEY, '1')
  } catch {
    // The profile page still loads without the one-time note.
  }
}

export function takeWelcome() {
  try {
    if (sessionStorage.getItem(WELCOME_KEY) !== '1') return false
    sessionStorage.removeItem(WELCOME_KEY)
    return true
  } catch {
    return false
  }
}

type AuthResponse = {
  token: string
  account: { id: string; name: string; email: string }
}

export async function register(input: {
  name: string
  salonName: string
  email: string
  password: string
}) {
  const name = input.name.trim()
  const salonName = input.salonName.trim()
  const email = normalizeEmail(input.email)

  if (!name) throw new Error('Enter your full name.')
  if (!salonName) throw new Error('Enter your salon name.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid work email.')
  }
  if (input.password.length < 8) {
    throw new Error('Password must be at least 8 characters.')
  }

  const data = await api<AuthResponse>('/accounts', {
    method: 'POST',
    body: JSON.stringify({ name, email, password: input.password }),
  })

  const session: Session = {
    token: data.token,
    name: data.account.name || name,
    email: data.account.email || email,
    salonName,
  }
  persistSession(session, true)
  markWelcome()
  return session
}

export async function login(input: {
  email: string
  password: string
  remember: boolean
}) {
  const email = normalizeEmail(input.email)
  if (!email || !input.password) {
    throw new Error('Enter your work email and password.')
  }

  const data = await api<AuthResponse>('/sessions', {
    method: 'POST',
    body: JSON.stringify({ email, password: input.password }),
  })

  const session: Session = {
    token: data.token,
    name: data.account.name || email,
    email: data.account.email || email,
    salonName: savedSalonName(data.account.email || email),
  }
  persistSession(session, input.remember)
  return session
}
