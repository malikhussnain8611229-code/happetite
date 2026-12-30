export type Role = 'ADMIN' | 'MANAGER' | 'CUSTOMER' | 'RIDER'

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'RIDER_ASSIGNED'
  | 'PICKED_UP'
  | 'ON_THE_WAY'
  | 'DELIVERED'
  | 'CANCELLED_BY_CUSTOMER'
  | 'CANCELLED_BY_RESTAURANT'
  | 'CANCELLED_BY_ADMIN'
  | 'DELIVERY_FAILED'
  | 'CUSTOMER_UNAVAILABLE'
  | 'CUSTOMER_REFUSED'
  | 'RETURNING_TO_RESTAURANT'
  | 'RETURNED_TO_RESTAURANT'

export type PaymentStatus = 'PENDING' | 'COLLECTED' | 'VERIFIED' | 'FAILED' | 'REFUNDED' | 'ADJUSTED'

export interface ApiError {
  detail?: string
  message?: string
  [field: string]: string | string[] | undefined
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface User {
  id: number | string
  email: string
  phone?: string | null
  full_name?: string
  first_name?: string
  last_name?: string
  name?: string
  role: Role
  is_email_verified?: boolean
  is_phone_verified?: boolean
  is_active?: boolean
  permissions?: string[]
  rider_status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | null
  date_joined?: string
}

export interface AuthSession {
  user: User
}

export interface Restaurant {
  id?: number | string
  name: string
  description?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  logo?: string | null
  cover_image?: string | null
  is_open?: boolean
  opening_time?: string | null
  closing_time?: string | null
  latitude?: number | string | null
  longitude?: number | string | null
  delivery_radius_km?: number | string | null
  free_delivery_threshold?: string | number | null
  delivery_fee?: string | number | null
  min_order_amount?: string | number | null
  currency?: string | null
}

export interface Category {
  id: number | string
  name: string
  name_ur?: string
  slug?: string
  description?: string | null
  image?: string | null
  is_active?: boolean
  product_count?: number
}

export interface Product {
  description_ur?: string
  spice_level?: '' | 'MILD' | 'MEDIUM' | 'HOT'
  serving_size?: string
  ingredients?: string
  allergens?: string
  pairing_role?: '' | 'SIDE' | 'DRINK'
  is_featured?: boolean
  in_stock?: boolean
  id: number | string
  name: string
  name_ur?: string
  slug?: string
  description?: string | null
  price: string | number
  discounted_price?: string | number | null
  image?: string | null
  images?: { id?: number | string; image: string }[]
  category?: Category | number | string | null
  category_name?: string | null
  is_available?: boolean
  stock?: number | null
  average_rating?: number | string | null
  review_count?: number | null
}

export interface Review {
  id: number | string
  user_name?: string
  rating: number
  comment?: string | null
  created_at: string
}

export interface Address {
  id: number | string
  label?: string | null
  recipient_name?: string
  phone?: string
  address_line: string
  area?: string | null
  city?: string | null
  latitude?: number | string | null
  longitude?: number | string | null
  is_default?: boolean
  instructions?: string | null
}

export interface CartItem {
  id: number | string
  product: Product | number | string
  product_name?: string
  product_image?: string | null
  unit_price?: string | number
  quantity: number
  line_total?: string | number
  is_available?: boolean
  price_changed?: boolean
}

export interface Cart {
  can_checkout?: boolean
  previous_dues?: string | number
  id?: number | string
  items: CartItem[]
  subtotal?: string | number
  delivery_fee?: string | number
  total?: string | number
  currency?: string
  warnings?: string[]
}

export interface OrderItem {
  product?: number | null
  id?: number | string
  product_name: string
  quantity: number
  unit_price: string | number
  line_total: string | number
}

export interface StatusHistoryEntry {
  status: OrderStatus
  timestamp: string
  note?: string | null
}

export interface Order {
  delivery_code?: string
  previous_dues?: string | number
  latitude?: string | number
  longitude?: string | number
  id?: number | string
  order_number: string
  status: OrderStatus
  payment_status?: PaymentStatus
  payment_method?: string
  items: OrderItem[]
  subtotal: string | number
  delivery_fee: string | number
  total: string | number
  delivery_address?: Address | string | null
  delivery_address_text?: string | null
  customer_name?: string
  customer_phone?: string | null
  rider_name?: string | null
  rider_phone?: string | null
  created_at: string
  updated_at?: string
  estimated_delivery_time?: string | null
  status_history?: StatusHistoryEntry[]
  can_cancel?: boolean
  cancel_reason?: string | null
}

export interface TrackingInfo {
  order_number: string
  status: OrderStatus
  status_history?: StatusHistoryEntry[]
  rider_location?: { latitude: number; longitude: number; updated_at?: string; is_stale?: boolean } | null
  destination?: { latitude: number; longitude: number } | null
  estimated_delivery_time?: string | null
}

export interface Payment {
  amount_collected?: string | number
  amount_refunded?: string | number
  id: number | string
  order_number?: string
  amount: string | number
  method: string
  status: PaymentStatus
  created_at: string
  verified_at?: string | null
}

export interface Complaint {
  id: number | string
  order_number?: string | null
  subject: string
  description: string
  status?: string
  image?: string | null
  response?: string | null
  created_at: string
  updated_at?: string
}

export interface Notification {
  id: number | string
  title: string
  message: string
  is_read: boolean
  created_at: string
  type?: string
  notification_type?: string
  link?: string | null
}

export interface RiderApplication {
  id?: number | string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | string
  reason?: string | null
  rejection_reason?: string | null
  document?: string | null
  created_at?: string
  updated_at?: string
}

export interface Assignment {
  deliveryStatus?: string
  accepted?: boolean
  arrived_at?: string | null
  returned_to_base_at?: string | null
  payment_id?: number
  delivery_instructions?: string
  id: number | string
  order_number: string
  status: OrderStatus
  delivery_address_text?: string | null
  delivery_address?: Address | null
  customer_name?: string
  customer_phone?: string | null
  total?: string | number
  payment_method?: string
  payment_status?: PaymentStatus
  created_at?: string
}

export interface Announcement {
  id: number | string
  title: string
  message: string
  is_active?: boolean
  created_at?: string
}


export interface ReorderPreview {
  quote: string
  items: {
    product: number
    name: string
    quantity: number
    in_cart: number
    add_quantity: number
    old_price: string
    current_price: string | null
    problem: string | null
  }[]
}

export interface DeliveryArea {
  in_area: boolean
  radius_configured: boolean
  accepting_orders: boolean
}
