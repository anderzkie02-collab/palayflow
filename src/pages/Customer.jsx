import { useState, useSyncExternalStore } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Download, Minus, Plus, RefreshCcw, Search, Trash2 } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { peso, pesoD, fdate, fdt, pname, ORDER_FLOW, ymd, download, stockLevel } from '../lib'
import { Badge, Empty, Field, Kpi, PageHead, Table } from '../ui'
import { Wallet, ShoppingBag, Clock } from 'lucide-react'
import { Timeline } from './Deliveries'
import { Proof } from './Driver'

// tiny persisted cart
let cart = JSON.parse(localStorage.getItem('pf_cart') || '{}'); const subs = new Set()
const setCart = (c) => { cart = c; localStorage.setItem('pf_cart', JSON.stringify(c)); subs.forEach((f) => f()) }
const useCart = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => cart)
window.addEventListener('pf-logout', () => setCart({}))
const addToCart = (id, n = 1) => setCart({ ...cart, [id]: (cart[id] || 0) + n })

export function CDashboard() {
  const { data, toast, user } = useApp(); const nav = useNavigate(); const c = useCart()
  const orders = data.orders || []
  const owed = orders.filter((o) => o.paymentStatus === 'Unpaid' && o.status !== 'Cancelled').reduce((a, o) => a + o.total, 0)
  const active = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status))
  const reorder = (o) => { const n = {}; o.items.forEach((i) => (n[i.productId] = i.qty)); setCart(n); toast(`Items from ${o.orderNo} added to your order.`); nav('/customer/order') }
  return (
    <>
      <PageHead title={`Kumusta, ${user.customer?.contact || user.name}`} sub="Your recent orders, balance and deliveries." />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi icon={Wallet} label="Outstanding balance" value={peso(owed)} warn={owed > 0} /><Kpi icon={ShoppingBag} label="Active orders" value={active.length} /><Kpi icon={Clock} label="Next ETA" value={active.find((o) => o.trip)?.trip ? fdt(active.find((o) => o.trip).trip.eta) : 'None'} />
      </div>
      {!orders.length && <div className="card mt-4 flex flex-col items-center gap-3 py-10 text-center"><ShoppingBag size={36} className="text-gold-500" /><h3 className="font-display text-xl font-bold">Welcome to PalayFlow</h3><p className="max-w-md text-sm text-slate-600 dark:text-slate-400">You have no orders yet. Browse the Product Catalog and place your first wholesale order.</p><button className="btn-primary" onClick={() => nav('/customer/catalog')}>Browse the Product Catalog</button></div>}
      <div className="card mt-4"><h3 className="mb-3 font-semibold">Recent orders</h3>
        <Table rows={orders.slice(0, 6)} empty={{ title: 'No orders yet', hint: 'Browse the catalog to place your first order.' }} cols={[{ label: 'Order', render: (o) => <b>{o.orderNo}</b> }, { label: 'Date', render: (o) => fdate(o.createdAt) }, { label: 'Total', render: (o) => peso(o.total) }, { label: 'Status', render: (o) => <Badge>{o.status}</Badge> }, { label: '', render: (o) => <button className="btn-gold btn-sm" onClick={() => reorder(o)}><RefreshCcw size={14} /> Reorder</button> }]} />
      </div>
    </>
  )
}

export function Catalog() {
  const { data, toast } = useApp(); const [sp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') || ''); const [brand, setBrand] = useState(''); const [origin, setOrigin] = useState(''); const [sort, setSort] = useState('name')
  const products = data.products || []; const brands = [...new Set(products.map((p) => p.brand))]
  const rows = products.filter((p) => (!q || (pname(p) + p.sku).toLowerCase().includes(q.toLowerCase())) && (!brand || p.brand === brand) && (!origin || p.origin === origin)).sort((a, b) => (sort === 'price' ? a.price - b.price : pname(a).localeCompare(pname(b))))
  return (
    <>
      <PageHead title="Product Catalog" sub="Prices are per sack." />
      <div className="card mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input aria-label="Search catalog" className="input !pl-9" placeholder="Search rice" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Brand" className="input" value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">All brands</option>{brands.map((b) => <option key={b}>{b}</option>)}</select>
        <select aria-label="Origin" className="input" value={origin} onChange={(e) => setOrigin(e.target.value)}><option value="">Local & imported</option><option>Local</option><option>Imported</option></select>
        <select aria-label="Sort" className="input" value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">Sort by name</option><option value="price">Sort by price</option></select>
      </div>
      {!rows.length ? <div className="card"><Empty title="No rice matches your filters" /></div> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => { const lv = stockLevel(p); return (
            <div key={p.id} className="card flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2"><div><p className="text-xs font-semibold uppercase text-gold-700 dark:text-gold-300">{p.brand}</p><h3 className="font-display text-lg font-bold">{p.variety}</h3></div><Badge>{p.origin}</Badge></div>
              <p className="text-sm text-slate-600 dark:text-slate-400">{p.sackKg} kg sack · {p.sku}</p>
              <div className="flex items-end justify-between"><p className="text-2xl font-bold text-palay-700 dark:text-gold-300">{peso(p.price)}<span className="text-xs font-normal text-slate-500"> /sack</span></p>
                <Badge t={p.stock <= 0 ? 'red' : lv === 'In Stock' ? 'green' : 'gold'}>{p.stock <= 0 ? 'Out of stock' : lv === 'In Stock' ? 'In stock' : `Only ${p.stock} left`}</Badge></div>
              <button className="btn-primary mt-auto" disabled={p.stock <= 0} onClick={() => { addToCart(p.id); toast(`${pname(p)} added to your order.`) }}><Plus size={16} /> Add to order</button>
            </div>) })}
        </div>
      )}
    </>
  )
}

