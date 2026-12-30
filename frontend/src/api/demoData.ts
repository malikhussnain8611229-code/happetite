import type { Address, Announcement, Cart, Category, Complaint, Notification, Order, Paginated, Payment, Product, Restaurant, Review, RiderApplication, User } from '@/types/api'

export const demoRestaurant: Restaurant = {
  name: 'Happetite',
  description: 'Warm, comforting meals made fresh and delivered with care. From desi favorites to classic comfort food.',
  phone: '+92 300 1234567',
  email: 'hello@happetite.local',
  address: 'Lahore, Pakistan',
  is_open: true,
  opening_time: '11:00 AM',
  closing_time: '11:00 PM',
  delivery_fee: '150',
  min_order_amount: '500',
  currency: 'PKR',
  cover_image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1600&q=80',
}

export const demoCategories: Category[] = [
  { id: 1, name: 'Desi Specials', description: 'Traditional Pakistani favorites', is_active: true },
  { id: 2, name: 'Biryani & Rice', description: 'Aromatic rice dishes', is_active: true },
  { id: 3, name: 'BBQ & Karahi', description: 'Grilled and karahi dishes', is_active: true },
  { id: 4, name: 'Burgers & Wraps', description: 'Juicy burgers and wraps', is_active: true },
  { id: 5, name: 'Pizza & Pasta', description: 'Italian comfort food', is_active: true },
  { id: 6, name: 'Snacks & Sides', description: 'Perfect add-ons', is_active: true },
  { id: 7, name: 'Desserts', description: 'Sweet endings', is_active: true },
  { id: 8, name: 'Drinks', description: 'Cool and refreshing', is_active: true },
]

