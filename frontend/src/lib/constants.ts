import type { OrderStatus, PaymentStatus, Role } from '@/types/api'

export const ROLES: Role[] = ['ADMIN', 'MANAGER', 'CUSTOMER', 'RIDER']

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  CONFIRMED: { label: 'Confirmed', tone: 'info' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  PREPARING: { label: 'Preparing', tone: 'info' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', tone: 'info' },
  RIDER_ASSIGNED: { label: 'Rider assigned', tone: 'info' },
  PICKED_UP: { label: 'Picked up', tone: 'info' },
  ON_THE_WAY: { label: 'On the way', tone: 'info' },
  DELIVERED: { label: 'Delivered', tone: 'success' },
  CANCELLED_BY_CUSTOMER: { label: 'Cancelled by you', tone: 'neutral' },
  CANCELLED_BY_RESTAURANT: { label: 'Cancelled by restaurant', tone: 'neutral' },
  CANCELLED_BY_ADMIN: { label: 'Cancelled by admin', tone: 'neutral' },
  DELIVERY_FAILED: { label: 'Delivery failed', tone: 'danger' },
  CUSTOMER_UNAVAILABLE: { label: 'Customer unavailable', tone: 'danger' },
  CUSTOMER_REFUSED: { label: 'Customer refused', tone: 'danger' },
  RETURNING_TO_RESTAURANT: { label: 'Returning to restaurant', tone: 'warning' },
  RETURNED_TO_RESTAURANT: { label: 'Returned to restaurant', tone: 'neutral' },
}

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  COLLECTED: { label: 'Collected', tone: 'info' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
  ADJUSTED: { label: 'Adjusted', tone: 'neutral' },
}

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'RIDER_ASSIGNED',
  'PICKED_UP',
  'ON_THE_WAY',
  'RETURNING_TO_RESTAURANT',
]

export const CUSTOMER_CANCELLABLE: OrderStatus[] = ['PENDING', 'CONFIRMED']

export const MANAGER_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED_BY_RESTAURANT'],
  CONFIRMED: ['PREPARING', 'CANCELLED_BY_RESTAURANT'],
  PREPARING: ['READY_FOR_PICKUP', 'CANCELLED_BY_RESTAURANT'],
  READY_FOR_PICKUP: ['CANCELLED_BY_RESTAURANT'],
}

export const RIDER_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  RIDER_ASSIGNED: ['PICKED_UP'],
  PICKED_UP: ['ON_THE_WAY'],
  ON_THE_WAY: ['DELIVERED', 'DELIVERY_FAILED', 'CUSTOMER_UNAVAILABLE', 'CUSTOMER_REFUSED'],
  DELIVERY_FAILED: ['RETURNING_TO_RESTAURANT'],
  CUSTOMER_UNAVAILABLE: ['RETURNING_TO_RESTAURANT'],
  CUSTOMER_REFUSED: ['RETURNING_TO_RESTAURANT'],
  RETURNING_TO_RESTAURANT: ['RETURNED_TO_RESTAURANT'],
}

export const FAILURE_REASONS = [
  { value: 'CUSTOMER_UNAVAILABLE', label: 'Customer unavailable' },
  { value: 'CUSTOMER_REFUSED', label: 'Customer refused' },
  { value: 'ADDRESS_ISSUE', label: 'Address issue' },
  { value: 'OTHER', label: 'Other' },
] as const
