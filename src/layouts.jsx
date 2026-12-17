import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, ClipboardList, PlusCircle, Boxes, Truck, TrendingUp, Route as RouteIcon, FileBarChart, Users, ShoppingBasket, ShoppingCart, PackageSearch, Receipt, UserCog, Camera, Menu, Bell, Moon, Sun, Search, LogOut, Wheat, X, CheckCheck, CalendarDays } from 'lucide-react'
import { useApp } from './store'
import { fdt, ymd, pname } from './lib'
import { Skeleton } from './ui'
import { api } from './api'
import Dashboard from './pages/Dashboard'
import Orders from './pages/Orders'
import NewOrder from './pages/NewOrder'
import Inventory from './pages/Inventory'
import Procurement from './pages/Procurement'
import Forecast from './pages/Forecast'
import Deliveries from './pages/Deliveries'
import Reports from './pages/Reports'
import Directory from './pages/Directory'
import { CDashboard, Catalog, PlaceOrder, MyOrders, Invoices, Account } from './pages/Customer'
import DriverPanel from './pages/Driver'
import { Drivers, DeliveryProofs } from './pages/DriverManagement'

const supNav = [
  ['dashboard', 'Overview', LayoutDashboard], ['orders', 'Orders & Sales', ClipboardList], ['new-order', 'New Order', PlusCircle],
  ['inventory', 'Inventory', Boxes], ['procurement', 'Procurement', Truck], ['forecast', 'Demand Forecast', TrendingUp],
  ['deliveries', 'Deliveries & Trips', RouteIcon], ['drivers', 'Drivers', UserCog], ['proofs', 'Delivery Proofs', Camera], ['reports', 'Reports', FileBarChart], ['directory', 'Customers & Suppliers', Users],
]
const cusNav = [
  ['dashboard', 'My Dashboard', LayoutDashboard], ['catalog', 'Product Catalog', PackageSearch], ['order', 'Place Order', ShoppingCart],
  ['orders', 'My Orders & Tracking', ShoppingBasket], ['invoices', 'Invoices & Payments', Receipt], ['account', 'Notifications & Profile', UserCog],
]

