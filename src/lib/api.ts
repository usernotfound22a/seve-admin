import { getSession, logout } from '@/lib/account-api'

export const API_BASE = '/api/v1'

type ApiOptions = RequestInit & { token?: string }

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function api<T>(path: string, init: ApiOptions = {}): Promise<T> {
  const { token, ...request } = init
  const authToken = token ?? getSession()?.token
  const headers = new Headers(request.headers)
  if (request.body) headers.set('Content-Type', 'application/json')
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { ...request, headers })
  } catch {
    throw new ApiError('Could not reach the server. Check your connection.', 0)
  }

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      if (response.ok) {
        throw new ApiError(
          'The server returned an invalid response.',
          response.status,
        )
      }
    }
  }

  if (!response.ok) {
    const err = body as { error?: { message?: string; code?: string } } | null
    if (response.status === 401) logout()
    throw new ApiError(
      err?.error?.message || `Request failed (${response.status}).`,
      response.status,
      err?.error?.code,
    )
  }

  return body as T
}
