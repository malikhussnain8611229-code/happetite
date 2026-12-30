import { normalizeProduct, type LiveProduct, normalizeList, mapList, normalizeUser, fullName, userInput, normalizeRestaurant, normalizeAddress, addressInput, normalizeOrder, normalizeTracking, normalizePayment, normalizeComplaint, normalizeAnnouncement, announcementInput, normalizeAssignment, deliveryAction, type LiveUser, type LiveRestaurant, type LiveAddress, type LiveOrder, type LiveTracking, type LivePayment, type LiveComplaint, type LiveAnnouncement, type LiveAssignment } from "./adapters"
export { normalizeList } from "./adapters"
import { api } from './client'
import { config } from '@/lib/config'
import type {
  Address, Announcement, Assignment, Cart, Category, Complaint, Notification,
  Order, Paginated, Payment, Product, Restaurant, Review, RiderApplication, ReorderPreview, DeliveryArea,
  TrackingInfo, User,
} from '@/types/api'
import { demoAddresses, demoAnnouncements, demoCart, demoCategories, demoComplaints, demoNotifications, demoOrders, demoPaginated, demoPayments, demoProducts, demoRestaurant, demoReviews, demoRiderApplication, demoUserCustomer, setDemoCart } from './demoData'

export type ListParams = { page?: number; search?: string; ordering?: string; [k: string]: string | number | boolean | undefined }

const demo = <T,>(value: T) => Promise.resolve(value)

export const authApi = {
  csrf: () => config.demoMode ? demo({ detail: 'ok' }) : api.get<{ csrf_token: string }>('/auth/csrf/'),
  me: () => config.demoMode ? Promise.resolve(getDemoUser()) : api.get<LiveUser>('/auth/me/', { skipAuthRedirect: true }).then(normalizeUser),
  login: (body: { email?: string; username?: string; password: string }) => config.demoMode ? demo(demoLogin(body.email || body.username || '')) : api.post<LiveUser>('/auth/login/', { email: body.email, password: body.password }, { skipAuthRedirect: true }).then(user => ({ user: normalizeUser(user) })),
  register: (body: Record<string, unknown>) => config.demoMode ? demo({ detail: 'Demo account created.' }) : api.post<User>(body.role === 'RIDER' ? '/auth/register/rider/' : '/auth/register/customer/', userInput(body)),
  logout: () => { if (config.demoMode) { localStorage.removeItem('happetite_demo_user'); return demo({}) } return api.post('/auth/logout/') },
  verifyEmail: (body: { token?: string; key?: string; uid?: string }) => config.demoMode ? demo({ detail: 'Verified' }) : api.post('/auth/email/verify/', body),
  resendVerification: (_body: { email: string }) => config.demoMode ? demo({ detail: 'Sent' }) : api.post('/auth/email/resend/'),
  sendPhoneOtp: (_body: { phone: string }) => config.demoMode ? demo({ detail: 'OTP sent' }) : api.post('/auth/phone/send-otp/'),
  verifyPhoneOtp: (body: { phone: string; otp: string; code?: string }) => config.demoMode ? demo({ detail: 'Verified' }) : api.post('/auth/phone/verify/', { code: body.code || body.otp }),
  forgotPassword: (body: { email: string }) => config.demoMode ? demo({ detail: 'Sent' }) : api.post('/auth/password/reset/', body),
  resetPassword: (body: { token?: string; uid?: string; new_password: string; confirm_password?: string; re_new_password?: string }) =>
    config.demoMode ? demo({ detail: 'Password reset' }) : api.post('/auth/password/reset/confirm/', body),
  changePassword: (body: { old_password?: string; current_password?: string; new_password: string; confirm_password?: string; re_new_password?: string }) =>
    config.demoMode ? demo({ detail: 'Changed' }) : api.post('/auth/password/change/', body),
}

