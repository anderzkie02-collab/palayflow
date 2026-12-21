import { useState } from 'react'
import { Check, MapPin, Plus, Truck, X } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { fdt } from '../lib'
import { Badge, PageHead, Empty } from '../ui'
import { Proof } from './Driver'

export function Timeline({ trip }) {
  const stops = trip.stops.split(',')
  const idx = Math.round((trip.progress / 100) * (stops.length - 1))
  return (
    <div className="relative overflow-x-auto py-2">
      <ol className="flex min-w-max items-start gap-0" aria-label="Route progress">
        {stops.map((s, i) => {
          const done = trip.progress >= 100 || i < idx || (i === idx && trip.progress > 0); const here = i === idx && trip.progress > 0 && trip.progress < 100
          return (
            <li key={s} className="flex w-28 flex-col items-center text-center">
              <div className="flex w-full items-center"><span className={`h-1 flex-1 ${i === 0 ? 'bg-transparent' : done ? 'bg-palay-500' : 'bg-palay-100 dark:bg-palay-800'}`} />
                <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${done ? 'border-palay-600 bg-palay-600 text-white' : 'border-palay-200 bg-white dark:bg-palay-900'} ${here ? 'ring-4 ring-gold-300' : ''}`}>{here ? <Truck size={14} /> : done ? <Check size={14} /> : <MapPin size={14} className="text-slate-400" />}</span>
                <span className={`h-1 flex-1 ${i === stops.length - 1 ? 'bg-transparent' : i < idx || trip.progress >= 100 ? 'bg-palay-500' : 'bg-palay-100 dark:bg-palay-800'}`} /></div>
              <span className="mt-1 text-xs">{s}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default function Deliveries() {
  const { data, refresh, toast } = useApp(); const [st, setSt] = useState('')
  const [showCreate, setShowCreate] = useState(false); const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ route: '', stops: '', departure: '', eta: '', vehicle: '', driverId: '' })
  const trips = (data.trips || []).filter((t) => !st || t.status === st)
  const createTrip = async (e) => {
    e.preventDefault(); setCreating(true)
    try {
      const trip = await api('/trips', 'POST', { ...form, driverId: form.driverId || null })
      await refresh(); setShowCreate(false); setForm({ route: '', stops: '', departure: '', eta: '', vehicle: '', driverId: '' }); toast(`${trip.tripNo} created. Assign orders from Wholesale Orders.`)
    } catch (x) { toast(x.message, 'error') } finally { setCreating(false) }
  }
  const setStatus = async (t, status) => { try { await api(`/trips/${t.id}/status`, 'PATCH', { status }); toast(`${t.tripNo} is now ${status}.`); refresh() } catch (x) { toast(x.message, 'error') } }
  const advance = async (t) => { try { await api(`/trips/${t.id}/advance`, 'PATCH'); toast(`${t.tripNo} reached the next stop.`); refresh() } catch (x) { toast(x.message, 'error') } }
  const field = (key, label, type = 'text', required = true) => <label className="block text-sm font-medium">{label}<input className="input mt-1" type={type} required={required} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>
  return (
    <>
      <PageHead title="Delivery & Trip Tracking" sub={`${trips.length} trips`}>
        <button className="btn-primary" onClick={() => setShowCreate(v => !v)}>{showCreate ? <X size={16} /> : <Plus size={16} />}{showCreate ? 'Close' : 'New trip'}</button>
        <select aria-label="Trip status" className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option>{['Scheduled', 'On the Road', 'Delivered', 'Delayed'].map((s) => <option key={s}>{s}</option>)}</select>
      </PageHead>
      {showCreate && <form className="card mb-4 grid gap-3 sm:grid-cols-2" onSubmit={createTrip}>
        <div className="sm:col-span-2"><h2 className="font-semibold">Create a new delivery trip</h2><p className="text-sm text-slate-500">Use the same route and stops for another delivery. Completed trips stay in history.</p></div>
        {field('route', 'Route', 'text')}
        {field('stops', 'Stops (comma-separated)', 'text')}
        {field('departure', 'Departure', 'datetime-local')}
        {field('eta', 'Estimated arrival', 'datetime-local')}
        {field('vehicle', 'Vehicle', 'text', false)}
        <label className="block text-sm font-medium">Driver (optional)<select className="input mt-1" value={form.driverId} onChange={e => setForm({ ...form, driverId: e.target.value })}><option value="">Assign later from Drivers</option>{(data.drivers || []).filter(d => d.status === 'active').map(d => <option key={d.id} value={d.id}>{d.fullName} · {d.vehiclePlate}</option>)}</select></label>
        <div className="flex gap-2 sm:col-span-2"><button className="btn-primary" disabled={creating}>{creating ? 'Creating…' : 'Create trip'}</button><button type="button" className="btn-ghost" disabled={creating} onClick={() => setShowCreate(false)}>Cancel</button></div>
      </form>}
      {!trips.length && <div className="card"><Empty title="No trips" /></div>}
      <div className="space-y-4">
        {trips.map((t) => (
          <div key={t.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><div className="flex items-center gap-2"><h3 className="font-display text-lg font-bold">{t.tripNo}</h3><Badge>{t.status}</Badge></div><p className="text-sm text-slate-600 dark:text-slate-400">{t.route}</p></div>
              <div className="flex flex-wrap gap-2">
                {t.status === 'Scheduled' && <button className="btn-primary btn-sm" onClick={() => setStatus(t, 'On the Road')}>Depart</button>}
                {['On the Road', 'Delayed'].includes(t.status) && <button className="btn-ghost btn-sm" onClick={() => advance(t)}>Next stop</button>}
                {t.status === 'On the Road' && <button className="btn-ghost btn-sm" onClick={() => setStatus(t, 'Delayed')}>Report delay</button>}
                {t.status === 'Delayed' && <button className="btn-ghost btn-sm" onClick={() => setStatus(t, 'On the Road')}>Resume</button>}
                {['On the Road', 'Delayed'].includes(t.status) && <button className="btn-gold btn-sm" onClick={() => setStatus(t, 'Delivered')}>Mark delivered</button>}
              </div>
            </div>
            <dl className="my-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <div><dt className="text-xs uppercase text-slate-500">Driver</dt><dd>{t.driver}</dd></div><div><dt className="text-xs uppercase text-slate-500">Vehicle</dt><dd>{t.vehicle} · {t.plate}</dd></div>
              <div><dt className="text-xs uppercase text-slate-500">Departure</dt><dd>{fdt(t.departure)}</dd></div><div><dt className="text-xs uppercase text-slate-500">ETA</dt><dd>{fdt(t.eta)}</dd></div>
            </dl>
            <Timeline trip={t} />
            <p className="mt-1 text-sm"><span className="text-xs uppercase text-slate-500">Orders: </span>{t.orders.length ? t.orders.map((o) => `${o.orderNo} (${o.customer?.name})`).join(', ') : 'None assigned'}</p>
            {t.orders.filter(o=>o.confirmation).map(o=><section key={o.id} className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm"><h4 className="font-semibold">Proof of Delivery · {o.orderNo}</h4><p>Driver {o.confirmation.driver?.fullName || t.driver} · received by {o.confirmation.receivedBy} · {fdt(o.confirmation.confirmedAt)}</p>{o.confirmation.paymentCollected&&<p>COD collected {Number(o.confirmation.amountCollected).toLocaleString('en-PH',{style:'currency',currency:'PHP'})}</p>}{o.confirmation.notes&&<p>{o.confirmation.notes}</p>}<Proof url={o.confirmation.proofImageUrl}/></section>)}
          </div>
        ))}
      </div>
    </>
  )
}
