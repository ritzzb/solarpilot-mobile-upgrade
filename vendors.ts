// Vendors (installers, EPCs) and customer design requests, stored in Supabase.
// The database enforces every rule again (see supabase/vendor-requests.sql),
// so the checks here are only for clear error messages.

import { cleanText, PHONE_RE } from './auth'
import type { Installer } from './Installers'
import { supabase } from './supabase'

export const CATEGORIES = ['Residential', 'Commercial', 'Agricultural'] as const
export const SERVICE_OPTIONS = [
  'Rooftop Solar',
  'On-grid Systems',
  'Off-grid and Hybrid',
  'Solar Pumps',
  'Commercial Solar',
  'System Design',
  'Maintenance',
  'Net Metering Help',
] as const

export type VendorInput = {
  businessName: string
  contactName: string
  phone: string
  city: string
  state: string
  pincode: string
  categories: string[]
  services: string[]
  experienceYears: number
  gst: string
  about: string
}

export type VendorRecord = VendorInput & { id: string; status: 'pending' | 'verified' | 'rejected' | 'suspended' }

export type InboxItem = {
  id: string
  createdAt: string
  city: string
  projectType: string
  message: string
  kwp: number | null
  panels: number | null
  status: string
  customerName: string | null
  customerPhone: string | null
}

export type MyRequest = {
  id: string
  createdAt: string
  status: string
  projectType: string
  kwp: number | null
  panels: number | null
  vendorName: string
  vendorCity: string
}

export type RequestInput = {
  vendorId: string
  name: string
  phone: string
  city: string
  projectType: string
  message: string
  kwp: number | null
  panels: number | null
}

export const GST_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
export const PIN_RE = /^[1-9][0-9]{5}$/

const FRIENDLY_DB: [RegExp, string][] = [
  [/too many requests|daily request limit/i, 'You have sent a lot of requests. Please try again later.'],
  [/already sent a request/i, 'You already sent a request to this installer today.'],
  [/duplicate key|unique/i, 'You already have a vendor profile.'],
  [/row-level security|permission denied|violates/i, 'Please confirm your email address first, then try again.'],
]

function friendly(message: string) {
  return FRIENDLY_DB.find(([re]) => re.test(message))?.[1] ?? 'Something went wrong. Please try again.'
}

export function checkVendor(v: VendorInput): string {
  if (v.businessName.length < 2) return 'Enter your business name.'
  if (v.contactName.length < 2) return 'Enter the contact person name.'
  if (!PHONE_RE.test(v.phone)) return 'Enter a 10-digit Indian mobile number.'
  if (v.city.length < 2) return 'Enter your city.'
  if (v.state.length < 2) return 'Enter your state.'
  if (!PIN_RE.test(v.pincode)) return 'Enter a 6-digit PIN code.'
  if (v.categories.length === 0) return 'Pick at least one category.'
  if (v.services.length === 0) return 'Pick at least one service.'
  if (!(v.experienceYears >= 0 && v.experienceYears <= 60)) return 'Years of experience must be between 0 and 60.'
  if (v.gst && !GST_RE.test(v.gst)) return 'That GST number does not look right. Leave it empty if you do not have one.'
  return ''
}

export function cleanVendor(v: VendorInput): VendorInput {
  return {
    businessName: cleanText(v.businessName, 80),
    contactName: cleanText(v.contactName, 60),
    phone: v.phone.replace(/\D/g, '').slice(0, 10),
    city: cleanText(v.city, 60),
    state: cleanText(v.state, 40),
    pincode: v.pincode.replace(/\D/g, '').slice(0, 6),
    categories: v.categories.filter((c) => (CATEGORIES as readonly string[]).includes(c)),
    services: v.services.filter((s) => (SERVICE_OPTIONS as readonly string[]).includes(s)).slice(0, 8),
    experienceYears: Math.round(Number(v.experienceYears) || 0),
    gst: cleanText(v.gst, 15).toUpperCase(),
    about: cleanText(v.about, 500),
  }
}