function Bell_() {
  const { data, refresh } = useApp()
  const [open, setOpen] = useState(false); const ref = useRef()
  const list = data.notifications || []; const unread = list.filter((n) => !n.read).length
  useEffect(() => { const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [])
  const read = async (id) => { await api('/notifications/read', 'POST', id ? { id } : {}); refresh() }
  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost relative !p-2" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={18} />{unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-palay-100 bg-white p-2 shadow-xl dark:border-palay-700 dark:bg-palay-900">
          <div className="flex items-center justify-between px-2 py-1"><b className="text-sm">Notifications</b><button className="btn-ghost btn-sm" onClick={() => read()} disabled={!unread}><CheckCheck size={14} /> Mark all read</button></div>
          <div className="max-h-80 overflow-y-auto">
            {!list.length && <p className="p-4 text-center text-sm text-slate-500">You're all caught up.</p>}
            {list.map((n) => (
              <button key={n.id} onClick={() => !n.read && read(n.id)} className={`block w-full rounded-xl px-3 py-2 text-left hover:bg-palay-50 dark:hover:bg-palay-800 ${n.read ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-2 text-sm font-semibold">{!n.read && <span className="h-2 w-2 rounded-full bg-gold-500" />}{n.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{n.body}</p><p className="text-[11px] text-slate-500">{fdt(n.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function GlobalSearch() {
  const { data, role } = useApp(); const nav = useNavigate()
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const ref = useRef()
  useEffect(() => { const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [])
  const base = '/' + role
  const res = useMemo(() => {
    const s = q.trim().toLowerCase(); if (s.length < 2) return []
    const out = []
    ;(data.orders || []).filter((o) => o.orderNo.toLowerCase().includes(s) || o.customer?.name.toLowerCase().includes(s)).slice(0, 4).forEach((o) => out.push({ k: 'Order', t: `${o.orderNo} · ${o.customer?.name}`, to: `${base}/orders?open=${o.id}` }))
    ;(data.customers || []).filter((c) => c.name.toLowerCase().includes(s) || c.city.toLowerCase().includes(s)).slice(0, 3).forEach((c) => out.push({ k: 'Customer', t: `${c.name} · ${c.city}`, to: `/supplier/directory?q=${encodeURIComponent(c.name)}` }))
    ;(data.products || []).filter((p) => (pname(p) + p.sku).toLowerCase().includes(s)).slice(0, 4).forEach((p) => out.push({ k: 'Product', t: `${pname(p)} · ${p.sackKg}kg`, to: `${base}/${role === 'supplier' ? 'inventory' : 'catalog'}?q=${encodeURIComponent(p.variety)}` }))
    return out
  }, [q, data, role])
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-sm" ref={ref}>
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
      <input aria-label="Global search" className="input !pl-9" placeholder="Search orders, customers, products" value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true) }} />
      {open && q.trim().length >= 2 && (
        <div className="absolute z-40 mt-2 w-full min-w-64 rounded-2xl border border-palay-100 bg-white p-1 shadow-xl dark:border-palay-700 dark:bg-palay-900">
          {!res.length && <p className="p-3 text-sm text-slate-500">No matches for "{q}".</p>}
          {res.map((r, i) => <button key={i} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-palay-50 dark:hover:bg-palay-800" onClick={() => { nav(r.to); setOpen(false); setQ('') }}><span className="badge bg-palay-100 text-palay-800 dark:bg-palay-800 dark:text-palay-100">{r.k}</span><span className="truncate">{r.t}</span></button>)}
        </div>
      )}
    </div>
  )
}

function RangeControl() {
  const { range, setRange } = useApp()
  const presets = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['custom', 'Custom']]
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
      <CalendarDays size={16} className="hidden text-slate-500 sm:block" />
      <div className="flex overflow-hidden rounded-xl border border-palay-200 dark:border-palay-700">
        {presets.map(([k, l]) => <button key={k} onClick={() => setRange({ ...range, preset: k, from: range.from || new Date(Date.now() - 29 * 864e5), to: range.to || new Date() })} aria-pressed={range.preset === k} className={`px-2.5 py-1.5 text-xs font-semibold ${range.preset === k ? 'bg-palay-700 text-white dark:bg-gold-400 dark:text-palay-950' : 'hover:bg-palay-50 dark:hover:bg-palay-800'}`}>{l}</button>)}
      </div>
      {range.preset === 'custom' && <>
        <input aria-label="From date" type="date" className="input !w-auto !py-1.5 text-xs" value={ymd(range.from || new Date())} onChange={(e) => e.target.value && setRange({ ...range, from: new Date(e.target.value + 'T00:00') })} />
        <span className="text-xs">to</span>
        <input aria-label="To date" type="date" className="input !w-auto !py-1.5 text-xs" value={ymd(range.to || new Date())} onChange={(e) => e.target.value && setRange({ ...range, to: new Date(e.target.value + 'T00:00') })} />
      </>}
    </div>
  )
}


function Toasts() {
  const { toasts, setToasts } = useApp()
  return <div className="fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" role="status" aria-live="polite">
    {toasts.map((t) => <div key={t.id} className={`rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.type === 'error' ? 'bg-red-600' : 'bg-palay-700'}`} onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>{t.msg}</div>)}
  </div>
}

// One layout component, two visual identities. The supplier panel is a dark-green back-office console;
// the customer panel is a light, warm storefront with a gold top bar.
function Layout({ variant, items, children }) {
  const { user, dark, setDark, logout, loading, data } = useApp()
  const [open, setOpen] = useState(false); const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  const sup = variant === 'supplier'; const base = '/' + variant
  const showRange = sup || loc.pathname === `${base}/dashboard`
  const side = sup ? 'bg-palay-800 text-palay-50' : 'bg-white text-palay-900 border-r border-gold-200 dark:bg-palay-900 dark:text-palay-50 dark:border-palay-700'
  const active = sup ? 'bg-gold-400 text-palay-950' : 'bg-palay-700 text-white dark:bg-gold-400 dark:text-palay-950'
  const idle = sup ? 'hover:bg-palay-700' : 'hover:bg-gold-50 dark:hover:bg-palay-800'
  const Sidebar = (
    <nav aria-label="Main" className={`flex h-full flex-col ${side}`}>
      <div className="flex items-center justify-between px-5 py-5"><div className={`flex items-center gap-2 font-display text-xl font-bold ${sup ? '' : 'text-palay-700 dark:text-gold-300'}`}><Wheat className={sup ? 'text-gold-400' : 'text-gold-500'} /> PalayFlow</div><button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
      <p className={`px-5 pb-2 text-[11px] font-semibold uppercase tracking-widest ${sup ? 'text-palay-300' : 'text-gold-700 dark:text-gold-300'}`}>{sup ? 'Supplier Panel' : 'Store Panel'}</p>
      <ul className="flex-1 space-y-1 overflow-y-auto px-3">
        {items.map(([to, label, Icon]) => (
          <li key={to}><NavLink to={`${base}/${to}`} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? active : idle}`}><Icon size={18} />{label}</NavLink></li>
        ))}
      </ul>
      <div className={`border-t p-4 text-sm ${sup ? 'border-palay-700' : 'border-gold-200 dark:border-palay-700'}`}>
        <p className="truncate font-semibold">{sup ? 'Supplier Admin' : user.customer?.name}</p><p className="truncate text-xs opacity-80">{user.email}</p>
        <button className="btn-ghost btn-sm mt-3 w-full !text-inherit" onClick={() => logout()}><LogOut size={14} /> Log out</button></div>
    </nav>
  )
  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{Sidebar}</aside>
      {open && <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} /><aside className="absolute inset-y-0 left-0 w-72">{Sidebar}</aside></div>}
      <header className={`sticky top-0 z-30 border-b backdrop-blur ${sup ? 'border-palay-100 bg-cream/90 dark:border-palay-800 dark:bg-palay-950/90' : 'border-gold-300 bg-gold-100/90 dark:border-palay-700 dark:bg-palay-900/90'}`}>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:px-6">
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2">
            <Bell_ />
            <button className="btn-ghost !p-2" aria-label="Toggle dark mode" onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="btn-ghost !px-2.5 !py-2" onClick={() => logout()} aria-label="Log out"><LogOut size={16} /><span className="hidden sm:inline">Log out</span></button>
          </div>
          {showRange && <div className="w-full"><RangeControl /></div>}
        </div>
      </header>
      <main className="px-3 py-5 sm:px-6">
        {loading && !data.products ? <div className="space-y-4"><div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-24" />)}</div><Skeleton rows={5} /></div> : children}
      </main>
      <Toasts />
    </div>
  )
}

