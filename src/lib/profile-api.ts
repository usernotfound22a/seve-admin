export type DayHours = { open: string; close: string; closed: boolean }

export type Service = {
  id: string
  name: string
  description: string
  durationMinutes: number
  priceMinor: number
  currency: string
}

export type SalonProfile = {
  name: string
  address: string
  email: string
  phone: string
  about: string
  coverPhoto: string | null
  hours: Record<"weekdays" | "saturday" | "sunday", DayHours>
  services: Service[]
  status: "draft" | "published"
}

const STORAGE_KEY = "salon-profile-mock"
const PUBLISHED_KEY = "salon-profile-published"

const defaultProfile: SalonProfile = {
  name: "Studio & Strand",
  address: "24 Curtain Road, Shoreditch, London EC2A 3NG",
  email: "hello@studioandstrand.co.uk",
  phone: "020 7946 0958",
  about:
    "An independent Shoreditch salon for thoughtful cuts, colour and styling. A warm welcome and great hair, every visit.",
  coverPhoto: null,
  hours: {
    weekdays: { open: "09:00", close: "19:00", closed: false },
    saturday: { open: "09:00", close: "18:00", closed: false },
    sunday: { open: "09:00", close: "18:00", closed: true },
  },
  services: [
    {
      id: "svc-1",
      name: "Women's cut & finish",
      description: "Consultation, wash, cut and style.",
      durationMinutes: 60,
      priceMinor: 5500,
      currency: "GBP",
    },
    {
      id: "svc-2",
      name: "Men's cut",
      description: "Precision cut and finish.",
      durationMinutes: 30,
      priceMinor: 3500,
      currency: "GBP",
    },
    {
      id: "svc-3",
      name: "Colour & gloss",
      description: "Personalised colour with a glossing finish.",
      durationMinutes: 90,
      priceMinor: 9500,
      currency: "GBP",
    },
  ],
  status: "published",
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function readKey(key: string): SalonProfile | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return JSON.parse(raw) as SalonProfile
  } catch {
    // ignore and fall back
  }
  return null
}

function writeKey(key: string, data: SalonProfile) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    throw new Error("Could not store profile (image may be too large)")
  }
}

function readDb(): SalonProfile {
  const stored = readKey(STORAGE_KEY)
  if (!stored) return structuredClone(defaultProfile)
  return {
    ...structuredClone(defaultProfile),
    ...stored,
    services: stored.services.length > 0 ? stored.services : structuredClone(defaultProfile.services),
  }
}

// Admin: the working copy (draft or published)
export async function getProfile(): Promise<SalonProfile> {
  await wait(800)
  return readDb()
}

// Admin: save changes as a draft
export async function saveProfile(data: SalonProfile): Promise<SalonProfile> {
  await wait(800)
  if (data.name.toLowerCase().includes("fail")) {
    throw new Error("Could not save profile")
  }
  const next: SalonProfile = { ...data, status: "draft" }
  writeKey(STORAGE_KEY, next)
  return next
}

// Admin: make the current draft live for customers
export async function publishProfile(): Promise<SalonProfile> {
  await wait(600)
  const next: SalonProfile = { ...readDb(), status: "published" }
  writeKey(STORAGE_KEY, next)
  writeKey(PUBLISHED_KEY, next)
  return next
}

// Customers: only ever the last published version (null = never published)
export async function getPublishedProfile(): Promise<SalonProfile | null> {
  await wait(400)
  const published = readKey(PUBLISHED_KEY)
  if (published) return published
  const current = readDb()
  return current.status === "published" ? current : null
}

// Handy for testing: call resetProfile() to start over
export function resetProfile() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(PUBLISHED_KEY)
  } catch {
    // ignore
  }
}