function toRecord(r: Record<string, unknown>): VendorRecord {
  return {
    id: String(r.id),
    status: r.status as VendorRecord['status'],
    businessName: String(r.business_name ?? ''),
    contactName: String(r.contact_name ?? ''),
    phone: String(r.phone ?? ''),
    city: String(r.city ?? ''),
    state: String(r.state ?? ''),
    pincode: String(r.pincode ?? ''),
    categories: (r.categories as string[]) ?? [],
    services: (r.services as string[]) ?? [],
    experienceYears: Number(r.experience_years ?? 0),
    gst: String(r.gst_number ?? ''),
    about: String(r.about ?? ''),
  }
}

export async function loadMyVendor(): Promise<VendorRecord | null> {
  if (!supabase) return null
  const { data } = await supabase.from('vendors').select('*').maybeSingle()
  return data ? toRecord(data) : null
}

export async function saveVendor(input: VendorInput, existingId?: string): Promise<string | null> {
  if (!supabase) return 'Vendor sign-up is not connected yet.'
  const row = {
    business_name: input.businessName,
    contact_name: input.contactName,
    phone: input.phone,
    city: input.city,
    state: input.state,
    pincode: input.pincode,
    categories: input.categories,
    services: input.services,
    experience_years: input.experienceYears,
    gst_number: input.gst || null,
    about: input.about,
  }
  const { error } = existingId
    ? await supabase.from('vendors').update(row).eq('id', existingId)
    : await supabase.from('vendors').insert(row)
  return error ? friendly(error.message) : null
}

/** Verified vendors only, shown next to the demo listings. No phone number is ever in this list. */
export async function loadVerifiedVendors(): Promise<Installer[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('vendor_listings').select('*').limit(200)
  if (error || !data) return []
  return data.map((r) => ({
    id: `v:${String(r.id)}`,
    name: cleanText(String(r.business_name), 80),
    city: cleanText(String(r.city), 60),
    state: cleanText(String(r.state), 40),
    pincode: String(r.pincode),
    category: (r.categories as string[]) ?? [],
    description: cleanText(String(r.about || 'Verified SolarPilot partner.'), 500),
    services: (r.services as string[]) ?? [],
    experience: `${Number(r.experience_years)} years`,
    phone: '',
    email: '',
    demo: false,
  }))
}

export async function sendRequest(r: RequestInput): Promise<string | null> {
  if (!supabase) return 'Sending is not connected yet.'
  const { error } = await supabase.from('design_requests').insert({
    vendor_id: r.vendorId,
    customer_name: cleanText(r.name, 60),
    customer_phone: r.phone.replace(/\D/g, '').slice(0, 10),
    customer_city: cleanText(r.city, 60),
    project_type: r.projectType,
    message: cleanText(r.message, 500),
    kwp: r.kwp,
    panels: r.panels,
  })
  return error ? friendly(error.message) : null
}

export async function loadInbox(): Promise<InboxItem[]> {
  if (!supabase) return []
  const { data } = await supabase.from('vendor_inbox').select('*').order('created_at', { ascending: false }).limit(100)
  return (data ?? []).map((r) => ({
    id: String(r.id),
    createdAt: String(r.created_at),
    city: String(r.customer_city ?? ''),
    projectType: String(r.project_type ?? ''),
    message: String(r.message ?? ''),
    kwp: r.kwp === null ? null : Number(r.kwp),
    panels: r.panels === null ? null : Number(r.panels),
    status: String(r.status),
    customerName: r.customer_name ? String(r.customer_name) : null,
    customerPhone: r.customer_phone ? String(r.customer_phone) : null,
  }))
}

export async function loadMyRequests(): Promise<MyRequest[]> {
  if (!supabase) return []
  const { data } = await supabase.from('customer_requests').select('*').order('created_at', { ascending: false }).limit(100)
  return (data ?? []).map((r) => ({
    id: String(r.id),
    createdAt: String(r.created_at),
    status: String(r.status),
    projectType: String(r.project_type ?? ''),
    kwp: r.kwp === null ? null : Number(r.kwp),
    panels: r.panels === null ? null : Number(r.panels),
    vendorName: String(r.vendor_name ?? ''),
    vendorCity: String(r.vendor_city ?? ''),
  }))
}

export async function setRequestStatus(id: string, status: 'chosen' | 'closed'): Promise<string | null> {
  if (!supabase) return 'Not connected.'
  const { error } = await supabase.from('design_requests').update({ status }).eq('id', id)
  return error ? friendly(error.message) : null
}
