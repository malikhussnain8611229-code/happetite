import { WorkflowsPage } from "@/pages/WorkflowsPage"
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import { PageTransitionLayout } from '@/components/motion/PageTransitionLayout'
import { AppProviders } from './providers'
import { RequireAuth, RequireRole, GuestOnly } from './guards'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { DashboardLayout, adminNavItems, managerNavItems, riderNavItems } from '@/components/layout/DashboardLayout'

import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage'
import { SessionExpiredPage } from '@/pages/auth/SessionExpiredPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { AboutPage } from '@/pages/info/AboutPage'
import { ContactPage } from '@/pages/info/ContactPage'
import { RiderCareersPage } from '@/pages/info/RiderCareersPage'
import { AppearancePage } from '@/pages/manager/AppearancePage'
import { ManageRiderHiringPage } from '@/pages/manager/ManageRiderHiringPage'
import { HelpPage } from '@/pages/info/HelpPage'
import { PrivacyPage } from '@/pages/info/PrivacyPage'
import { TermsPage } from '@/pages/info/TermsPage'

import { HomePage } from '@/pages/customer/HomePage'
import { MenuPage } from '@/pages/customer/MenuPage'
import { ProductPage } from '@/pages/customer/ProductPage'
import { CartPage } from '@/pages/customer/CartPage'
import { CheckoutPage } from '@/pages/customer/CheckoutPage'
import { OrdersPage } from '@/pages/customer/OrdersPage'
import { OrderTrackingPage } from '@/pages/customer/OrderTrackingPage'
import { AddressesPage } from '@/pages/customer/AddressesPage'
import { ProfilePage } from '@/pages/customer/ProfilePage'
import { ComplaintsPage } from '@/pages/customer/ComplaintsPage'
import { NotificationsPage } from '@/pages/customer/NotificationsPage'
import { PaymentsHistoryPage } from '@/pages/customer/PaymentsHistoryPage'

import { RiderDashboardPage } from '@/pages/rider/RiderDashboardPage'
import { RiderAssignmentsPage } from '@/pages/rider/RiderAssignmentsPage'
import { RiderHistoryPage } from '@/pages/rider/RiderHistoryPage'
import { RiderPerformancePage } from '@/pages/rider/RiderPerformancePage'
import { RiderEarningsPage } from '@/pages/rider/RiderEarningsPage'
import { RiderApplyPage } from '@/pages/rider/RiderApplyPage'

import { ManagerOverviewPage } from '@/pages/manager/ManagerOverviewPage'
import { ManageOrdersPage } from '@/pages/manager/ManageOrdersPage'
import { ManageProductsPage } from '@/pages/manager/ManageProductsPage'
import { ManageCategoriesPage } from '@/pages/manager/ManageCategoriesPage'
import { ManageStockPage } from '@/pages/manager/ManageStockPage'
import { ManageDeliveriesPage } from '@/pages/manager/ManageDeliveriesPage'
import { ManageFailedDeliveriesPage } from '@/pages/manager/ManageFailedDeliveriesPage'
import { ManagePaymentsPage } from '@/pages/manager/ManagePaymentsPage'
import { ManageComplaintsPage } from '@/pages/manager/ManageComplaintsPage'
import { ManageAnnouncementsPage } from '@/pages/manager/ManageAnnouncementsPage'
import { ManageReportsPage } from '@/pages/manager/ManageReportsPage'

import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage'
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage'
import { AdminManagersPage } from '@/pages/admin/AdminManagersPage'
import { AdminRiderApplicationsPage } from '@/pages/admin/AdminRiderApplicationsPage'
import { AdminRestaurantPage } from '@/pages/admin/AdminRestaurantPage'
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage'
import { AdminAuditLogsPage } from '@/pages/admin/AdminAuditLogsPage'

