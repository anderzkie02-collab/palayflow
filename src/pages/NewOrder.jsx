import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { pesoD, pname } from '../lib'
import { Badge, Field, PageHead } from '../ui'

export function availability(p, qty, reservedElsewhere = 0) {
  const left = p.stock - reservedElsewhere - qty
  if (qty > p.stock - reservedElsewhere) return 'Insufficient'
  return left <= p.reorderLevel ? 'Low' : 'In Stock'
}

export default function NewOrder() {
  const { data, toast, refresh } = useApp(); const nav = useNavigate()
  const products = data.products || []; const customers = data.customers || []
  const [cid, setCid] = useState(''); const [lines, setLines] = useState([{ brand: '', pid: '', qty: 1 }]); const [pct, setPct] = useState(0)
  const [pay, setPay] = useState('Cash on Delivery'); const [date, setDate] = useState(''); const [notes, setNotes] = useState('')
  const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false)
  const brands = [...new Set(products.map((p) => p.brand))]
  const upd = (i, patch) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  const prod = (l) => products.find((p) => p.id === Number(l.pid))
  const subtotal = lines.reduce((a, l) => a + (prod(l) ? prod(l).price * (Number(l.qty) || 0) : 0), 0)
  const discount = Math.round(subtotal * (pct / 100))
  const insufficient = lines.some((l, i) => { const p = prod(l); if (!p) return false; const prior = lines.slice(0, i).filter((x) => x.pid === l.pid).reduce((a, x) => a + Number(x.qty || 0), 0); return (Number(l.qty) || 0) > p.stock - prior })

  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (!cid) er.cid = 'Choose a customer.'
    lines.forEach((l, i) => { if (!l.pid) er['p' + i] = 'Select a product.'; if (!(Number(l.qty) >= 1) || !Number.isInteger(Number(l.qty))) er['q' + i] = 'Whole sacks, at least 1.' })
    if (!date) er.date = 'Pick a delivery date.'
    if (insufficient) er.stock = 'One or more items exceed available stock. Reduce the quantity or order from procurement first.'
    setErrs(er); if (Object.keys(er).length) return
    setBusy(true)
    try {
      const o = await api('/orders', 'POST', { customerId: Number(cid), items: lines.map((l) => ({ productId: Number(l.pid), qty: Number(l.qty) })), discountPct: pct, paymentMethod: pay, deliveryDate: date, notes })
      toast(`Order ${o.orderNo} created. Inventory updated.`); await refresh(); nav(`/supplier/orders?open=${o.id}`)
    } catch (x) { toast(x.message, 'error') } finally { setBusy(false) }
  }
  return (
    <>
      <PageHead title="New Wholesale Order" sub="Stock is checked live against the warehouse and deducted when you save." />
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-3" noValidate>
        <div className="space-y-4 lg:col-span-2">
          <div className="card grid gap-3 sm:grid-cols-2">
            <Field label="Customer" error={errs.cid}><select className="input" value={cid} onChange={(e) => setCid(e.target.value)}><option value="">Select retail customer…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.city}</option>)}</select></Field>
            <Field label="Delivery date" error={errs.date}><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Payment method"><select className="input" value={pay} onChange={(e) => setPay(e.target.value)}>{['Cash on Delivery', 'Bank Transfer', 'GCash', 'Credit Terms'].map((m) => <option key={m}>{m}</option>)}</select></Field>
            <Field label="Discount (%)"><input type="number" min="0" max="20" className="input" value={pct} onChange={(e) => setPct(Math.min(20, Math.max(0, Number(e.target.value))))} /></Field>
          </div>
          <div className="card space-y-3">
            <h3 className="font-semibold">Line items</h3>
            {lines.map((l, i) => {
              const p = prod(l); const q = Number(l.qty) || 0
              const prior = lines.slice(0, i).filter((x) => x.pid === l.pid).reduce((a, x) => a + Number(x.qty || 0), 0)
              return (
                <div key={i} className="rounded-xl border border-palay-100 p-3 dark:border-palay-800">
                  <div className="grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-3"><Field label="Brand"><select className="input" value={l.brand} onChange={(e) => upd(i, { brand: e.target.value, pid: '' })}><option value="">All</option>{brands.map((b) => <option key={b}>{b}</option>)}</select></Field></div>
                    <div className="sm:col-span-5"><Field label="Variety" error={errs['p' + i]}><select className="input" value={l.pid} onChange={(e) => upd(i, { pid: e.target.value })}><option value="">Select…</option>{products.filter((x) => !l.brand || x.brand === l.brand).map((x) => <option key={x.id} value={x.id}>{pname(x)} · {x.sackKg}kg</option>)}</select></Field></div>
                    <div className="sm:col-span-3"><Field label="Sacks" error={errs['q' + i]}><input type="number" min="1" className="input" value={l.qty} onChange={(e) => upd(i, { qty: e.target.value })} /></Field></div>
                    <div className="flex items-end sm:col-span-1"><button type="button" className="btn-ghost w-full" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 size={16} /></button></div>
                  </div>
                  {p && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><Badge>{availability(p, q, prior)}</Badge><span className="text-slate-600 dark:text-slate-400">{p.stock - prior} sacks available · {pesoD(p.price)}/sack · line {pesoD(p.price * q)}</span></div>}
                </div>
              )
            })}
            <button type="button" className="btn-ghost" onClick={() => setLines([...lines, { brand: '', pid: '', qty: 1 }])}><Plus size={16} /> Add item</button>
            {errs.stock && <p className="err" role="alert">{errs.stock}</p>}
          </div>
          <div className="card"><Field label="Notes (optional)"><textarea className="input" rows="2" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
        </div>
        <aside className="card h-fit space-y-2 lg:sticky lg:top-28">
          <h3 className="font-semibold">Summary</h3>
          <div className="flex justify-between text-sm"><span>Subtotal</span>{pesoD(subtotal)}</div>
          <div className="flex justify-between text-sm"><span>Discount ({pct}%)</span>-{pesoD(discount)}</div>
          <div className="flex justify-between border-t border-palay-100 pt-2 text-lg font-bold dark:border-palay-800"><span>Total</span>{pesoD(subtotal - discount)}</div>
          {insufficient && <p className="rounded-xl bg-red-50 p-2 text-xs font-medium text-red-700 dark:bg-red-900/30 dark:text-red-200">Insufficient stock: the order can't be saved until quantities are within what's available.</p>}
          <button className="btn-primary w-full" disabled={busy || insufficient}>{busy ? 'Saving…' : 'Create order'}</button>
        </aside>
      </form>
    </>
  )
}