function getDemoUser(): User | null {
  const raw = localStorage.getItem('happetite_demo_user')
  if (raw) return JSON.parse(raw)
  return null
}
function demoLogin(email: string) {
  const e = email.trim().toLowerCase()
  const user = e === 'admin@demo.local' ? { ...demoUserCustomer, id: 401, role: 'ADMIN' as const, email, name: 'Demo Admin', first_name: 'Demo', last_name: 'Admin' }
    : e === 'manager@demo.local' ? { ...demoUserCustomer, id: 201, role: 'MANAGER' as const, email, name: 'Demo Manager', first_name: 'Demo', last_name: 'Manager', permissions: ['manage_orders', 'manage_products', 'manage_categories', 'manage_inventory', 'assign_riders', 'view_tracking', 'manage_payments', 'manage_complaints', 'manage_announcements', 'view_reports'] }
    : e === 'rider@demo.local' ? { ...demoUserCustomer, id: 301, role: 'RIDER' as const, email, name: 'Demo Rider', first_name: 'Demo', last_name: 'Rider', rider_status: 'APPROVED' as const }
    : { ...demoUserCustomer, email }
  localStorage.setItem('happetite_demo_user', JSON.stringify(user))
  return { user }
}

export const hiringApi = {
  queue: () => config.demoMode ? demo({ pending: 1, under_review: 0, documents_required: 0 }) :
    api.get<{ pending: number; under_review: number; documents_required: number }>('/staff/riders/hiring-queue/'),
  openings: () => config.demoMode ? demo({ openings: Number(localStorage.getItem('happetite_demo_openings') ?? 2) }) : api.get<{ openings: number }>('/rider/openings/'),
  save: (openings: number) => {
    if (!config.demoMode) return api.patch<{ openings: number }>('/rider/openings/', { openings })
    localStorage.setItem('happetite_demo_openings', String(openings))
    return demo({ openings })
  },
}

export const catalogApi = {
  deliveryArea: (pin: { lat: number; lng: number }) => config.demoMode
    ? demo({ in_area: true, radius_configured: false, accepting_orders: !!demoRestaurant.is_open })
    : api.post<DeliveryArea>('/restaurant/delivery-area/', { latitude: pin.lat.toFixed(6), longitude: pin.lng.toFixed(6) }),
  restaurant: () => config.demoMode ? demo(demoRestaurant) : api.get<LiveRestaurant>('/restaurant/').then(normalizeRestaurant),
  categories: (params?: ListParams) => config.demoMode ? demo(demoPaginated(demoCategories)) : api.get<Paginated<Category> | Category[]>('/catalog/categories/', { params }).then(normalizeList),
  products: (params?: ListParams) => {
    if (!config.demoMode) return api.get<Paginated<LiveProduct> | LiveProduct[]>('/catalog/products/', { params: { ...params, available: params?.available ?? params?.is_available } }).then(data => mapList(data, normalizeProduct))
    let items = [...demoProducts]
    if (params?.pairing_role) items = items.filter(product => product.pairing_role === params.pairing_role ||
      (params.pairing_role === 'SIDE' ? /naan|fries|samosa/i.test(product.name) : /lassi|lemonade|drink/i.test(product.name)))
    if (params?.is_featured) items = items.filter(product => product.is_featured || /chicken biryani|chicken karahi|chicken tikka/i.test(product.name))
    if (params?.spice_level) items = items.filter(product => product.spice_level === params.spice_level)
    const q = String(params?.search || '').toLowerCase()
    if (q) items = items.filter(p => p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q))
    if (params?.category) items = items.filter(p => String(p.category) === String(params.category))
    const availability = params?.available ?? params?.is_available
    if (typeof availability === 'boolean') {
      items = items.filter(p => (p.is_available !== false && p.in_stock !== false) === availability)
    }
    if (params?.min_price != null) items = items.filter(p => Number(p.price) >= Number(params.min_price))
    if (params?.max_price != null) items = items.filter(p => Number(p.price) <= Number(params.max_price))
    if (params?.ordering === 'name') items.sort((a, b) => a.name.localeCompare(b.name))
    if (params?.ordering === 'price') items.sort((a, b) => Number(a.price) - Number(b.price))
    if (params?.ordering === '-price') items.sort((a, b) => Number(b.price) - Number(a.price))
    if (params?.ordering === '-created_at') items.reverse()
    return demo(demoPaginated(items))
  },
  product: (slugOrId: string) => config.demoMode ? demo(demoProducts.find(p => String(p.id) === String(slugOrId) || p.slug === slugOrId) || demoProducts[0]) : api.get<LiveProduct>(`/catalog/products/${encodeURIComponent(slugOrId)}/`).then(normalizeProduct),
  productReviews: (slugOrId: string, params?: ListParams) =>
    config.demoMode ? demo(demoPaginated(demoReviews)) : api.get<Paginated<Review> | Review[]>('/reviews/', { params: { ...params, product: slugOrId } }).then(data => mapList(data, (review: Review & {customer_name?: string}) => ({ ...review, user_name: review.customer_name }))),
}

