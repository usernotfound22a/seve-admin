import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

export const Route = createFileRoute('/')({ component: BookingsPage })

const apiBase = (
  import.meta.env.VITE_SEVE_API_URL || 'http://localhost:8080/v1'
).replace(/\/$/, '')

type APIOptions = RequestInit & { token?: string }

async function api<T>(path: string, options: APIOptions = {}): Promise<T> {
  const { token, ...init } = options
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${apiBase}${path}`, { ...init, headers })
  let body: unknown = {}
  const text = await response.text()
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      if (response.ok)
        throw new Error('The server returned an invalid response.')
    }
  }
  if (!response.ok) {
    const error = body as { message?: string }
    throw new Error(error.message || `Request failed (${response.status}).`)
  }
  return body as T
}

type Appointment = {
  id: string
  client_id: string
  client_name?: string
  service_name: string
  lines: { service_id: string; service_name: string }[]
  location_id: string
  location_name: string
  professional_id: string
  professional_name: string
  start: string
  end: string
  time_zone: string
  status: string
}

type Slot = {
  start: string
  end: string
  professional_id: string
  professional_name: string
}

type Client = {
  account_id: string
  name?: string
  email?: string
  closed: boolean
}

type Location = { id: string; name: string; state: string }
type Service = { id: string; name: string; state: string }
type Professional = { id: string; name: string; state: string }
type Account = { name: string; email: string }

function formatBookingTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatSlotTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function today() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function BookingsPage() {
  const [token, setToken] = useState(() =>
    typeof window === 'undefined'
      ? ''
      : localStorage.getItem('seve-session-token') || '',
  )
  const [account, setAccount] = useState<Account | null>(null)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [date, setDate] = useState(today)
  const [staffFilter, setStaffFilter] = useState('')
  const [visits, setVisits] = useState<Appointment[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [professionals, setProfessionals] = useState<Professional[]>([])
  const [locationId, setLocationId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [professionalId, setProfessionalId] = useState('')
  const [clientId, setClientId] = useState('')
  const [bookingDate, setBookingDate] = useState(today)
  const [slots, setSlots] = useState<Slot[]>([])
  const [bookingTimeZone, setBookingTimeZone] = useState('')
  const [slotStart, setSlotStart] = useState('')
  const [movingId, setMovingId] = useState('')
  const [moveDate, setMoveDate] = useState('')
  const [moveSlots, setMoveSlots] = useState<Slot[]>([])
  const [moveTimeZone, setMoveTimeZone] = useState('')
  const [moveStart, setMoveStart] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!token) {
      setAccount(null)
      setVisits([])
      return
    }
    let active = true
    api<{ account: Account }>('/session', { token })
      .then(({ account: current }) => {
        if (active) setAccount(current)
      })
      .catch((cause: unknown) => {
        if (!active) return
        localStorage.removeItem('seve-session-token')
        setToken('')
        setError(
          cause instanceof Error ? cause.message : 'Your session has expired.',
        )
      })
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    if (!token || !account) return
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const query = new URLSearchParams({ date })
    if (staffFilter) query.set('professional_id', staffFilter)
    api<{ visits: Appointment[] }>(`/schedule?${query}`, {
      token,
      signal: controller.signal,
    })
      .then(({ visits: rows }) => {
        setVisits(rows)
        setLoading(false)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(
          cause instanceof Error ? cause.message : 'Could not load bookings.',
        )
        setLoading(false)
      })
    return () => controller.abort()
  }, [account, date, staffFilter, token, refreshKey])

  useEffect(() => {
    if (!token || !account) return
    const controller = new AbortController()
    Promise.all([
      api<{ clients: Client[] }>('/clients', {
        token,
        signal: controller.signal,
      }),
      api<{ locations: Location[] }>('/locations', {
        token,
        signal: controller.signal,
      }),
      api<{ services: Service[] }>('/services', {
        token,
        signal: controller.signal,
      }),
      api<{ professionals: Professional[] }>('/professionals', {
        token,
        signal: controller.signal,
      }),
    ])
      .then(
        ([clientResult, locationResult, serviceResult, professionalResult]) => {
          setClients(clientResult.clients.filter((client) => !client.closed))
          setLocations(
            locationResult.locations.filter(
              (location) => location.state === 'active',
            ),
          )
          setServices(
            serviceResult.services.filter(
              (service) => service.state === 'active',
            ),
          )
          setProfessionals(
            professionalResult.professionals.filter(
              (professional) => professional.state === 'active',
            ),
          )
        },
      )
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load salon details.',
          )
        }
      })
    return () => controller.abort()
  }, [account, token])

  useEffect(() => {
    if (!locationId || !serviceId || !bookingDate) {
      setSlots([])
      setSlotStart('')
      setBookingTimeZone('')
      return
    }
    setSlots([])
    setSlotStart('')
    setBookingTimeZone('')
    const controller = new AbortController()
    const query = new URLSearchParams({
      service_id: serviceId,
      date: bookingDate,
    })
    if (professionalId) query.set('professional_id', professionalId)
    api<{ slots: Slot[]; time_zone: string }>(
      `/locations/${locationId}/availability?${query}`,
      { signal: controller.signal },
    )
      .then(({ slots: available, time_zone: zone }) => {
        setSlots(available)
        setBookingTimeZone(zone)
        setSlotStart((selected) =>
          available.some((slot) => slot.start === selected)
            ? selected
            : available[0]?.start || '',
        )
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setSlots([])
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load availability.',
          )
        }
      })
    return () => controller.abort()
  }, [bookingDate, locationId, professionalId, serviceId])

  const movingVisit = visits.find((visit) => visit.id === movingId)
  useEffect(() => {
    if (!movingVisit || !moveDate) {
      setMoveSlots([])
      setMoveStart('')
      setMoveTimeZone('')
      return
    }
    setMoveSlots([])
    setMoveStart('')
    setMoveTimeZone('')
    const query = new URLSearchParams({
      date: moveDate,
      professional_id: movingVisit.professional_id,
    })
    movingVisit.lines.forEach((line) =>
      query.append('service_ids', line.service_id),
    )
    const controller = new AbortController()
    api<{ slots: Slot[]; time_zone: string }>(
      `/locations/${movingVisit.location_id}/availability?${query}`,
      { signal: controller.signal },
    )
      .then(({ slots: available, time_zone: zone }) => {
        setMoveSlots(available)
        setMoveTimeZone(zone)
        setMoveStart((selected) =>
          available.some((slot) => slot.start === selected)
            ? selected
            : available[0]?.start || '',
        )
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setMoveSlots([])
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load availability.',
          )
        }
      })
    return () => controller.abort()
  }, [movingVisit, moveDate])

  async function authenticate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    const registering = authMode === 'register'
    try {
      const result = await api<{ token: string; account: Account }>(
        registering ? '/accounts' : '/sessions',
        {
          method: 'POST',
          body: JSON.stringify({
            ...(registering ? { name } : {}),
            email,
            password,
          }),
        },
      )
      localStorage.setItem('seve-session-token', result.token)
      setAccount(result.account)
      setToken(result.token)
      setName('')
      setPassword('')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : registering
            ? 'Could not create an account.'
            : 'Could not sign in.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function signOut() {
    try {
      await api('/session', { method: 'DELETE', token })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not end the session.',
      )
    } finally {
      localStorage.removeItem('seve-session-token')
      setToken('')
      setAccount(null)
    }
  }

  async function createBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const slot = slots.find((candidate) => candidate.start === slotStart)
    if (!slot) {
      setError('Choose an available time before creating the booking.')
      return
    }
    setError('')
    setNotice('')
    try {
      await api('/appointments', {
        method: 'POST',
        token,
        body: JSON.stringify({
          client_id: clientId,
          location_id: locationId,
          service_id: serviceId,
          professional_id: slot.professional_id,
          start: slot.start,
        }),
      })
      setNotice('Booking created.')
      setRefreshKey((current) => current + 1)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not create booking.',
      )
    }
  }

  async function cancelBooking(visit: Appointment) {
    setError('')
    setNotice('')
    try {
      await api(`/appointments/${visit.id}/cancel`, { method: 'POST', token })
      setNotice('Booking cancelled.')
      setRefreshKey((current) => current + 1)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not cancel booking.',
      )
    }
  }

  async function rescheduleBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!movingVisit || !moveStart) return
    const slot = moveSlots.find((candidate) => candidate.start === moveStart)
    if (!slot) {
      setError('Choose an available time before rescheduling.')
      return
    }
    setError('')
    setNotice('')
    try {
      await api(`/appointments/${movingVisit.id}/reschedule`, {
        method: 'POST',
        token,
        body: JSON.stringify({ start: slot.start }),
      })
      setNotice('Booking rescheduled.')
      setMovingId('')
      setRefreshKey((current) => current + 1)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not reschedule booking.',
      )
    }
  }

  if (!token || !account) {
    return (
      <main className="auth-page">
        <form className="auth-card" onSubmit={authenticate}>
          <p className="eyebrow">Seve / Salon dashboard</p>
          <h1>
            {authMode === 'register'
              ? 'Create your account'
              : 'Sign in to manage bookings'}
          </h1>
          <p className="page-description">
            {authMode === 'register'
              ? `Create an account to get started. Salon owner access requires a business profile.`
              : `Use your salon owner account. The dashboard connects to ${apiBase}.`}
          </p>
          {authMode === 'register' && (
            <label className="booking-field">
              <span>Name</span>
              <input
                autoComplete="name"
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}
          <label className="booking-field">
            <span>Email</span>
            <input
              autoComplete="username"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="booking-field">
            <span>Password</span>
            <input
              autoComplete={
                authMode === 'register' ? 'new-password' : 'current-password'
              }
              maxLength={72}
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          {error && (
            <p className="message message-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="button button-dark"
            disabled={loading}
            type="submit"
          >
            {loading
              ? 'Please wait…'
              : authMode === 'register'
                ? 'Create account'
                : 'Sign in'}
          </button>
          <button
            className="auth-toggle"
            onClick={() => {
              setAuthMode((mode) => (mode === 'login' ? 'register' : 'login'))
              setError('')
            }}
            type="button"
          >
            {authMode === 'login'
              ? 'Create an account'
              : 'Already have an account? Sign in'}
          </button>
        </form>
      </main>
    )
  }

  return (
    <div className="dashboard booking-dashboard">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Seve home">
          SEVE / BOOK
        </a>
        <div className="breadcrumb">
          <span>Salon workspace</span>
          <span className="breadcrumb-divider">/</span>
          <span>Bookings</span>
        </div>
        <div className="topbar-actions">
          <span className="profile-button">{account.name}</span>
          <button
            className="button button-outline"
            onClick={signOut}
            type="button"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="nav-group">
            <p className="nav-heading">Workspace</p>
            <span className="nav-link nav-link-active">Bookings</span>
            <span className="nav-link">Services</span>
            <span className="nav-link">Staff</span>
          </div>
        </aside>

        <main className="main-content">
          <div className="page-heading-row">
            <div className="page-heading">
              <p className="eyebrow">Workspace / Calendar</p>
              <h1>Bookings</h1>
              <p className="page-description">
                Create, reschedule and cancel client bookings.
              </p>
            </div>
            <button
              className="button button-outline"
              onClick={() => setRefreshKey((key) => key + 1)}
              type="button"
            >
              Refresh
            </button>
          </div>

          {error && (
            <p className="message message-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="message message-success" role="status">
              {notice}
            </p>
          )}

          <section className="booking-filters" aria-label="Booking filters">
            <label className="booking-field">
              <span>Booking date</span>
              <input
                onChange={(event) => setDate(event.target.value)}
                type="date"
                value={date}
              />
            </label>
            <label className="booking-field">
              <span>Staff member</span>
              <select
                onChange={(event) => setStaffFilter(event.target.value)}
                value={staffFilter}
              >
                <option value="">All staff</option>
                {professionals.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="booking-count">
              {loading ? 'Loading…' : `${visits.length} bookings`}
            </p>
          </section>

          <div className="table-scroll">
            <table className="bookings-table">
              <thead>
                <tr>
                  <th scope="col">Date &amp; time</th>
                  <th scope="col">Client</th>
                  <th scope="col">Service</th>
                  <th scope="col">Staff</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visits.map((visit) => (
                  <tr key={visit.id}>
                    <td>{formatBookingTime(visit.start, visit.time_zone)}</td>
                    <td>{visit.client_name || 'Client details unavailable'}</td>
                    <td>{visit.service_name}</td>
                    <td>{visit.professional_name}</td>
                    <td>
                      <span className={`status-pill status-${visit.status}`}>
                        {visit.status}
                      </span>
                    </td>
                    <td>
                      {visit.status === 'confirmed' ? (
                        <div className="booking-actions">
                          <button
                            className="edit-button"
                            onClick={() => {
                              setMovingId(visit.id)
                              setMoveDate(visit.start.slice(0, 10))
                              setMoveStart('')
                            }}
                            type="button"
                          >
                            Reschedule
                          </button>
                          <button
                            className="edit-button cancel-action"
                            onClick={() => cancelBooking(visit)}
                            type="button"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && visits.length === 0 && (
                  <tr>
                    <td className="empty-state" colSpan={6}>
                      No bookings for this date.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {movingVisit && (
            <form className="reschedule-panel" onSubmit={rescheduleBooking}>
              <div>
                <p className="eyebrow">Rescheduling</p>
                <h2>
                  {movingVisit.service_name} with{' '}
                  {movingVisit.professional_name}
                </h2>
              </div>
              <label className="booking-field">
                <span>New date</span>
                <input
                  min={today()}
                  onChange={(event) => setMoveDate(event.target.value)}
                  required
                  type="date"
                  value={moveDate}
                />
              </label>
              <label className="booking-field">
                <span>Available time</span>
                <select
                  onChange={(event) => setMoveStart(event.target.value)}
                  required
                  value={moveStart}
                >
                  {moveSlots.length === 0 && (
                    <option value="">No available times</option>
                  )}
                  {moveSlots.map((slot) => (
                    <option key={slot.start} value={slot.start}>
                      {formatSlotTime(slot.start, moveTimeZone)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="panel-actions">
                <button
                  className="button button-dark"
                  disabled={!moveStart}
                  type="submit"
                >
                  Save new time
                </button>
                <button
                  className="button button-outline"
                  onClick={() => setMovingId('')}
                  type="button"
                >
                  Keep current time
                </button>
              </div>
            </form>
          )}

          <section
            className="create-panel"
            aria-labelledby="create-booking-title"
          >
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Owner tools</p>
                <h2 id="create-booking-title">Create a booking</h2>
              </div>
              <p>Choose an existing client and an available time.</p>
            </div>
            <form className="create-booking-form" onSubmit={createBooking}>
              <label className="booking-field">
                <span>Client</span>
                <select
                  onChange={(event) => setClientId(event.target.value)}
                  required
                  value={clientId}
                >
                  <option value="">Select a client</option>
                  {clients.map((client) => (
                    <option key={client.account_id} value={client.account_id}>
                      {client.name || client.email || client.account_id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-field">
                <span>Location</span>
                <select
                  onChange={(event) => setLocationId(event.target.value)}
                  required
                  value={locationId}
                >
                  <option value="">Select location</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-field">
                <span>Service</span>
                <select
                  onChange={(event) => setServiceId(event.target.value)}
                  required
                  value={serviceId}
                >
                  <option value="">Select service</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-field">
                <span>Preferred staff</span>
                <select
                  onChange={(event) => setProfessionalId(event.target.value)}
                  value={professionalId}
                >
                  <option value="">Any available staff</option>
                  {professionals.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-field">
                <span>Date</span>
                <input
                  min={today()}
                  onChange={(event) => setBookingDate(event.target.value)}
                  required
                  type="date"
                  value={bookingDate}
                />
              </label>
              <label className="booking-field">
                <span>Available time</span>
                <select
                  onChange={(event) => setSlotStart(event.target.value)}
                  required
                  value={slotStart}
                >
                  {slots.length === 0 && (
                    <option value="">No available times</option>
                  )}
                  {slots.map((slot) => (
                    <option
                      key={`${slot.start}-${slot.professional_id}`}
                      value={slot.start}
                    >
                      {formatSlotTime(slot.start, bookingTimeZone)} ·{' '}
                      {slot.professional_name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="panel-actions">
                <button
                  className="button button-dark"
                  disabled={!clientId || !slotStart}
                  type="submit"
                >
                  Create booking
                </button>
              </div>
              {clients.length === 0 && (
                <p className="form-hint">
                  Clients appear here after their first booking.
                </p>
              )}
            </form>
          </section>
        </main>
      </div>
    </div>
  )
}
