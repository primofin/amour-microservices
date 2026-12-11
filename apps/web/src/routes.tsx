import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import RequireAuth from './components/RequireAuth'
import Auth from './pages/Auth'
import Cart from './pages/Cart'
import Credits from './pages/Credits'
import ForgotPassword from './pages/ForgotPassword'
import Home from './pages/Home'
import NoMatch from './pages/NoMatch'
import Product from './pages/Product'
import ResetPassword from './pages/ResetPassword'

// Rarely visited pages are loaded on demand
const AddProduct = lazy(() => import('./pages/AddProduct'))
const UpdateProduct = lazy(() => import('./pages/UpdateProduct'))
const UserProfile = lazy(() => import('./pages/UserProfile'))
const Checkout = lazy(() => import('./pages/Checkout'))
const CheckoutResult = lazy(() => import('./pages/CheckoutResult'))
const Orders = lazy(() => import('./pages/Orders'))
const Wishlist = lazy(() => import('./pages/Wishlist'))

export default function AppRoutes() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Routes>
        <Route path="/" element={<Home title="AMOUR Finland" landing />} />
        <Route path="/newin" element={<Home title="NEW IN" copy="newin" />} />
        <Route path="/women" element={<Home title="WOMEN" category="women" />} />
        <Route path="/men" element={<Home title="MEN" category="men" />} />
        <Route path="/kids" element={<Home title="KIDS" category="kids" />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password/:token" element={<ResetPassword />} />
        <Route path="/checkout/cart" element={<Cart />} />
        <Route
          path="/checkout"
          element={
            <RequireAuth>
              <Checkout />
            </RequireAuth>
          }
        />
        <Route
          path="/checkout/success"
          element={
            <RequireAuth>
              <CheckoutResult outcome="success" />
            </RequireAuth>
          }
        />
        <Route
          path="/checkout/cancel"
          element={
            <RequireAuth>
              <CheckoutResult outcome="cancel" />
            </RequireAuth>
          }
        />
        <Route
          path="/orders"
          element={
            <RequireAuth>
              <Orders />
            </RequireAuth>
          }
        />
        <Route
          path="/wishlist"
          element={
            <RequireAuth>
              <Wishlist />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <RequireAuth admin>
              <Orders all />
            </RequireAuth>
          }
        />
        <Route path="/products/:productId" element={<Product />} />
        <Route
          path="/products/update/:productId"
          element={
            <RequireAuth admin>
              <UpdateProduct />
            </RequireAuth>
          }
        />
        <Route
          path="/user/:userId"
          element={
            <RequireAuth>
              <UserProfile />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/addnewproduct"
          element={
            <RequireAuth admin>
              <AddProduct />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NoMatch />} />
      </Routes>
    </Suspense>
  )
}
