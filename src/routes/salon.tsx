import { useEffect, useState } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"

export const Route = createFileRoute("/salon")({
  validateSearch: (search: Record<string, unknown>) => ({
    locationId: typeof search.locationId === "string" ? search.locationId : "",
    q: typeof search.q === "string" ? search.q : "",
  }),
  component: PublicSalon,
})

type Hour = { weekday: string; opens: string; closes: string }
type Service = { id: string; name: string; description: string; duration_minutes: number; price_minor: number; currency: string }
type Profile = {
  business_name: string
  description: string
  location: { id: string; name: string; address: string; city: string; phone: string; hours: Hour[] }
  services: Service[]
}
type Hit = { location_id: string; business_name: string; location_name: string; city: string; address: string }

const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const
const dayLabel: Record<string, string> = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" }

function formatPrice(minor: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: currency || "GBP" }).format(minor / 100)
}
function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}

function PublicSalon() {
  const { locationId, q } = Route.useSearch()
  const navigate = Route.useNavigate()
  const [query, setQuery] = useState(q)
  const [hits, setHits] = useState<Hit[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      setError("")
      try {
        if (locationId) {
          const res = await fetch(`/api/v1/locations/${locationId}/profile`)
          const data = await res.json()
          if (!res.ok) throw new Error(data?.error?.message || "Could not load this salon.")
          if (!cancelled) { setProfile(data as Profile); setHits([]) }
        } else {
          if (!q.trim()) {
            if (!cancelled) { setHits([]); setProfile(null) }
          } else {
            const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`)
            const data = await res.json()
            if (!res.ok) throw new Error(data?.error?.message || "Could not load salons.")
            const locations = Array.isArray(data.locations) ? (data.locations as Hit[]) : []
            if (!cancelled) { setHits(locations); setProfile(null) }
          }
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Something went wrong.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => { cancelled = true }
  }, [locationId, q])

  function toggleService(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const header = (
    <header className="flex h-16 items-center justify-between border-b-4 border-gold bg-primary px-6">
      <Link to="/salon" search={{ locationId: "", q: "" }} className="font-semibold tracking-wide text-white">
        SALON / <span className="text-gold">BOOK</span>
      </Link>
      <Link to="/login" className="text-sm text-white/90 hover:text-white">Sign in</Link>
    </header>
  )

  if (loading) {
    return <div className="min-h-screen bg-background">{header}<div className="mx-auto max-w-6xl space-y-4 p-6"><div className="h-56 animate-pulse rounded-lg bg-secondary/60" /><div className="h-24 animate-pulse rounded-lg bg-secondary/60" /></div></div>
  }

  if (error) {
    return <div className="min-h-screen bg-background">{header}<div className="mx-auto max-w-6xl p-6"><div className="rounded-lg border-t-4 border-t-primary bg-white p-6"><h1 className="text-xl text-primary">We couldn't load this page</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p></div></div></div>
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        {header}
        <div className="mx-auto max-w-4xl p-4 sm:p-6">
          <div className="rounded-lg border-2 border-gold bg-white p-6">
            <p className="text-[10px] tracking-wider text-muted-foreground">CUSTOMER</p>
            <h1 className="mt-2 text-3xl text-primary">Find a salon</h1>
            <div className="mt-3 h-1 w-16 rounded bg-gold" />
            <p className="mt-3 text-sm text-muted-foreground">Choose a salon to start booking.</p>
            <form className="mt-6 flex gap-3" onSubmit={(e) => { e.preventDefault(); navigate({ search: { locationId: "", q: query } }) }}>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or city" className="h-11 w-full rounded-lg border border-gold/70 bg-white px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
              <button type="submit" className="h-11 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90">Search</button>
            </form>
            <div className="mt-6 divide-y divide-gold/30 border-y border-gold/30">
              {hits.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">No salons found. Try a different search, or create a salon in the business dashboard.</p>
              ) : hits.map((hit) => (
                <button key={hit.location_id} type="button" onClick={() => navigate({ search: { locationId: hit.location_id, q } })} className="flex w-full items-center justify-between gap-4 py-4 text-left hover:bg-secondary/40">
                  <div>
                    <h2 className="font-semibold text-primary">{hit.business_name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{hit.location_name} · {hit.address}{hit.city ? `, ${hit.city}` : ""}</p>
                  </div>
                  <span className="text-sm font-medium text-primary">Book →</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const services = profile.services
  const chosen = services.filter((s) => selected.has(s.id))
  const total = chosen.reduce((sum, s) => sum + s.price_minor, 0)
  const currency = services[0]?.currency || "GBP"
  const hoursByDay = new Map(profile.location.hours.map((h) => [h.weekday, h]))

  return (
    <div className="min-h-screen bg-background">
      {header}
      <div className="mx-auto max-w-6xl p-4 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="overflow-hidden rounded-lg border-2 border-gold bg-white">
            <div className="flex h-56 items-center justify-center bg-primary text-6xl text-gold sm:h-72">
              {profile.business_name.trim().charAt(0).toUpperCase() || "S"}
            </div>
            <div className="space-y-6 p-6">
              <div>
                <p className="text-[10px] tracking-wider text-muted-foreground">SALON</p>
                <h1 className="mt-2 text-3xl text-primary">{profile.business_name}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{profile.location.address}{profile.location.city ? `, ${profile.location.city}` : ""}</p>
              </div>
              <div className="h-1 w-16 rounded bg-gold" />
              {profile.description && <p className="text-sm leading-relaxed">{profile.description}</p>}

              <div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[10px] tracking-wider text-muted-foreground">STEP 1 OF 4</p>
                    <h2 className="mt-1 text-2xl text-primary">Choose your services</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Select one or more services to book together.</p>
                  </div>
                  <span className="text-xs text-muted-foreground">{services.length} services</span>
                </div>
                <div className="mt-4 divide-y divide-gold/30 border-y border-gold/30">
                  {services.length === 0 ? (
                    <p className="py-6 text-sm text-muted-foreground">No services available yet.</p>
                  ) : services.map((item) => {
                    const on = selected.has(item.id)
                    return (
                      <button key={item.id} type="button" onClick={() => toggleService(item.id)} className={`flex w-full items-start justify-between gap-4 py-4 text-left transition-colors ${on ? "bg-gold/10" : "hover:bg-secondary/40"}`}>
                        <div className="flex items-start gap-3">
                          <span className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-primary bg-primary text-primary-foreground" : "border-gold/70 bg-white"}`}>{on ? "✓" : ""}</span>
                          <div>
                            <h3 className="font-semibold text-primary">{item.name}</h3>
                            {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
                            <p className="mt-1 text-xs text-muted-foreground">{formatDuration(item.duration_minutes)}</p>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-primary">{formatPrice(item.price_minor, item.currency)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <h2 className="mb-2 text-lg text-primary">Opening hours</h2>
                  {days.map((day) => {
                    const h = hoursByDay.get(day)
                    return (
                      <div key={day} className="flex border-b border-gold/40 py-2 text-sm last:border-b-0">
                        <span className="w-28 font-medium">{dayLabel[day]}</span>
                        <span className="text-foreground/80">{h ? `${h.opens}–${h.closes}` : "Closed"}</span>
                      </div>
                    )
                  })}
                </div>
                <div>
                  <h2 className="mb-2 text-lg text-primary">Contact</h2>
                  <p className="text-sm"><a className="text-primary underline" href={`tel:${profile.location.phone.replace(/\s/g, "")}`}>{profile.location.phone}</a></p>
                  <p className="mt-2 text-sm text-muted-foreground">{profile.location.name}</p>
                </div>
              </div>
            </div>
          </div>

          <aside className="h-fit rounded-lg border-t-4 border-gold bg-white p-6 shadow-sm lg:sticky lg:top-6">
            <p className="text-[10px] tracking-wider text-muted-foreground">YOUR BOOKING</p>
            <h2 className="mt-2 text-xl text-primary">{profile.business_name}</h2>
            <div className="mt-4 space-y-3">
              {chosen.length === 0 ? (
                <p className="text-sm text-muted-foreground">No services selected yet.</p>
              ) : chosen.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-primary">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{formatDuration(item.duration_minutes)}</p>
                  </div>
                  <span className="text-primary">{formatPrice(item.price_minor, item.currency)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-gold/40 pt-4 flex items-center justify-between text-sm font-semibold text-primary">
              <span>Total</span>
              <span>{formatPrice(total, currency)}</span>
            </div>
            <button type="button" disabled={chosen.length === 0} className="mt-5 w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">
              Choose a time
            </button>
            <p className="mt-3 text-center text-xs text-muted-foreground">You can review everything before confirming.</p>
          </aside>
        </div>
      </div>
    </div>
  )
}