export const customerApi = {
  profile: () => { if (!config.demoMode) return authApi.me(); const u = getDemoUser(); return Promise.resolve((u || demoUserCustomer) as User); },
  updateProfile: (body: Partial<User>) => {
    if (!config.demoMode) return api.patch<LiveUser>('/auth/me/', { full_name: fullName(body), phone: body.phone }).then(normalizeUser)
    const u = { ...(getDemoUser() || demoUserCustomer), ...body }; localStorage.setItem('happetite_demo_user', JSON.stringify(u)); return demo(u)
  },
  addresses: () => config.demoMode ? demo(demoPaginated(getDemoAddresses())) : api.get<Paginated<LiveAddress> | LiveAddress[]>('/customer/addresses/').then(data => mapList(data, normalizeAddress)),
  createAddress: (body: Partial<Address>) => {
    if (!config.demoMode) return api.post<LiveAddress>('/customer/addresses/', addressInput(body)).then(normalizeAddress)
    const items = getDemoAddresses(); const next = { id: Date.now(), ...body } as Address; items.push(next); localStorage.setItem('happetite_demo_addresses', JSON.stringify(items)); return demo(next)
  },
  updateAddress: (id: string | number, body: Partial<Address>) => {
    if (!config.demoMode) return api.patch<LiveAddress>(`/customer/addresses/${id}/`, addressInput(body)).then(normalizeAddress)
    const items = getDemoAddresses().map(a => String(a.id) === String(id) ? { ...a, ...body } : a); localStorage.setItem('happetite_demo_addresses', JSON.stringify(items)); return demo(items.find(a => String(a.id) === String(id)) as Address)
  },
  deleteAddress: (id: string | number) => {
    if (!config.demoMode) return api.del<void>(`/customer/addresses/${id}/`)
    const items = getDemoAddresses().filter(a => String(a.id) !== String(id)); localStorage.setItem('happetite_demo_addresses', JSON.stringify(items)); return demo(undefined as void)
  },

  cart: () => config.demoMode ? demo(demoCart()) : api.get<Omit<Cart, 'items'> & { can_checkout: boolean; previous_dues: string; items: (Cart['items'][number] & { name: string; problem: string | null })[] }>('/customer/cart/').then(cart => ({ ...cart, items: cart.items.map(item => ({ ...item, product_name: item.name, is_available: !item.problem })), warnings: cart.items.flatMap(item => item.problem ? [`${item.name}: ${item.problem}`] : []) })),
  addCartItem: (body: { product: string | number; quantity: number }) => {
    if (!config.demoMode) return api.post<Cart | { item: unknown }>('/customer/cart/items/', body)
    const cart = demoCart(); const p = demoProducts.find(x => String(x.id) === String(body.product)); if (!p) return demo(cart)
    const existing = cart.items.find((i: any) => String(i.product?.id || i.product) === String(p.id))
    if (existing) { existing.quantity += body.quantity; existing.line_total = String(Number(existing.unit_price) * existing.quantity) } else cart.items.push({ id: Date.now(), product: p, product_name: p.name, product_image: p.image, unit_price: p.price, quantity: body.quantity, line_total: String(Number(p.price) * body.quantity) })
    setDemoCart(cart.items); return demo(demoCart())
  },
  updateCartItem: (id: string | number, body: { quantity: number }) => {
    if (!config.demoMode) return api.patch<Cart | { item: unknown }>(`/customer/cart/items/${id}/`, body)
    const cart = demoCart(); const item = cart.items.find((i: any) => String(i.id) === String(id)); if (item) { item.quantity = body.quantity; item.line_total = String(Number(item.unit_price) * body.quantity) } setDemoCart(cart.items); return demo(demoCart())
  },
  removeCartItem: (id: string | number) => { if (!config.demoMode) return api.del<void>(`/customer/cart/items/${id}/`); const cart = demoCart(); setDemoCart(cart.items.filter((i:any)=>String(i.id)!==String(id))); return demo(undefined as void) },
  clearCart: () => { if (!config.demoMode) return api.del<void>('/customer/cart/'); setDemoCart([]); return demo(undefined as void) },

  checkout: (body: { address_id: number; note?: string; expected_total?: string | number; expected_items?: Record<string, number> }, idempotencyKey: string) => {
    if (!config.demoMode) return api.post<LiveOrder>('/orders/', body, { headers: { 'Idempotency-Key': idempotencyKey }, signal: AbortSignal.timeout(20000) }).then(normalizeOrder)
    const cart = demoCart(); const order: Order = { order_number: `ORD-${1002 + Math.floor(Math.random()*100)}`, status: 'PENDING', payment_status: 'PENDING', payment_method: 'COD', items: cart.items.map((i:any)=>({ product_name:i.product_name, quantity:i.quantity, unit_price:i.unit_price, line_total:i.line_total||String(Number(i.unit_price)*i.quantity)})), subtotal: cart.subtotal || 0, delivery_fee: cart.delivery_fee || 0, total: cart.total || 0, created_at: new Date().toISOString(), delivery_address_text: 'Selected delivery address', can_cancel: true }
    const orders = getDemoOrders(); orders.unshift(order); localStorage.setItem('happetite_demo_orders', JSON.stringify(orders)); setDemoCart([]); return demo(order)
  },
  orders: (params?: ListParams) => config.demoMode ? demo(demoPaginated(getDemoOrders())) : api.get<Paginated<Order> | Order[]>('/orders/', { params }).then(normalizeList),
  reorder: (orderNumber: string, quote?: string) => {
    const route = `/orders/${encodeURIComponent(orderNumber)}/reorder/`
    if (config.demoMode) return quote ? Promise.reject(new Error('Sign in to the connected store to reorder.')) : demo({ quote: '', items: [] } satisfies ReorderPreview)
    return quote ? api.post<ReorderPreview>(route, { quote }) : api.get<ReorderPreview>(route)
  },
  order: (orderNumber: string) => config.demoMode ? demo(getDemoOrders().find(o=>o.order_number===orderNumber) || demoOrders[0]) : api.get<LiveOrder>(`/orders/${encodeURIComponent(orderNumber)}/`).then(normalizeOrder),
  cancelOrder: (orderNumber: string, body?: { reason?: string }) => {
    if (!config.demoMode) return api.post<LiveOrder>(`/orders/${encodeURIComponent(orderNumber)}/cancel/`, body).then(normalizeOrder)
    const orders = getDemoOrders().map(o => o.order_number===orderNumber ? { ...o, status: 'CANCELLED_BY_CUSTOMER' as const, can_cancel:false } : o); localStorage.setItem('happetite_demo_orders', JSON.stringify(orders)); return demo(orders.find(o=>o.order_number===orderNumber) as Order)
  },
  orderTracking: (orderNumber: string) => config.demoMode ? demo({ order_number: orderNumber, status: (getDemoOrders().find(o=>o.order_number===orderNumber)?.status || 'PENDING'), rider_location: { latitude: 24.86, longitude: 67.01, updated_at: new Date().toISOString() }, destination: { latitude: 24.865, longitude: 67.02 } } as TrackingInfo) : api.get<LiveTracking>(`/orders/${encodeURIComponent(orderNumber)}/tracking/`).then(normalizeTracking),
  reviewOrder: (orderNumber: string, body: { rating: number; comment?: string; product?: string | number }) => config.demoMode ? demo({ detail: 'ok' }) : api.post('/reviews/', { ...body, order_number: orderNumber }),
  payments: (params?: ListParams) => config.demoMode ? demo(demoPaginated(demoPayments)) : api.get<Paginated<LivePayment> | LivePayment[]>('/payments/', { params }).then(data => mapList(data, normalizePayment)),
  complaints: (params?: ListParams) => config.demoMode ? demo(demoPaginated(getDemoComplaints())) : api.get<Paginated<LiveComplaint> | LiveComplaint[]>('/complaints/', { params }).then(data => mapList(data, normalizeComplaint)),
  createComplaint: (body: FormData) => {
    if (!config.demoMode) return api.post<LiveComplaint>('/complaints/', body).then(normalizeComplaint)
    const items = getDemoComplaints(); const obj: Complaint = { id: Date.now(), subject: String(body.get('subject')||'Complaint'), description: String(body.get('description')||body.get('message')||''), status:'OPEN', created_at: new Date().toISOString() }; items.unshift(obj); localStorage.setItem('happetite_demo_complaints', JSON.stringify(items)); return demo(obj)
  },

  unreadNotifications: () => config.demoMode ? demo({ count: getDemoNotifications().filter(item => !item.is_read).length }) : api.get<{ count: number }>('/notifications/unread-count/'),
  notifications: (params?: ListParams) => config.demoMode ? demo(demoPaginated(getDemoNotifications().filter(item => params?.is_read !== false || !item.is_read))) : api.get<Paginated<Notification> | Notification[]>('/notifications/', { params }).then(normalizeList),
  markNotificationRead: (id: string | number) => {
    if (!config.demoMode) return api.post(`/notifications/${id}/read/`)
    const items = getDemoNotifications().map(n=>String(n.id)===String(id)?{...n,is_read:true}:n); localStorage.setItem('happetite_demo_notifications', JSON.stringify(items)); return demo({detail:'ok'})
  },
  markAllNotificationsRead: () => { if (!config.demoMode) return api.post('/notifications/read-all/'); const items=getDemoNotifications().map(n=>({...n,is_read:true})); localStorage.setItem('happetite_demo_notifications', JSON.stringify(items)); return demo({detail:'ok'}) },
}

