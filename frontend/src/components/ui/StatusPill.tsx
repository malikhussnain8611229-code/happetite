import { Badge } from './Badge'
import { ORDER_STATUS_META, PAYMENT_STATUS_META } from '@/lib/constants'
import type { OrderStatus, PaymentStatus } from '@/types/api'
import { Clock, CheckCircle2, XCircle, ChefHat, Package, Bike, MapPin, BadgeCheck, RotateCcw, Ban } from 'lucide-react'

const orderIcons: Partial<Record<OrderStatus, React.ReactNode>> = {
  PENDING: <Clock className="h-3.5 w-3.5" />,
  CONFIRMED: <CheckCircle2 className="h-3.5 w-3.5" />,
  REJECTED: <XCircle className="h-3.5 w-3.5" />,
  PREPARING: <ChefHat className="h-3.5 w-3.5" />,
  READY_FOR_PICKUP: <Package className="h-3.5 w-3.5" />,
  RIDER_ASSIGNED: <Bike className="h-3.5 w-3.5" />,
  PICKED_UP: <Package className="h-3.5 w-3.5" />,
  ON_THE_WAY: <MapPin className="h-3.5 w-3.5" />,
  DELIVERED: <BadgeCheck className="h-3.5 w-3.5" />,
  CANCELLED_BY_CUSTOMER: <Ban className="h-3.5 w-3.5" />,
  CANCELLED_BY_RESTAURANT: <Ban className="h-3.5 w-3.5" />,
  CANCELLED_BY_ADMIN: <Ban className="h-3.5 w-3.5" />,
  DELIVERY_FAILED: <XCircle className="h-3.5 w-3.5" />,
  CUSTOMER_UNAVAILABLE: <XCircle className="h-3.5 w-3.5" />,
  CUSTOMER_REFUSED: <XCircle className="h-3.5 w-3.5" />,
  RETURNING_TO_RESTAURANT: <RotateCcw className="h-3.5 w-3.5" />,
  RETURNED_TO_RESTAURANT: <RotateCcw className="h-3.5 w-3.5" />,
}

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status] || { label: status, tone: 'neutral' as const }
  return <Badge tone={meta.tone}>{orderIcons[status]}{meta.label}</Badge>
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status] || { label: status, tone: 'neutral' as const }
  return <Badge tone={meta.tone}>{meta.label}</Badge>
}
