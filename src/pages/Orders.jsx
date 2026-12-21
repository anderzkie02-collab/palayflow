import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { peso, pesoD, fdate, fdt, pname, ORDER_FLOW } from '../lib'
import { Badge, Modal, PageHead, Table } from '../ui'
import { Proof } from './Driver'

export default function Orders() {
  const { data, refresh, toast, inRange } = useApp()
  const [sp, setSp] = useSearchParams(); const nav = useNavigate()
  const [q, setQ] = useState(sp.get('q') || ''); const [st, setSt] = useState(''); const [pay, setPay] = useState(''); const [all, setAll] = useState(false)
  const [tripId, setTripId] = useState(''); const [savingTrip, setSavingTrip] = useState(false)
  const openId = Number(sp.get('open')) || null
  const orders = data.orders || []
  const rows = orders.filter((o) => (all || inRange(o.createdAt)) && (!st || o.status === st) && (!pay || o.paymentStatus === pay) && (!q || (o.orderNo + o.customer.name).toLowerCase().includes(q.toLowerCase())))
  const sel = orders.find((o) => o.id === openId)
  useEffect(() => { setTripId(sel?.tripId ? String(sel.tripId) : '') }, [sel?.id, sel?.tripId])
  const act = async (o, status) => {
    try { await api(`/orders/${o.id}/status`, 'PATCH', { status }); toast(`Order ${o.orderNo} marked ${status}.`); await refresh() } catch (e) { toast(e.message, 'error') }
  }
  const markPaid = async (o) => { try { await api(`/orders/${o.id}/payment`, 'PATCH', { paymentStatus: 'Paid' }); toast(`Payment recorded for ${o.orderNo}.`); await refresh() } catch (e) { toast(e.message, 'error') } }
  const assignTrip = async () => {
    if (!sel) return
    setSavingTrip(true)
    try {
      await api(`/orders/${sel.id}/trip`, 'PATCH', { tripId: tripId || null })
      const trip = (data.trips || []).find(t => String(t.id) === tripId)
      toast(trip ? `${sel.orderNo} assigned to ${trip.tripNo}.` : `${sel.orderNo} removed from its delivery trip.`)
      await refresh()
    } catch (e) { toast(e.message, 'error') } finally { setSavingTrip(false) }
  }
  const next = (o) => { const n = ORDER_FLOW[ORDER_FLOW.indexOf(o.status) + 1]; return n === 'Delivered' ? null : n }
  const cols = [
    { label: 'Order No.', render: (o) => <b>{o.orderNo}</b> }, { label: 'Customer', render: (o) => o.customer.name },
    { label: 'Items', render: (o) => `${o.items.length} item${o.items.length > 1 ? 's' : ''} · ${o.items.reduce((a, i) => a + i.qty, 0)} sacks` },
    { label: 'Total', render: (o) => peso(o.total) }, { label: 'Payment', render: (o) => <Badge>{o.paymentStatus}</Badge> },
    { label: 'Status', render: (o) => <Badge>{o.status}</Badge> }, { label: 'Date', render: (o) => fdate(o.createdAt) },
  ]
  return (
    <>
      <PageHead title="Wholesale Orders & Sales" sub={`${rows.length} orders ${all ? '(all dates)' : 'in the selected date range'}`}>
        <button className="btn-primary" onClick={() => nav('/supplier/new-order')}><Plus size={16} /> New order</button>
      </PageHead>
      <div className="card">
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input aria-label="Filter orders" className="input !pl-9" placeholder="Order no. or customer" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select aria-label="Order status" className="input" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option>{[...ORDER_FLOW, 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
          <select aria-label="Payment status" className="input" value={pay} onChange={(e) => setPay(e.target.value)}><option value="">All payments</option><option>Paid</option><option>Unpaid</option></select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Ignore date range</label>
        </div>
        <Table cols={cols} rows={rows} onRow={(o) => setSp({ open: o.id })} empty={{ title: 'No orders match', hint: 'Try a wider date range or clear the filters.' }} />
      </div>
      <Modal side open={!!sel} onClose={() => setSp({})} title={sel ? `Order ${sel.orderNo}` : ''}>
        {sel && <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><Badge>{sel.status}</Badge><Badge>{sel.paymentStatus}</Badge></div>
          <div><p className="font-semibold">{sel.customer.name}</p><p className="text-slate-600 dark:text-slate-400">{sel.customer.address} · {sel.customer.phone}</p></div>
          <dl className="grid grid-cols-2 gap-2"><dt className="text-slate-500">Placed</dt><dd>{fdt(sel.createdAt)}</dd><dt className="text-slate-500">Delivery date</dt><dd>{fdate(sel.deliveryDate)}</dd><dt className="text-slate-500">Payment</dt><dd>{sel.paymentMethod}</dd><dt className="text-slate-500">Trip</dt><dd>{sel.trip?.tripNo || 'Not assigned'}</dd></dl>
          {!['Pending', 'Delivered', 'Cancelled'].includes(sel.status) && <section className="space-y-2 rounded-xl border border-palay-100 p-3 dark:border-palay-800">
            <h3 className="font-semibold">Delivery assignment</h3>
            <label className="block text-sm font-medium">Delivery trip
              <select aria-label="Delivery trip" className="input mt-1" value={tripId} onChange={e => setTripId(e.target.value)}>
                <option value="">Not assigned</option>
                {(data.trips || []).filter(t => t.status !== 'Delivered' || String(t.id) === tripId).map(t => <option key={t.id} value={t.id} disabled={t.status === 'Delivered'}>{t.tripNo} · {t.route}{t.status === 'Delivered' ? ' · completed' : ''}</option>)}
              </select>
            </label>
            <p className="text-xs text-slate-500">The driver can see the order after it is marked Out for Delivery.</p>
            <button type="button" className="btn-primary w-full" disabled={savingTrip || tripId === String(sel.tripId || '')} onClick={assignTrip}>
              {savingTrip ? 'Saving…' : tripId ? (sel.tripId ? 'Save trip assignment' : 'Assign to trip') : 'Remove trip assignment'}
            </button>
          </section>}
          <div className="divide-y divide-palay-100 rounded-xl border border-palay-100 dark:divide-palay-800 dark:border-palay-800">
            {sel.items.map((i) => <div key={i.id} className="flex justify-between gap-2 p-3"><span>{pname(i.product)} <span className="text-slate-500">{i.product.sackKg}kg</span><br /><span className="text-xs text-slate-500">{i.qty} sacks × {pesoD(i.unitPrice)}</span></span><b>{pesoD(i.qty * i.unitPrice)}</b></div>)}
            <div className="space-y-1 p-3"><div className="flex justify-between"><span>Subtotal</span>{pesoD(sel.subtotal)}</div><div className="flex justify-between"><span>Discount</span>-{pesoD(sel.discount)}</div><div className="flex justify-between text-base font-bold"><span>Total</span>{pesoD(sel.total)}</div></div>
          </div>
          {sel.confirmation && <section className="space-y-2 rounded-xl border border-green-200 bg-green-50 p-3"><h3 className="font-semibold">Proof of Delivery</h3><p>Driver {sel.confirmation.driver?.fullName} · received by {sel.confirmation.receivedBy}<br/>{fdt(sel.confirmation.confirmedAt)}</p>{sel.confirmation.paymentCollected&&<p>COD collected {pesoD(sel.confirmation.amountCollected)}</p>}{sel.confirmation.notes&&<p>{sel.confirmation.notes}</p>}<Proof url={sel.confirmation.proofImageUrl}/></section>}
          {sel.notes && <p className="rounded-xl bg-palay-50 p-3 dark:bg-palay-800">Note: {sel.notes}</p>}
          <div className="flex flex-wrap gap-2">
            {sel.status === 'Pending' && <button className="btn-primary" onClick={() => act(sel, 'Confirmed')}>Approve order</button>}
            {sel.status !== 'Pending' && next(sel) && sel.status !== 'Delivered' && <button className="btn-primary" onClick={() => act(sel, next(sel))}>Mark {next(sel)}</button>}
            {!['Delivered', 'Cancelled'].includes(sel.status) && <button className="btn-danger" onClick={() => window.confirm('Cancel this order? Reserved stock returns to inventory.') && act(sel, 'Cancelled')}>Cancel order</button>}
            {sel.paymentStatus === 'Unpaid' && sel.status !== 'Cancelled' && <button className="btn-ghost" onClick={() => markPaid(sel)}>Record payment</button>}
          </div>
        </div>}
      </Modal>
    </>
  )
}