function getDemoAddresses(): Address[] { const raw = localStorage.getItem('happetite_demo_addresses'); return raw ? JSON.parse(raw) : [...demoAddresses] }
function getDemoOrders(): Order[] { const raw = localStorage.getItem('happetite_demo_orders'); return raw ? JSON.parse(raw) : [...demoOrders] }
function getDemoComplaints(): Complaint[] { const raw = localStorage.getItem('happetite_demo_complaints'); return raw ? JSON.parse(raw) : [...demoComplaints] }
function getDemoNotifications(): Notification[] { const raw = localStorage.getItem('happetite_demo_notifications'); return raw ? JSON.parse(raw) : [...demoNotifications] }

export const riderApi = {
  apply: (body: FormData) => config.demoMode ? demo(demoRiderApplication) : api.post<RiderApplication>('/rider/application/', body),
  application: () => config.demoMode ? demo(demoRiderApplication) : api.get<RiderApplication>('/rider/application/'),
  resubmit: (body: FormData) => config.demoMode ? demo({ ...demoRiderApplication, status: 'PENDING' as const }) : api.post<RiderApplication>('/rider/application/', body),

  me: (): Promise<{ is_available: boolean; is_approved: boolean; total_earnings?: string }> => config.demoMode ? demo({ is_available: true, is_approved: true, total_earnings: '4500' }) : api.get<{ is_online: boolean; is_approved: boolean }>('/rider/profile/').then(profile => ({ ...profile, is_available: profile.is_online })),
  setAvailability: (available: boolean) => config.demoMode ? demo({ is_available: available }) : api.post('/rider/availability/', { online: available }),

  assignments: (params?: ListParams): Promise<Paginated<Assignment>> => config.demoMode ? demo(demoPaginated(getDemoOrders().filter(o => ['RIDER_ASSIGNED','PICKED_UP','ON_THE_WAY'].includes(o.status)).map(demoAssignment))) : api.get<Paginated<LiveAssignment> | LiveAssignment[]>('/rider/deliveries/', { params: { ...params, scope: 'active' } }).then(data => mapList(data, normalizeAssignment)),
  acceptAssignment: (id: string | number) => config.demoMode ? demo({ detail:'ok' }) : api.post(`/rider/deliveries/${id}/accept/`),
  rejectAssignment: (id: string | number, body?: { reason?: string }) => config.demoMode ? demo({ detail:'ok' }) : api.post(`/rider/deliveries/${id}/reject/`, body || {}),
  updateDeliveryStatus: (id: string | number, status: string) => {
    if (!config.demoMode) return api.post(`/rider/deliveries/${id}/${deliveryAction[status]}/`)
    const orders = getDemoOrders().map(o => String(o.order_number)===String(id) || String(o.id)===String(id) ? { ...o, status: status as any, can_cancel:false } : o)
    localStorage.setItem('happetite_demo_orders', JSON.stringify(orders)); return demo(orders.find(o=>String(o.order_number)===String(id) || String(o.id)===String(id)))
  },

  complete: (id: Assignment['id'], code: string) => config.demoMode ? riderApi.updateDeliveryStatus(id, 'DELIVERED') : api.post(`/rider/deliveries/${id}/complete/`, { code }),
  collect: (id: number, amount: string | number, note?: string) => config.demoMode ? demo({}) : api.post(`/payments/${id}/collect/`, { amount, note }),
  fail: (id: Assignment['id'], reason: string, notes: string) => config.demoMode ? riderApi.updateDeliveryStatus(id, reason) : api.post(`/rider/deliveries/${id}/fail/`, { reason, notes }),
  contact: (id: Assignment['id'], method: string, outcome: string) => config.demoMode ? demo({}) : api.post(`/rider/deliveries/${id}/contact-attempts/`, { method, outcome }),
  location: (id: Assignment['id'], body: { latitude: number; longitude: number; accuracy: number; recorded_at: string }) =>
    config.demoMode ? demo({}) : api.post(`/rider/deliveries/${id}/location/`, body),
  history: (params?: ListParams): Promise<Paginated<Assignment>> => config.demoMode ? demo(demoPaginated(getDemoOrders().filter(o=>o.status==='DELIVERED').map(demoAssignment))) : api.get<Paginated<LiveAssignment>>('/rider/deliveries/', { params: { ...params, scope: 'history' } }).then(data => mapList(data, normalizeAssignment)),
  performance: () => config.demoMode ? demo({ delivered: 24, on_time: 22, rating: 4.8 }) : api.get('/rider/performance/'),
}