export const demoProducts: Product[] = [
  { id: 1, name: 'Chicken Biryani', slug: 'chicken-biryani', description: 'Fragrant basmati rice with tender chicken, spices, raita and salad.', price: '450', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80', category: 2, category_name: 'Biryani & Rice', is_available: true },
  { id: 2, name: 'Beef Biryani', slug: 'beef-biryani', description: 'Slow-cooked beef with aromatic basmati rice and traditional spices.', price: '520', image: 'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?auto=format&fit=crop&w=900&q=80', category: 2, category_name: 'Biryani & Rice', is_available: true },
  { id: 3, name: 'Chicken Karahi', slug: 'chicken-karahi', description: 'Fresh tomato-based karahi with ginger, green chili, and naan.', price: '1350', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=900&q=80', category: 3, category_name: 'BBQ & Karahi', is_available: true },
  { id: 4, name: 'Mutton Karahi', slug: 'mutton-karahi', description: 'Rich and tender mutton karahi cooked in desi style.', price: '2200', image: 'https://images.unsplash.com/photo-1545247181-516773cae754?auto=format&fit=crop&w=900&q=80', category: 3, category_name: 'BBQ & Karahi', is_available: true },
  { id: 5, name: 'Chicken Seekh Kabab', slug: 'chicken-seekh-kabab', description: 'Juicy grilled seekh kababs with chutney and onions.', price: '650', image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=900&q=80', category: 3, category_name: 'BBQ & Karahi', is_available: true },
  { id: 6, name: 'Chicken Tikka', slug: 'chicken-tikka', description: 'Smoky chargrilled chicken tikka with mint raita.', price: '750', image: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=900&q=80', category: 3, category_name: 'BBQ & Karahi', is_available: true },
  { id: 7, name: 'Butter Chicken', slug: 'butter-chicken', description: 'Creamy tomato gravy with tender chicken pieces.', price: '980', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=900&q=80', category: 1, category_name: 'Desi Specials', is_available: true },
  { id: 8, name: 'Daal Chawal', slug: 'daal-chawal', description: 'Comforting lentils served with steamed rice and salad.', price: '350', image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=900&q=80', category: 1, category_name: 'Desi Specials', is_available: true },
  { id: 9, name: 'Chicken Haleem', slug: 'chicken-haleem', description: 'Slow-cooked haleem topped with fried onions, ginger, and lemon.', price: '420', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=80', category: 1, category_name: 'Desi Specials', is_available: true },
  { id: 10, name: 'Nihari', slug: 'nihari', description: 'Rich beef nihari with naan, ginger, and fresh lemon.', price: '550', image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=900&q=80', category: 1, category_name: 'Desi Specials', is_available: true },
  { id: 11, name: 'Aloo Paratha', slug: 'aloo-paratha', description: 'Crispy paratha stuffed with spiced potatoes, served with yogurt.', price: '280', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=80', category: 1, category_name: 'Desi Specials', is_available: true },
  { id: 12, name: 'Chicken Pulao', slug: 'chicken-pulao', description: 'Mild and aromatic pulao with tender chicken.', price: '420', image: 'https://images.unsplash.com/photo-1599043513900-ed6fe01d3833?auto=format&fit=crop&w=900&q=80', category: 2, category_name: 'Biryani & Rice', is_available: true },
  { id: 13, name: 'Zinger Burger', slug: 'zinger-burger', description: 'Crispy chicken fillet, lettuce, mayo, and cheese in a soft bun.', price: '590', image: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=900&q=80', category: 4, category_name: 'Burgers & Wraps', is_available: true },
  { id: 14, name: 'Beef Burger', slug: 'beef-burger', description: 'Grilled beef patty with cheese, tomato, and house sauce.', price: '650', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80', category: 4, category_name: 'Burgers & Wraps', is_available: true },
  { id: 15, name: 'Chicken Shawarma', slug: 'chicken-shawarma', description: 'Juicy chicken wrap with garlic sauce and pickles.', price: '380', image: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=900&q=80', category: 4, category_name: 'Burgers & Wraps', is_available: true },
  { id: 16, name: 'Chicken Fajita Pizza', slug: 'chicken-fajita-pizza', description: 'Loaded with chicken fajita, capsicum, onions, and mozzarella.', price: '1450', image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=900&q=80', category: 5, category_name: 'Pizza & Pasta', is_available: true },
  { id: 17, name: 'Margherita Pizza', slug: 'margherita-pizza', description: 'Fresh mozzarella, basil, and tomato sauce.', price: '1200', image: 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?auto=format&fit=crop&w=900&q=80', category: 5, category_name: 'Pizza & Pasta', is_available: true },
  { id: 18, name: 'Creamy Alfredo Pasta', slug: 'creamy-alfredo-pasta', description: 'Fettuccine in creamy alfredo sauce with herbs.', price: '950', image: 'https://images.unsplash.com/photo-1645112411341-6c4fd023714a?auto=format&fit=crop&w=900&q=80', category: 5, category_name: 'Pizza & Pasta', is_available: true },
  { id: 19, name: 'French Fries', slug: 'french-fries', description: 'Crispy golden fries with ketchup.', price: '250', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=80', category: 6, category_name: 'Snacks & Sides', is_available: true },
  { id: 20, name: 'Samosa (2 pcs)', slug: 'samosa-2pcs', description: 'Crispy samosas filled with spiced potato.', price: '180', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=80', category: 6, category_name: 'Snacks & Sides', is_available: true },
  { id: 21, name: 'Garlic Naan', slug: 'garlic-naan', description: 'Fresh tandoori naan brushed with garlic butter.', price: '90', image: 'https://images.unsplash.com/photo-1600628421055-4d30de868b8f?auto=format&fit=crop&w=900&q=80', category: 6, category_name: 'Snacks & Sides', is_available: true },
  { id: 22, name: 'Gulab Jamun', slug: 'gulab-jamun', description: 'Soft milk-solid dumplings soaked in sweet syrup.', price: '280', image: 'https://images.unsplash.com/photo-1666190020699-7c8c2b9b1f4f?auto=format&fit=crop&w=900&q=80', category: 7, category_name: 'Desserts', is_available: true },
  { id: 23, name: 'Kheer', slug: 'kheer', description: 'Traditional rice pudding with nuts and cardamom.', price: '320', image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=900&q=80', category: 7, category_name: 'Desserts', is_available: true },
  { id: 24, name: 'Mango Lassi', slug: 'mango-lassi', description: 'Chilled mango yogurt drink.', price: '280', image: 'https://images.unsplash.com/photo-1527661591475-527312dd65f5?auto=format&fit=crop&w=900&q=80', category: 8, category_name: 'Drinks', is_available: true },
  { id: 25, name: 'Fresh Lemonade', slug: 'fresh-lemonade', description: 'Freshly squeezed lemon with mint.', price: '220', image: 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?auto=format&fit=crop&w=900&q=80', category: 8, category_name: 'Drinks', is_available: true },
  { id: 26, name: 'Soft Drink', slug: 'soft-drink', description: 'Chilled bottled soft drink.', price: '120', image: 'https://images.unsplash.com/photo-1581636625402-29b2a704ef13?auto=format&fit=crop&w=900&q=80', category: 8, category_name: 'Drinks', is_available: true },
]

export const demoReviews: Review[] = [
  { id: 1, user_name: 'Ayesha', rating: 5, comment: 'Fresh and delicious. Delivery was on time.', created_at: new Date().toISOString() },
  { id: 2, user_name: 'Ali', rating: 4, comment: 'Really good taste and packaging.', created_at: new Date().toISOString() },
]

export function demoPaginated<T>(results: T[]): Paginated<T> {
  return { count: results.length, next: null, previous: null, results }
}

export const demoUserCustomer: User = { id: 101, email: 'customer@demo.local', first_name: 'Demo', last_name: 'Customer', name: 'Demo Customer', role: 'CUSTOMER', is_email_verified: true }

export const demoAddresses: Address[] = [
  { id: 1, label: 'Home', address_line: 'House 12, Street 5', area: 'Gulshan', city: 'Karachi', latitude: 24.8607, longitude: 67.0011, is_default: true, instructions: 'Call on arrival' },
]

export const demoCart = (): Cart => {
  const raw = localStorage.getItem('happetite_demo_cart')
  const items = raw ? JSON.parse(raw) : []
  const subtotal = items.reduce((s: number, i: any) => s + Number(i.unit_price) * Number(i.quantity), 0)
  const delivery_fee = items.length > 0 ? 150 : 0
  return { items, subtotal, delivery_fee, total: subtotal + delivery_fee, currency: 'PKR' }
}

export function setDemoCart(items: any[]) { localStorage.setItem('happetite_demo_cart', JSON.stringify(items)) }

export const demoOrders: Order[] = [
  { order_number: 'ORD-1001', status: 'ON_THE_WAY', payment_status: 'PENDING', payment_method: 'COD', items: [{ product_name: 'Chicken Biryani', quantity: 2, unit_price: '450', line_total: '900' }, { product_name: 'Mango Lassi', quantity: 2, unit_price: '280', line_total: '560' }], subtotal: '1460', delivery_fee: '150', total: '1610', created_at: new Date(Date.now() - 30*60000).toISOString(), delivery_address_text: 'House 12, Street 5, Gulshan, Karachi', can_cancel: false, status_history: [ {status:'PENDING', timestamp:new Date(Date.now()-30*60000).toISOString()}, {status:'CONFIRMED', timestamp:new Date(Date.now()-25*60000).toISOString()}, {status:'PREPARING', timestamp:new Date(Date.now()-20*60000).toISOString()}, {status:'READY_FOR_PICKUP', timestamp:new Date(Date.now()-12*60000).toISOString()}, {status:'RIDER_ASSIGNED', timestamp:new Date(Date.now()-10*60000).toISOString()}, {status:'PICKED_UP', timestamp:new Date(Date.now()-7*60000).toISOString()}, {status:'ON_THE_WAY', timestamp:new Date(Date.now()-3*60000).toISOString()} ], rider_name:'Demo Rider' },
  { order_number: 'ORD-1000', status: 'DELIVERED', payment_status: 'VERIFIED', payment_method: 'COD', items: [{ product_name: 'Chicken Karahi', quantity: 1, unit_price: '1350', line_total: '1350' }], subtotal: '1350', delivery_fee: '150', total: '1500', created_at: new Date(Date.now() - 86400000).toISOString(), delivery_address_text: 'House 12, Street 5, Gulshan, Karachi', can_cancel: false },
]

export const demoNotifications: Notification[] = [
  { id: 1, title: 'Order on the way', message: 'Your order ORD-1001 is on the way.', is_read: false, created_at: new Date().toISOString() },
  { id: 2, title: 'Welcome to Happetite', message: 'Thanks for joining Happetite.', is_read: true, created_at: new Date(Date.now() - 3600000).toISOString() },
]

export const demoPayments: Payment[] = [
  { id: 1, order_number: 'ORD-1000', amount: '1500', method: 'COD', status: 'VERIFIED', created_at: new Date(Date.now() - 86400000).toISOString() },
]

export const demoComplaints: Complaint[] = []
export const demoAnnouncements: Announcement[] = [
  { id: 1, title: 'Welcome to Happetite', message: 'Order your favorite desi meals with calm, easy delivery.', is_active: true, created_at: new Date().toISOString() },
]
export const demoRiderApplication: RiderApplication = { id: 1, status: 'PENDING' }
