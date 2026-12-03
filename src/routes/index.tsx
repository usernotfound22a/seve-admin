import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

export const Route = createFileRoute('/')({ component: ServicesPage })

type Service = {
  id: number
  name: string
  category: string
  duration: number
  price: number
  team: number
  status: 'Active' | 'Inactive'
}

const initialServices: Service[] = [
  {
    id: 1,
    name: 'Haircut & finish',
    category: 'Haircuts & styling',
    duration: 60,
    price: 45,
    team: 3,
    status: 'Active',
  },
  {
    id: 2,
    name: 'Colour & finish',
    category: 'Colour',
    duration: 120,
    price: 95,
    team: 2,
    status: 'Active',
  },
  {
    id: 3,
    name: 'Blow-dry',
    category: 'Haircuts & styling',
    duration: 30,
    price: 25,
    team: 3,
    status: 'Active',
  },
]

function ServicesPage() {
  const [services, setServices] = useState(initialServices)
  const [selectedId, setSelectedId] = useState(1)
  const [category, setCategory] = useState<
    'All services' | 'Haircuts & styling'
  >('All services')
  const [search, setSearch] = useState('')
  const [saved, setSaved] = useState(false)
  const selectedService =
    services.find((service) => service.id === selectedId) ?? services[0]

  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase()
    return services.filter((service) => {
      const matchesCategory =
        category === 'All services' || service.category === category
      const matchesSearch =
        !query ||
        service.name.toLowerCase().includes(query) ||
        service.category.toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
  }, [category, search, services])

  function updateSelected(field: 'name' | 'duration' | 'price', value: string) {
    setSaved(false)
    setServices((current) =>
      current.map((service) => {
        if (service.id !== selectedService.id) return service
        if (field === 'name') return { ...service, name: value }
        const numericValue = Number(value)
        return {
          ...service,
          [field]: Number.isFinite(numericValue) ? numericValue : 0,
        }
      }),
    )
  }

  function addService() {
    const id = Math.max(0, ...services.map((service) => service.id)) + 1
    const newService: Service = {
      id,
      name: 'New service',
      category: 'Haircuts & styling',
      duration: 60,
      price: 0,
      team: 0,
      status: 'Active',
    }
    setServices((current) => [...current, newService])
    setSelectedId(id)
    setCategory('All services')
    setSearch('')
    setSaved(false)
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Salon / Book home">
          SALON / BOOK
        </a>
        <div className="breadcrumb">
          <span>Studio &amp; Strand</span>
          <span className="breadcrumb-divider">/</span>
          <span>Business dashboard</span>
        </div>
        <div className="topbar-actions">
          <button
            className="button button-outline preview-button"
            type="button"
          >
            Preview salon
          </button>
          <button className="profile-button" type="button">
            Jamie Lee
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="nav-group">
            <p className="nav-heading">Workspace</p>
            <button type="button" className="nav-link">
              Calendar
            </button>
            <button type="button" className="nav-link">
              Salon profile
            </button>
            <button type="button" className="nav-link nav-link-active">
              Services
            </button>
            <button type="button" className="nav-link">
              Staff
            </button>
          </div>
          <div className="nav-group settings-group">
            <p className="nav-heading">Settings</p>
            <button type="button" className="nav-link">
              Booking settings
            </button>
            <button type="button" className="nav-link">
              Account &amp; billing
            </button>
          </div>
          <div className="sidebar-bottom">
            <button type="button" className="nav-link">
              Help &amp; support
            </button>
            <button type="button" className="nav-link">
              Log out
            </button>
          </div>
        </aside>

        <main className="main-content">
          <div className="page-heading-row">
            <div className="page-heading">
              <p className="eyebrow">Workspace / Services</p>
              <h1>Services</h1>
              <p className="page-description">
                Manage what clients can book, how long it takes and what it
                costs.
              </p>
            </div>
            <button
              className="button button-dark add-button"
              onClick={addService}
              type="button"
            >
              + Add service
            </button>
          </div>

          <section className="service-controls" aria-label="Service filters">
            <div className="filter-buttons">
              <button
                className={`button filter-button${category === 'All services' ? ' filter-active' : ''}`}
                onClick={() => setCategory('All services')}
                type="button"
              >
                All services ({services.length})
              </button>
              <button
                className={`button filter-button${category === 'Haircuts & styling' ? ' filter-active' : ''}`}
                onClick={() => setCategory('Haircuts & styling')}
                type="button"
              >
                Haircuts &amp; styling
              </button>
            </div>
            <label className="search-field">
              <span className="sr-only">Search services</span>
              <input
                aria-label="Search services"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search services"
                type="search"
                value={search}
              />
            </label>
          </section>

          <div className="table-scroll">
            <table className="services-table">
              <thead>
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Price</th>
                  <th scope="col">Team</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleServices.map((service) => (
                  <tr
                    className={service.id === selectedId ? 'selected-row' : ''}
                    key={service.id}
                  >
                    <td className="service-cell">
                      <strong>{service.name}</strong>
                      <span>{service.category}</span>
                    </td>
                    <td>{service.duration} min</td>
                    <td>£{service.price}</td>
                    <td>{service.team} staff</td>
                    <td>{service.status}</td>
                    <td>
                      <button
                        className="edit-button"
                        onClick={() => setSelectedId(service.id)}
                        type="button"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visibleServices.length === 0 && (
                  <tr>
                    <td className="empty-state" colSpan={6}>
                      No services found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <section className="quick-edit" aria-labelledby="quick-edit-title">
            <h2 id="quick-edit-title">Quick edit / {selectedService.name}</h2>
            <div className="edit-fields">
              <label className="edit-field edit-name">
                <span>Service name</span>
                <input
                  onChange={(event) =>
                    updateSelected('name', event.target.value)
                  }
                  value={selectedService.name}
                />
              </label>
              <label className="edit-field">
                <span>Duration</span>
                <div className="input-with-suffix">
                  <input
                    min="1"
                    onChange={(event) =>
                      updateSelected('duration', event.target.value)
                    }
                    type="number"
                    value={selectedService.duration}
                  />
                  <span>minutes</span>
                </div>
              </label>
              <label className="edit-field">
                <span>Price</span>
                <div className="input-with-prefix">
                  <span>£</span>
                  <input
                    min="0"
                    onChange={(event) =>
                      updateSelected('price', event.target.value)
                    }
                    type="number"
                    value={selectedService.price}
                  />
                </div>
              </label>
            </div>
          </section>
        </main>
      </div>

      <footer className="savebar">
        <p>
          {services.filter((service) => service.status === 'Active').length}{' '}
          active services · Prices shown in GBP
        </p>
        <button
          className="button button-dark save-button"
          onClick={() => setSaved(true)}
          type="button"
        >
          {saved ? 'Changes saved' : 'Save changes'}
        </button>
      </footer>
    </div>
  )
}