export const managerApi = {
  orders: (params?: ListParams) => config.demoMode ? demo(demoPaginated(getDemoOrders())) : api.get<Paginated<Order> | Order[]>('/staff/orders/', { params }).then(normalizeList),
  order: (orderNumber: string) => config.demoMode ? demo(getDemoOrders().find(o=>o.order_number===orderNumber) || demoOrders[0]) : api.get<LiveOrder>(`/staff/orders/${encodeURIComponent(orderNumber)}/`).then(normalizeOrder),
  updateOrderStatus: (orderNumber: string, body: { status: string; note?: string; reason?: string }) => {
    if (!config.demoMode) {
      const action = staffOrderAction[body.status]
      if (!action) return Promise.reject(new Error('This order transition is unavailable.'))
      return api.post<LiveOrder>(`/staff/orders/${encodeURIComponent(orderNumber)}/${action}/`, { reason: body.reason, notes: body.note }).then(normalizeOrder)
    }
    const orders = getDemoOrders().map(o=>o.order_number===orderNumber ? {...o, status: body.status as any} : o); localStorage.setItem('happetite_demo_orders', JSON.stringify(orders)); return demo(orders.find(o=>o.order_number===orderNumber) as Order)
  },

  products: (params?: ListParams) => catalogApi.products(params),
  createProduct: (body: FormData) => config.demoMode ? demo({ id: Date.now(), name: String(body.get('name')||'New Product') }) : saveProduct(body),
  updateProduct: (id: string | number, body: FormData) => config.demoMode ? demo({ id, name: String(body.get('name')||'Updated Product') }) : saveProduct(body, id),
  deleteProduct: (id: string | number) => config.demoMode ? demo(undefined as void) : api.del<void>(`/catalog/products/${id}/`),

  categories: (params?: ListParams) => catalogApi.categories(params),
  createCategory: (body: Partial<Category>) => config.demoMode ? demo({ id: Date.now(), ...body }) : api.post<Category>('/catalog/categories/', body),
  updateCategory: (id: string | number, body: Partial<Category>) => config.demoMode ? demo({ id, ...body }) : api.patch<Category>(`/catalog/categories/${id}/`, body),
  deleteCategory: (id: string | number) => config.demoMode ? demo(undefined as void) : api.del<void>(`/catalog/categories/${id}/`),

  stock: (params?: ListParams) => config.demoMode ? demo(demoPaginated(demoProducts.map(p=>({ id: p.id, product: p.id, product_name: p.name, quantity: 20, low_stock_threshold: 5 })))) : api.get<Paginated<any> | any[]>('/inventory/items/', { params }).then(normalizeList),
  stockDetail: (id: string | number) => config.demoMode ? demo({ id, quantity: 20 }) : api.get(`/inventory/items/${id}/`),
  adjustStock: (id: string | number, body: Record<string, unknown>) => config.demoMode ? demo({ id, ...body }) : api.post(`/inventory/items/${id}/${body.action}/`, { quantity: body.quantity, note: body.reason }),
  lowStock: () => config.demoMode ? demo(demoPaginated([])) : api.get<Paginated<unknown>>('/inventory/items/low-stock/'),
  stockAdjustments: (params?: ListParams) => config.demoMode ? demo(demoPaginated([])) : api.get<any[] | Paginated<any>>('/inventory/transactions/', { params }).then(normalizeList),

  riderApplications: (params?: ListParams): Promise<Paginated<RiderApplication & {rider_name?: string}>> => config.demoMode ? demo(demoPaginated([{ id:1, rider_name:'Demo Rider', status:'PENDING', created_at:new Date().toISOString() }])) : api.get<Paginated<RiderApplication & { full_name?: string; submitted_at?: string }>>('/admin/rider-applications/', { params }).then(data => mapList(data, application => ({ ...application, rider_name: application.full_name, created_at: application.submitted_at }))),
  approveRiderApplication: (id: string | number) => config.demoMode ? demo({ detail:'ok' }) : api.post(`/admin/rider-applications/${id}/approve/`),
  rejectRiderApplication: (id: string | number, body?: { reason?: string }) => config.demoMode ? demo({ detail:'ok' }) : api.post(`/admin/rider-applications/${id}/reject/`, body || {}),

  riders: (params?: ListParams) => config.demoMode ? demo(demoPaginated([{ id: 301, name:'Demo Rider', email:'rider@demo.local', is_available:true }])) : api.get<any[] | Paginated<any>>('/staff/riders/available/', { params }).then(data => mapList(data, rider => ({ ...rider, id: rider.rider_id ?? rider.id, name: rider.name }))),
  riderLocations: (params?: ListParams) => config.demoMode ? demo(demoPaginated([])) : api.get<any[]>('/staff/deliveries/active/', { params }).then(data => mapList(data, row => ({ ...row, id: row.delivery_id, latitude: row.location?.latitude, longitude: row.location?.longitude, updated_at: row.location?.recorded_at }))),
  assignRider: (orderNumber: string, body: { rider_id?: string | number; rider?: string | number }) => config.demoMode ? demo({detail:'ok'}) : api.post(`/staff/orders/${encodeURIComponent(orderNumber)}/assign/`, body),
  failedDeliveries: (params?: ListParams) => config.demoMode ? demo(demoPaginated([])) : api.get<any[] | Paginated<any>>('/staff/failed-deliveries/', { params }).then(normalizeList),
  receiveReturn: (id: string | number, body?: Record<string, unknown>) => config.demoMode ? demo({detail:'ok'}) : api.post(`/staff/deliveries/${id}/confirm-return/`, body),

  payments: (params?: ListParams) => config.demoMode ? demo(demoPaginated(demoPayments)) : api.get<Paginated<LivePayment> | LivePayment[]>('/payments/', { params }).then(data => mapList(data, normalizePayment)),
  refundPayment: (id: string | number, body: { amount: string; reason: string }) => api.post(`/payments/${id}/refund/`, body),
  verifyPayment: (id: string | number, body: { amount_received: string; note?: string }) => config.demoMode ? demo({detail:'ok'}) : api.post(`/payments/${id}/verify/`, body),

  complaints: (params?: ListParams) => config.demoMode ? demo(demoPaginated(getDemoComplaints())) : api.get<Paginated<Complaint> | Complaint[]>('/complaints/', { params }).then(normalizeList),
  complaint: (id: string | number) => config.demoMode ? demo(getDemoComplaints().find(c=>String(c.id)===String(id)) || {id, subject:'Complaint', status:'OPEN'}) : api.get<LiveComplaint>(`/complaints/${id}/`).then(normalizeComplaint),
  updateComplaint: (id: string | number, body?: { status?: string; response?: string; resolution?: string }) => {
    if (!config.demoMode) return api.post(`/complaints/${id}/status/`, { status: body?.status, resolution_notes: body?.response })
    const items = getDemoComplaints().map(c => String(c.id) === String(id) ? { ...c, ...body, status: body?.status || c.status } : c)
    localStorage.setItem('happetite_demo_complaints', JSON.stringify(items))
    return demo(items.find(c => String(c.id) === String(id)) as Complaint)
  },

  announcements: (params?: ListParams) => config.demoMode ? demo(demoPaginated(demoAnnouncements)) : api.get<Paginated<LiveAnnouncement>>('/announcements/', { params }).then(data => mapList(data, normalizeAnnouncement)),
  createAnnouncement: (body: Partial<Announcement>) => config.demoMode ? demo({id:Date.now(), ...body}) : api.post<LiveAnnouncement>('/announcements/', announcementInput(body)).then(normalizeAnnouncement),
  updateAnnouncement: (id: string | number, body: Partial<Announcement>) => config.demoMode ? demo({id, ...body}) : api.patch<LiveAnnouncement>(`/announcements/${id}/`, announcementInput(body)).then(normalizeAnnouncement),
  deleteAnnouncement: (id: string | number) => config.demoMode ? demo(undefined as void) : api.del<void>(`/announcements/${id}/`),

  reportOverview: () => config.demoMode ? demo({ todays_orders: 12, todays_revenue: 18500, pending_orders: 3, low_stock_count: 2, open_complaints: 1, active_deliveries: 2 }) : api.get('/reports/operations/'),
}

