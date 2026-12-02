import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Empty, Loading } from './components/States'
import { PLAY_RECORDS_PATH } from './lib/config'
import Home from './pages/Home'
import Market from './pages/Market'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Order from './pages/Order'
import OrderComplete from './pages/OrderComplete'
import OrderLookup from './pages/OrderLookup'
import About from './pages/About'
import Privacy from './pages/Privacy'
import ShowcaseDetail from './pages/ShowcaseDetail'
import Cheers from './pages/Cheers'

const CustomPage = lazy(() => import('./pages/CustomPage'))
const AdminCheers = lazy(() => import('./pages/admin/AdminCheers'))
const AdminPages = lazy(() => import('./pages/admin/AdminPages'))
const AdminPageEdit = lazy(() => import('./pages/admin/AdminPageEdit'))
const PlayRecords = lazy(() => import('./pages/PlayRecords'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminSummary = lazy(() => import('./pages/admin/AdminSummary'))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'))
const AdminProductEdit = lazy(() => import('./pages/admin/AdminProductEdit'))
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'))
const AdminRecords = lazy(() => import('./pages/admin/AdminRecords'))
const AdminRecordEdit = lazy(() => import('./pages/admin/AdminRecordEdit'))
const AdminPrivacy = lazy(() => import('./pages/admin/AdminPrivacy'))
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'))

function NotFound() {
  return (
    <Empty title="페이지를 찾을 수 없어요">
      <Link to="/" className="btn-primary mt-4">
        홈으로
      </Link>
    </Empty>
  )
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="market" element={<Market />} />
          <Route path="market/:id" element={<ProductDetail />} />
          <Route path="cart" element={<Cart />} />
          <Route path="order" element={<Order />} />
          <Route path="order/complete" element={<OrderComplete />} />
          <Route path="order/lookup" element={<OrderLookup />} />
          <Route path="about" element={<About />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="p/:slug" element={<CustomPage />} />
          <Route path="showcase/:id" element={<ShowcaseDetail />} />
          <Route path="cheers" element={<Cheers />} />
          <Route path={PLAY_RECORDS_PATH.slice(1)} element={<PlayRecords />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminOrders />} />
          <Route path="summary" element={<AdminSummary />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="products/new" element={<AdminProductEdit />} />
          <Route path="products/:id" element={<AdminProductEdit key="edit" />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="records" element={<AdminRecords />} />
          <Route path="records/new" element={<AdminRecordEdit />} />
          <Route path="records/:id" element={<AdminRecordEdit key="edit" />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="pages" element={<AdminPages />} />
          <Route path="cheers" element={<AdminCheers />} />
          <Route path="pages/new" element={<AdminPageEdit />} />
          <Route path="pages/:id" element={<AdminPageEdit key="edit" />} />
          <Route path="privacy" element={<AdminPrivacy />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
