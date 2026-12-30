import { config } from '@/lib/config'
import type { Address, Announcement, Assignment, Complaint, Order, Paginated, Payment, Product, Restaurant, TrackingInfo, User } from '@/types/api'

export function normalizeList<T>(data: Paginated<T> | T[]): Paginated<T> {
  return Array.isArray(data) ? { count: data.length, next: null, previous: null, results: data } : data
}

export function mapList<A, B>(data: Paginated<A> | A[], convert: (value: A) => B): Paginated<B> {
  const page = normalizeList(data)
  return { ...page, results: page.results.map(convert) }
}

export type LiveUser = User & { full_name: string }
export const normalizeUser = (user: LiveUser): User => {
  const [first_name, ...last] = user.full_name.trim().split(/\s+/)
  return { ...user, name: user.full_name, first_name, last_name: last.join(' ') }
}
export const fullName = (data: Partial<User>) => [data.first_name, data.last_name].filter(Boolean).join(' ') || data.full_name
export const userInput = (data: Record<string, unknown>) => ({
  full_name: [data.first_name, data.last_name].filter(Boolean).join(' ') || data.full_name || data.name,
  email: data.email, phone: data.phone, password: data.password || undefined,
  permissions: data.permissions, employee_code: data.employee_code,
})

export type LiveRestaurant = Restaurant & { minimum_order_amount?: string; is_accepting_orders?: boolean }
export const normalizeRestaurant = (data: LiveRestaurant): Restaurant => ({ ...data, min_order_amount: data.minimum_order_amount, is_open: data.is_accepting_orders })

export type LiveAddress = Omit<Address, 'address_line' | 'area'> & { line1: string; line2: string }
export const normalizeAddress = ({ line1, line2, ...address }: LiveAddress): Address => ({ ...address, address_line: line1, area: line2 })
export const addressInput = (address: Partial<Address>) => ({
  label: address.label?.trim() || 'Home', recipient_name: address.recipient_name, phone: address.phone,
  line1: address.address_line, line2: address.area, city: address.city, instructions: address.instructions,
  latitude: address.latitude == null ? undefined : Number(address.latitude).toFixed(6),
  longitude: address.longitude == null ? undefined : Number(address.longitude).toFixed(6),
  is_default: address.is_default,
})

export type LiveOrder = Order & {
  address_text?: string; recipient_name?: string; recipient_phone?: string
  rider?: { name: string; phone: string } | null
  history?: { new_status: Order['status']; created_at: string; notes?: string }[]
}
export const normalizeOrder = (order: LiveOrder): Order => ({
  ...order, payment_method: 'COD', delivery_address_text: order.address_text,
  customer_name: order.recipient_name, customer_phone: order.recipient_phone,
  rider_name: order.rider?.name, rider_phone: order.rider?.phone,
  status_history: order.history?.map(entry => ({ status: entry.new_status, timestamp: entry.created_at, note: entry.notes })),
})
export type LiveTracking = { order_number: string; order_status: Order['status']; location: { latitude: number; longitude: number; recorded_at: string; is_stale?: boolean } | null; eta_seconds: number | null }
export const normalizeTracking = (data: LiveTracking): TrackingInfo => ({
  order_number: data.order_number, status: data.order_status,
  rider_location: data.location ? { ...data.location, updated_at: data.location.recorded_at } : null,
  estimated_delivery_time: data.eta_seconds == null ? null : new Date(Date.now() + data.eta_seconds * 1000).toISOString(),
})
export type LivePayment = Omit<Payment, 'amount'> & { amount_due: string; amount_collected: string }
export const normalizePayment = (data: LivePayment): Payment & { amount_collected: string } => ({ ...data, amount: data.amount_due })

export type LiveComplaint = Omit<Complaint, 'subject'> & { category: string; resolution_notes: string }
export const normalizeComplaint = (data: LiveComplaint): Complaint => ({ ...data, subject: data.category.replaceAll('_', ' '), response: data.resolution_notes })
export type LiveAnnouncement = Omit<Announcement, 'message'> & { body: string }
export const normalizeAnnouncement = (data: LiveAnnouncement): Announcement => ({ ...data, message: data.body })
export const announcementInput = ({ title, message, is_active }: Partial<Announcement>) => ({ title, body: message, is_active })

export type LiveAssignment = Omit<Assignment, 'status'> & {
  status: string; order_status: Order['status']; amount_to_collect: string; assigned_at: string
  customer?: { name: string; phone: string; address: string; latitude: number; longitude: number; instructions: string } | null
}
export const normalizeAssignment = (data: LiveAssignment): Assignment => ({
  ...data, status: data.order_status, deliveryStatus: data.status, accepted: data.status !== 'ASSIGNED',
  total: data.amount_to_collect, payment_method: 'COD', created_at: data.assigned_at,
  delivery_address_text: data.customer?.address, customer_name: data.customer?.name, customer_phone: data.customer?.phone,
  delivery_instructions: data.customer?.instructions,
  delivery_address: data.customer ? { id: data.id, address_line: data.customer.address, latitude: data.customer.latitude, longitude: data.customer.longitude } : null,
})
export const deliveryAction: Record<string, string> = {
  PICKED_UP: 'pick-up', ON_THE_WAY: 'start', ARRIVED: 'arrive',
  RETURNING_TO_RESTAURANT: 'start-return', RETURNED_TO_RESTAURANT: 'returned',
}

export type LiveProduct = Product & { in_stock: boolean; is_active: boolean; is_archived: boolean }
export function normalizeProduct(product: LiveProduct): Product {
  const images = product.images?.map(image => {
    const url = new URL(image.image, window.location.origin)
    const publicMedia = url.pathname.startsWith('/media/') && config.apiBaseUrl.startsWith('/')
    return { ...image, image: publicMedia ? url.pathname : image.image }
  })
  return { ...product, images }
}