export function PlaceOrder() {
  const { data, toast, refresh } = useApp(); const nav = useNavigate(); const c = useCart()
  const products = data.products || []
  const [date, setDate] = useState(''); const [pay, setPay] = useState('Cash on Delivery'); const [notes, setNotes] = useState(''); const [errs, setErrs] = useState({}); const [review, setReview] = useState(false); const [busy, setBusy] = useState(false); const [add, setAdd] = useState('')
  const lines = Object.entries(c).map(([id, qty]) => ({ p: products.find((x) => x.id === Number(id)), qty })).filter((l) => l.p)
  const total = lines.reduce((a, l) => a + l.p.price * l.qty, 0)
  const set = (id, qty) => { const n = { ...cart }; if (qty <= 0) delete n[id]; else n[id] = qty; setCart(n) }
  const over = lines.filter((l) => l.qty > l.p.stock)
  const min = ymd(new Date(Date.now() + 864e5))
  const validate = () => { const er = {}; if (!lines.length) er.cart = 'Your order is empty. Add rice from the catalog.'; if (over.length) er.cart = `Not enough stock for ${over.map((l) => pname(l.p)).join(', ')}.`; if (!date) er.date = 'Choose a delivery date.'; else if (date < min) er.date = 'Delivery date must be tomorrow or later.'; setErrs(er); return !Object.keys(er).length }
  const submit = async () => {
    setBusy(true)
    try { const o = await api('/orders', 'POST', { items: lines.map((l) => ({ productId: l.p.id, qty: l.qty })), paymentMethod: pay, deliveryDate: date, notes }); setCart({}); toast(`Order ${o.orderNo} placed. The supplier will confirm shortly.`); await refresh(); nav('/customer/orders') } catch (x) { toast(x.message, 'error'); setReview(false) } finally { setBusy(false) }
  }
  return (
    <>
      <PageHead title="Place Order" sub="Wholesale order by the sack." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card space-y-3"><h3 className="font-semibold">Your order</h3>
            <div className="flex gap-2"><select aria-label="Add product" className="input" value={add} onChange={(e) => setAdd(e.target.value)}><option value="">Add rice…</option>{products.filter((p) => p.stock > 0).map((p) => <option key={p.id} value={p.id}>{pname(p)} · {p.sackKg}kg · {peso(p.price)}</option>)}</select><button className="btn-ghost" disabled={!add} onClick={() => { addToCart(Number(add)); setAdd('') }}>Add</button></div>
            {!lines.length && <Empty title="Your order is empty" hint="Add rice above or from the catalog." />}
            {lines.map(({ p, qty }) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-palay-100 p-3 dark:border-palay-800">
                <div className="min-w-0"><p className="font-semibold">{pname(p)} <span className="text-xs font-normal text-slate-500">{p.sackKg}kg</span></p><p className="text-xs text-slate-600 dark:text-slate-400">{pesoD(p.price)}/sack {qty > p.stock && <span className="font-semibold text-red-600"> · only {p.stock} available</span>}</p></div>
                <div className="flex items-center gap-2"><button className="btn-ghost btn-sm" aria-label="Fewer" onClick={() => set(p.id, qty - 1)}><Minus size={14} /></button><input aria-label={`Sacks of ${pname(p)}`} type="number" min="1" className="input !w-16 text-center" value={qty} onChange={(e) => set(p.id, Math.floor(Number(e.target.value)))} /><button className="btn-ghost btn-sm" aria-label="More" onClick={() => set(p.id, qty + 1)}><Plus size={14} /></button><b className="w-24 text-right text-sm">{pesoD(p.price * qty)}</b><button className="btn-ghost btn-sm" aria-label="Remove" onClick={() => set(p.id, 0)}><Trash2 size={14} /></button></div>
              </div>
            ))}
            {errs.cart && <p className="err" role="alert">{errs.cart}</p>}
          </div>
          <div className="card grid gap-3 sm:grid-cols-2">
            <Field label="Delivery date" error={errs.date}><input type="date" min={min} className="input" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Payment method"><select className="input" value={pay} onChange={(e) => setPay(e.target.value)}>{['Cash on Delivery', 'Bank Transfer', 'GCash', 'Credit Terms'].map((m) => <option key={m}>{m}</option>)}</select></Field>
            <div className="sm:col-span-2"><Field label="Delivery notes (optional)"><textarea className="input" rows="2" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
          </div>
        </div>
        <aside className="card h-fit space-y-2 lg:sticky lg:top-28"><h3 className="font-semibold">Summary</h3>
          {lines.map(({ p, qty }) => <div key={p.id} className="flex justify-between text-sm"><span>{qty} × {p.variety}</span>{pesoD(p.price * qty)}</div>)}
          <div className="flex justify-between border-t border-palay-100 pt-2 text-lg font-bold dark:border-palay-800"><span>Total</span>{pesoD(total)}</div>
          <p className="text-xs text-slate-500">{lines.reduce((a, l) => a + l.qty, 0)} sacks · {lines.reduce((a, l) => a + l.qty * l.p.sackKg, 0)} kg · {pay}{date ? ` · delivery ${fdate(date)}` : ''}</p>
          {!review ? <button className="btn-primary w-full" onClick={() => validate() && setReview(true)}>Review order</button> : <div className="space-y-2 rounded-xl bg-gold-50 p-3 text-sm dark:bg-palay-800"><p>Please confirm: <b>{pesoD(total)}</b> via <b>{pay}</b>, delivery on <b>{fdate(date)}</b>.</p><div className="flex gap-2"><button className="btn-primary flex-1" disabled={busy} onClick={submit}>{busy ? 'Placing…' : 'Confirm & place'}</button><button className="btn-ghost" onClick={() => setReview(false)}>Edit</button></div></div>}
        </aside>
      </div>
    </>
  )
}