export const adminApi = {
  ...managerApi,
  users: (params?: ListParams) => config.demoMode ? demo(demoPaginated([demoUserCustomer, {id:201,name:'Demo Manager',email:'manager@demo.local',role:'MANAGER' as const}, {id:301,name:'Demo Rider',email:'rider@demo.local',role:'RIDER' as const}])) : api.get<Paginated<LiveUser>>('/admin/accounts/', { params }).then(data => mapList(data, normalizeUser)),
  updateUser: (id: string | number, body: Partial<User>, role: User['role']) => config.demoMode ? demo({id, ...body}) : api.post<User>(`/admin/${accountCollection[role]}/${id}/${body.is_active ? 'activate' : 'deactivate'}/`),

  createRider: (body: { full_name: string; email: string; phone: string; password: string }) =>
    api.post<LiveUser>('/admin/riders/', body),
  managers: (params?: ListParams) => config.demoMode ? demo(demoPaginated([{id:201,name:'Demo Manager',email:'manager@demo.local',role:'MANAGER' as const}])) : api.get<Paginated<LiveUser>>('/admin/managers/', { params }).then(data => mapList(data, normalizeUser)),
  createManager: (body: Record<string, unknown>) => config.demoMode ? demo({id:Date.now(), ...body}) : api.post('/admin/managers/', userInput(body)),
  updateManager: async (id: string | number, body: Record<string, unknown>) => {
    if (config.demoMode) return { id, ...body }
    const manager = await api.patch(`/admin/managers/${id}/`, userInput(body))
    if (Array.isArray(body.permissions)) await api.put(`/admin/managers/${id}/permissions/`, { permissions: body.permissions })
    return manager
  },

  settings: () => config.demoMode ? demo({ currency:'PKR', cod_enabled:true }) : api.get('/restaurant/settings/'),
  updateSettings: (body: Record<string, unknown>) => config.demoMode ? demo(body) : api.patch('/restaurant/settings/', body),
  restaurant: () => config.demoMode ? demo(demoRestaurant) : api.get<LiveRestaurant>('/restaurant/settings/').then(normalizeRestaurant),
  updateRestaurant: (body: Partial<Restaurant> | Record<string, unknown>) => config.demoMode ? demo({ ...demoRestaurant, ...body }) : api.patch<LiveRestaurant>('/restaurant/settings/', { ...body, minimum_order_amount: body.min_order_amount, is_accepting_orders: body.is_open, opening_time: body.opening_time || null, closing_time: body.closing_time || null }).then(normalizeRestaurant),
  auditLogs: (params?: ListParams) => config.demoMode ? demo(demoPaginated([{id:1, action:'LOGIN', actor:'manager@demo.local', created_at:new Date().toISOString()}])) : api.get<any[] | Paginated<any>>('/audit-logs/', { params }).then(normalizeList),
}

const accountCollection = { ADMIN: 'admins', MANAGER: 'managers', CUSTOMER: 'customers', RIDER: 'riders' }

const staffOrderAction: Record<string, string> = {
  CONFIRMED: 'confirm', PREPARING: 'prepare', READY_FOR_PICKUP: 'ready',
  REJECTED: 'reject', CANCELLED_BY_RESTAURANT: 'cancel', CANCELLED_BY_ADMIN: 'cancel',
}

async function saveProduct(form: FormData, id?: Product['id']) {
  const body = Object.fromEntries(form)
  const image = body.image
  delete body.image
  const product = id == null
    ? await api.post<Product>('/catalog/products/', body)
    : await api.patch<Product>(`/catalog/products/${id}/`, body)
  if (image instanceof File && image.size) {
    const upload = new FormData()
    upload.append('image', image)
    upload.append('is_primary', 'true')
    await api.post(`/catalog/products/${product.id}/images/`, upload)
  }
  return product
}

function demoAssignment(order: Order): Assignment {
  return { ...order, id: order.id ?? order.order_number, delivery_address: typeof order.delivery_address === 'object' ? order.delivery_address : null }
}