export function SupplierPanel() {
  return <Layout variant="supplier" items={supNav}><Routes>
    <Route path="dashboard" element={<Dashboard />} /><Route path="orders" element={<Orders />} /><Route path="new-order" element={<NewOrder />} />
    <Route path="inventory" element={<Inventory />} /><Route path="procurement" element={<Procurement />} /><Route path="forecast" element={<Forecast />} />
    <Route path="deliveries" element={<Deliveries />} /><Route path="drivers" element={<Drivers />} /><Route path="proofs" element={<DeliveryProofs />} /><Route path="reports" element={<Reports />} /><Route path="directory" element={<Directory />} />
    <Route path="*" element={<Navigate to="/supplier/dashboard" replace />} />
  </Routes></Layout>
}
export function DriverPanelRoute() { return <DriverPanel /> }
export function CustomerPanel() {
  return <Layout variant="customer" items={cusNav}><Routes>
    <Route path="dashboard" element={<CDashboard />} /><Route path="catalog" element={<Catalog />} /><Route path="order" element={<PlaceOrder />} />
    <Route path="orders" element={<MyOrders />} /><Route path="invoices" element={<Invoices />} /><Route path="account" element={<Account />} />
    <Route path="*" element={<Navigate to="/customer/dashboard" replace />} />
  </Routes></Layout>
}