export function MyOrders() {
  const { data } = useApp(); const [sp, setSp] = useSearchParams(); const [st, setSt] = useState('')
  const trips = data.trips || []
  const orders = (data.orders || []).filter((o) => !st || o.status === st)
  const openId = Number(sp.get('open')) || orders[0]?.id
  const o = orders.find((x) => x.id === openId) || orders[0]
  const idx = o ? ORDER_FLOW.indexOf(o.status) : 0
  const trip = o?.trip && trips.find((t) => t.id === o.trip.id)
  return (
    <>
      <PageHead title="My Orders & Delivery Tracking"><select aria-label="Status filter" className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option>{[...ORDER_FLOW, 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select></PageHead>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card lg:col-span-3"><Table rows={orders} onRow={(x) => setSp({ open: x.id })} empty={{ title: 'No orders found' }} cols={[{ label: 'Order', render: (x) => <b>{x.orderNo}</b> }, { label: 'Date', render: (x) => fdate(x.createdAt) }, { label: 'Total', render: (x) => peso(x.total) }, { label: 'Status', render: (x) => <Badge>{x.status}</Badge> }]} /></div>
        {o && <div className="card lg:col-span-2"><h3 className="font-display text-lg font-bold">{o.orderNo}</h3>
          {o.status === 'Cancelled' ? <p className="my-3"><Badge>Cancelled</Badge></p> : (
            <ol className="my-4 space-y-3" aria-label="Order status timeline">{['Placed', ...ORDER_FLOW.slice(1)].map((s, i) => { const done = i <= idx; return <li key={s} className="flex items-center gap-3"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${done ? 'bg-palay-600 text-white' : 'bg-palay-100 text-slate-500 dark:bg-palay-800'} ${i === idx ? 'ring-4 ring-gold-300' : ''}`}>{done ? <Check size={14} /> : i + 1}</span><span className={done ? 'font-semibold' : 'text-slate-500'}>{s}</span></li> })}</ol>)}
          <div className="space-y-1 text-sm">{o.items.map((i) => <div key={i.id} className="flex justify-between"><span>{i.qty} × {pname(i.product)}</span>{peso(i.qty * i.unitPrice)}</div>)}<p className="pt-1 text-slate-600 dark:text-slate-400">Delivery date: {fdate(o.deliveryDate)} · {o.paymentMethod}</p></div>
          {o.confirmation && <section className="mt-4 space-y-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm"><h4 className="font-semibold text-green-900">Delivered · {fdt(o.confirmation.confirmedAt)}</h4><p>Received by {o.confirmation.receivedBy}</p>{o.paymentMethod === 'Cash on Delivery' && <p>Cash on Delivery · Paid on {fdate(o.confirmation.confirmedAt)}</p>}<Proof url={o.confirmation.proofImageUrl} /></section>}
          {trip ? <div className="mt-3 rounded-xl bg-palay-50 p-3 text-sm dark:bg-palay-800"><p className="font-semibold">{trip.tripNo} · <Badge>{trip.status}</Badge></p><p>Driver {trip.driver} · {trip.plate}</p><p>ETA {fdt(trip.eta)}</p><Timeline trip={trip} /></div> : !['Delivered', 'Cancelled'].includes(o.status) && <p className="mt-3 text-sm text-slate-500">A delivery trip and ETA will appear once your order is dispatched.</p>}
        </div>}
      </div>
    </>
  )
}

export function Invoices() {
  const { data, toast } = useApp()
  const inv = (data.orders || []).filter((o) => o.status !== 'Cancelled')
  const receipt = (o) => {
    const txt = ['PALAYFLOW RICE SUPPLY', `Receipt for ${o.orderNo}`, `Date: ${fdate(o.createdAt)}`, '', ...o.items.map((i) => `${i.qty} x ${pname(i.product)} @ ${pesoD(i.unitPrice)} = ${pesoD(i.qty * i.unitPrice)}`), '', `Discount: ${pesoD(o.discount)}`, `TOTAL: ${pesoD(o.total)}`, `Status: ${o.paymentStatus}`].join('\n')
    download(`receipt-${o.orderNo}.txt`, txt, 'text/plain'); toast(`Receipt for ${o.orderNo} downloaded (simulated).`)
  }
  return (
    <>
      <PageHead title="Invoices & Payments" sub={`${inv.filter((o) => o.paymentStatus === 'Unpaid').length} unpaid`} />
      <div className="card"><Table rows={inv} empty={{ title: 'No invoices yet' }} cols={[{ label: 'Invoice', render: (o) => <b>INV-{o.orderNo.slice(3)}</b> }, { label: 'Order', k: 'orderNo' }, { label: 'Date', render: (o) => fdate(o.createdAt) }, { label: 'Method', k: 'paymentMethod' }, { label: 'Amount', render: (o) => pesoD(o.total) }, { label: 'Status', render: (o) => <Badge>{o.paymentStatus}</Badge> }, { label: '', render: (o) => <button className="btn-ghost btn-sm" onClick={() => receipt(o)}><Download size={14} /> Receipt</button> }]} /></div>
    </>
  )
}

export function Account() {
  const { data, user, refresh, toast } = useApp()
  const base = user.customer || {}
  const [f, setF] = useState({ name: base.name || '', contact: base.contact || '', phone: base.phone || '', address: base.address || '', city: base.city || '' }); const [errs, setErrs] = useState({})
  const nots = data.notifications || []
  const save = async (e) => {
    e.preventDefault(); const er = {}
    if (!f.name.trim()) er.name = 'Required.'; if (!f.contact.trim()) er.contact = 'Required.'; if (!/^[0-9 +()-]{7,}$/.test(f.phone)) er.phone = 'Enter a valid phone number.'
    setErrs(er); if (Object.keys(er).length) return
    try { await api('/profile', 'PATCH', f); toast('Store settings saved.') } catch (x) { toast(x.message, 'error') }
  }
  const read = async (id) => { await api('/notifications/read', 'POST', id ? { id } : {}); refresh() }
  return (
    <>
      <PageHead title="Notifications & Store Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Notifications</h3><button className="btn-ghost btn-sm" onClick={() => read()}>Mark all read</button></div>
          {!nots.length ? <Empty title="No notifications" /> : <ul className="space-y-2">{nots.map((n) => <li key={n.id} className={`rounded-xl border border-palay-100 p-3 text-sm dark:border-palay-800 ${n.read ? 'opacity-60' : ''}`}><div className="flex justify-between gap-2"><b>{n.title}</b>{!n.read && <button className="text-xs underline" onClick={() => read(n.id)}>Mark read</button>}</div><p>{n.body}</p><p className="text-xs text-slate-500">{fdt(n.createdAt)}</p></li>)}</ul>}
        </div>
        <form className="card grid gap-3" onSubmit={save} noValidate><h3 className="font-semibold">Store profile</h3>
          <Field label="Store name" error={errs.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Contact person" error={errs.contact}><input className="input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></Field>
          <Field label="Phone" error={errs.phone}><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Delivery address"><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="City"><input className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
          <button className="btn-primary">Save settings</button></form>
      </div>
    </>
  )
}
