import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  createFileRoute,
  Link,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import { getSession, logout } from '@/lib/account-api'
import { api, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export const Route = createFileRoute('/services')({
  beforeLoad: () => {
    if (!getSession()) throw redirect({ to: '/login' })
  },
  component: ServicesPage,
})

type ServiceItem = {
  id: string
  name: string
  description: string
  duration_minutes: number
  price_minor: number
  currency: string
  state: string
}

type Business = {
  id: string
  name: string
  description?: string
  contact_email: string
  currency: string
}

const nav = ['Calendar', 'Salon profile', 'Services', 'Staff']
const settings = ['Booking settings', 'Account & billing']

function formatPrice(minor: number, currency: string) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: currency || 'GBP',
  }).format(minor / 100)
}

function NavItem({
  children,
  active,
  to,
  onClick,
}: {
  children: React.ReactNode
  active?: boolean
  to?: string
  onClick?: () => void
}) {
  const className = `w-full text-left rounded-lg px-3 py-2 text-sm transition-colors border-l-4 ${
    active
      ? 'bg-secondary text-primary font-semibold border-gold'
      : 'text-white/85 hover:bg-white/10 border-transparent'
  }`
  if (to) {
    return (
      <Link to={to} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  )
}

function ServicesPage() {
  const navigate = useNavigate()
  const session = getSession()
  const [accountName, setAccountName] = useState(session?.name || 'Account')
  const [business, setBusiness] = useState<Business | null>(null)
  const [services, setServices] = useState<ServiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [needsBusiness, setNeedsBusiness] = useState(false)
  const [notice, setNotice] = useState<{
    type: 'error' | 'success'
    text: string
  } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState('30')
  const [price, setPrice] = useState('')

  const [bizName, setBizName] = useState(session?.salonName || '')
  const [contactEmail, setContactEmail] = useState(session?.email || '')
  const [currency, setCurrency] = useState('GBP')
  const [locationName, setLocationName] = useState('Main salon')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [phone, setPhone] = useState('')

  async function load() {
    setLoading(true)
    try {
      const current = await api<{ account: { name?: string } }>('/session')
      if (current.account.name) setAccountName(current.account.name)
      const data = await api<{ business: Business }>('/business')
      setBusiness(data.business)
      setNeedsBusiness(false)
      setBizName(data.business.name)
      setCurrency(data.business.currency)
      if (data.business.contact_email)
        setContactEmail(data.business.contact_email)
      const list = await api<{ services: ServiceItem[] }>('/services')
      setServices(list.services)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return
      if (err instanceof ApiError && err.status === 404) {
        setBusiness(null)
        setNeedsBusiness(true)
      } else {
        setNotice({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'We could not load your services.',
        })
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    setSubmitting(true)
    try {
      const data = await api<{ business: Business }>('/business', {
        method: 'POST',
        body: JSON.stringify({
          name: bizName,
          description: '',
          contact_email: contactEmail,
          currency,
          location: {
            name: locationName,
            address,
            city,
            time_zone: 'UTC',
            phone,
            hours: [
              { weekday: 'monday', opens: '09:00', closes: '19:00' },
              { weekday: 'tuesday', opens: '09:00', closes: '19:00' },
              { weekday: 'wednesday', opens: '09:00', closes: '19:00' },
              { weekday: 'thursday', opens: '09:00', closes: '19:00' },
              { weekday: 'friday', opens: '09:00', closes: '19:00' },
              { weekday: 'saturday', opens: '09:00', closes: '18:00' },
            ],
          },
        }),
      })
      setBusiness(data.business)
      setNeedsBusiness(false)
      await load()
      setNotice({
        type: 'success',
        text: 'Salon set up. You can now add services.',
      })
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'We could not set up your salon.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    setSubmitting(true)
    try {
      await api('/services', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          duration_minutes: Number(duration),
          price_minor: Math.round(Number(price) * 100),
        }),
      })
      setName('')
      setDescription('')
      setDuration('30')
      setPrice('')
      await load()
      setNotice({ type: 'success', text: 'Service added.' })
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'We could not add this service.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleState(item: ServiceItem) {
    setNotice(null)
    try {
      await api(`/services/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: item.name,
          description: item.description,
          duration_minutes: item.duration_minutes,
          price_minor: item.price_minor,
          state: item.state === 'active' ? 'withdrawn' : 'active',
        }),
      })
      await load()
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'We could not update this service.',
      })
    }
  }

  function handleLogout() {
    logout()
    navigate({ to: '/login', replace: true })
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="flex h-16 items-center justify-between border-b-4 border-gold bg-primary px-6">
        <span className="font-semibold tracking-wide text-white">
          SALON / <span className="text-gold">BOOK</span>
          <span className="ml-4 text-xs font-normal text-white/80">
            Business
          </span>
        </span>
        <div className="flex items-center gap-4">
          <Link
            to="/salon"
            search={{ locationId: '', q: '' }}
            className="rounded-lg border border-gold bg-transparent px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
          >
            Preview salon
          </Link>
          <span className="text-xs font-medium text-white">{accountName}</span>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="w-56 bg-primary p-3 flex flex-col">
          <p className="px-3 pt-3 pb-4 text-[10px] tracking-wider text-gold">
            WORKSPACE
          </p>
          <div className="space-y-1">
            {nav.map((item) => (
              <NavItem
                key={item}
                active={item === 'Services'}
                to={item === 'Salon profile' ? '/salon-profile' : undefined}
              >
                {item}
              </NavItem>
            ))}
          </div>

          <p className="px-3 pt-12 pb-4 text-[10px] tracking-wider text-gold">
            SETTINGS
          </p>
          <div className="space-y-1">
            {settings.map((s) => (
              <NavItem key={s}>{s}</NavItem>
            ))}
          </div>

          <div className="mt-auto space-y-1 pb-4 border-t border-gold/50 pt-4">
            <NavItem>Help &amp; support</NavItem>
            <NavItem onClick={handleLogout}>Log out</NavItem>
          </div>
        </aside>

        <main className="flex-1 flex flex-col">
          <div className="flex-1 p-8">
            <p className="text-[10px] tracking-wider text-muted-foreground">
              WORKSPACE / SERVICES
            </p>
            <h1 className="mt-4 text-3xl text-primary">Services</h1>
            <div className="mt-3 h-1 w-16 rounded bg-gold" />
            <p className="mt-3 text-sm text-muted-foreground">
              Manage the treatments and prices your clients can book.
            </p>

            {notice && (
              <p
                className={`mt-4 text-xs ${notice.type === 'error' ? 'text-destructive' : 'text-green-700'}`}
                role="alert"
              >
                {notice.text}
              </p>
            )}

            {loading ? (
              <p className="mt-8 text-sm text-muted-foreground">Loading...</p>
            ) : needsBusiness || !business ? (
              <form
                onSubmit={handleSetup}
                className="mt-8 max-w-xl space-y-4 rounded-xl border-t-4 border-gold bg-card p-6 shadow-sm"
              >
                <h2 className="text-xl text-primary">Set up your salon</h2>
                <p className="text-sm text-muted-foreground">
                  Create your business before adding services.
                </p>
                <div className="space-y-2">
                  <Label htmlFor="biz-name">Salon name</Label>
                  <Input
                    id="biz-name"
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-email">Contact email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="currency">Currency (ISO code)</Label>
                    <Input
                      id="currency"
                      value={currency}
                      onChange={(e) =>
                        setCurrency(e.target.value.toUpperCase())
                      }
                      maxLength={3}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="location-name">Location name</Label>
                    <Input
                      id="location-name"
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Setting up...' : 'Create salon'}
                </Button>
              </form>
            ) : (
              <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
                <section>
                  <h2 className="text-lg text-primary">Your service menu</h2>
                  {services.length === 0 ? (
                    <p className="mt-4 text-sm text-muted-foreground">
                      No services yet. Add your first one on the right.
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {services.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-lg border border-gold/60 bg-card p-4"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h3 className="font-semibold text-primary">
                                {item.name}
                              </h3>
                              {item.description && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {item.description}
                                </p>
                              )}
                              <p className="mt-2 text-xs text-muted-foreground">
                                {item.duration_minutes} min ·{' '}
                                {formatPrice(item.price_minor, item.currency)} ·{' '}
                                <span
                                  className={
                                    item.state === 'active'
                                      ? 'text-green-700'
                                      : 'text-destructive'
                                  }
                                >
                                  {item.state}
                                </span>
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => toggleState(item)}
                            >
                              {item.state === 'active'
                                ? 'Withdraw'
                                : 'Activate'}
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <form
                  onSubmit={handleAdd}
                  className="h-fit space-y-4 rounded-xl border-t-4 border-gold bg-card p-6 shadow-sm"
                >
                  <h2 className="text-lg text-primary">Add a service</h2>
                  <div className="space-y-2">
                    <Label htmlFor="service-name">Name</Label>
                    <Input
                      id="service-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Cut & finish"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="service-description">Description</Label>
                    <Input
                      id="service-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="service-duration">Duration (min)</Label>
                      <Input
                        id="service-duration"
                        type="number"
                        min={5}
                        max={480}
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="service-price">Price</Label>
                      <Input
                        id="service-price"
                        type="number"
                        min={0}
                        step="0.01"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full"
                  >
                    {submitting ? 'Adding...' : 'Add service'}
                  </Button>
                </form>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