const routes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/menu', element: <MenuPage /> },
      { path: '/menu/:productId', element: <ProductPage /> },

      { element: <GuestOnly />, children: [
        { path: '/login', element: <LoginPage /> },
        { path: '/register', element: <RegisterPage /> },
        { path: '/register/rider', element: <RegisterPage rider /> },
        { path: '/forgot-password', element: <ForgotPasswordPage /> },
        { path: '/reset-password', element: <ResetPasswordPage /> },
      ]},
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/session-expired', element: <SessionExpiredPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/help', element: <HelpPage /> },
      { path: '/careers/rider', element: <RiderCareersPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },

      { element: <RequireAuth />, children: [
        { path: '/profile', element: <ProfilePage /> },
        { path: '/account/actions', element: <WorkflowsPage publicLayout /> },
        { path: '/notifications', element: <NotificationsPage /> },

        { element: <RequireRole roles={['CUSTOMER']} />, children: [
          { path: '/cart', element: <CartPage /> },
          { path: '/checkout', element: <CheckoutPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/orders/:orderNumber', element: <OrderTrackingPage /> },
          { path: '/addresses', element: <AddressesPage /> },
          { path: '/complaints', element: <ComplaintsPage /> },
          { path: '/payments', element: <PaymentsHistoryPage /> },
        ]},
      ]},

      { path: '*', element: <NotFoundPage /> },
    ],
  },

  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={['RIDER']} />,
        children: [
          {
            element: <DashboardLayout title="Rider" items={riderNavItems} />,
            children: [
              { path: '/rider', element: <RiderDashboardPage /> },
              { path: '/rider/apply', element: <RiderApplyPage /> },
              { path: '/rider/actions', element: <WorkflowsPage /> },
              { path: '/rider/assignments', element: <RiderAssignmentsPage /> },
              { path: '/rider/history', element: <RiderHistoryPage /> },
              { path: '/rider/performance', element: <RiderPerformancePage /> },
              { path: '/rider/earnings', element: <RiderEarningsPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireRole roles={['MANAGER']} />,
        children: [
          {
            element: <DashboardLayout title="Manager" items={managerNavItems} />,
            children: [
              { path: '/manager', element: <ManagerOverviewPage /> },
              { path: '/manager/appearance', element: <AppearancePage /> },
              { path: '/manager/actions', element: <WorkflowsPage /> },
              { path: '/manager/orders', element: <ManageOrdersPage /> },
              { path: '/manager/products', element: <ManageProductsPage /> },
              { path: '/manager/categories', element: <ManageCategoriesPage /> },
              { path: '/manager/stock', element: <ManageStockPage /> },
              { path: '/manager/deliveries', element: <ManageDeliveriesPage /> },
              { path: '/manager/rider-hiring', element: <ManageRiderHiringPage /> },
              { path: '/manager/failed-deliveries', element: <ManageFailedDeliveriesPage /> },
              { path: '/manager/payments', element: <ManagePaymentsPage /> },
              { path: '/manager/complaints', element: <ManageComplaintsPage /> },
              { path: '/manager/announcements', element: <ManageAnnouncementsPage /> },
              { path: '/manager/reports', element: <ManageReportsPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireRole roles={['ADMIN']} />,
        children: [
          {
            element: <DashboardLayout title="Admin" items={adminNavItems} />,
            children: [
              { path: '/admin', element: <AdminOverviewPage /> },
              { path: '/admin/appearance', element: <AppearancePage /> },
              { path: '/admin/actions', element: <WorkflowsPage /> },
              { path: '/admin/orders', element: <ManageOrdersPage /> },
              { path: '/admin/products', element: <ManageProductsPage /> },
              { path: '/admin/categories', element: <ManageCategoriesPage /> },
              { path: '/admin/stock', element: <ManageStockPage /> },
              { path: '/admin/deliveries', element: <ManageDeliveriesPage /> },
              { path: '/admin/failed-deliveries', element: <ManageFailedDeliveriesPage /> },
              { path: '/admin/payments', element: <ManagePaymentsPage /> },
              { path: '/admin/complaints', element: <ManageComplaintsPage /> },
              { path: '/admin/announcements', element: <ManageAnnouncementsPage /> },
              { path: '/admin/reports', element: <ManageReportsPage /> },
              { path: '/admin/users', element: <AdminUsersPage /> },
              { path: '/admin/managers', element: <AdminManagersPage /> },
              { path: '/admin/rider-applications', element: <AdminRiderApplicationsPage /> },
              { path: '/admin/restaurant', element: <AdminRestaurantPage /> },
              { path: '/admin/settings', element: <AdminSettingsPage /> },
              { path: '/admin/audit-logs', element: <AdminAuditLogsPage /> },
            ],
          },
        ],
      },
    ],
  },
]

const router = createBrowserRouter([{ element: <PageTransitionLayout />, children: routes }])

export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  )
}
