import { useState } from 'react'
import { Check, MapPin, Truck } from 'lucide-react'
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
  const trips = (data.trips || []).filter((t) => !st || t.status === st)
  const setStatus = async (t, status) => { try { await api(`/trips/${t.id}/status`, 'PATCH', { status }); toast(`${t.tripNo} is now ${status}.`); refresh() } catch (x) { toast(x.message, 'error') } }
  const advance = async (t) => { try { await api(`/trips/${t.id}/advance`, 'PATCH'); toast(`${t.tripNo} reached the next stop.`); refresh() } catch (x) { toast(x.message, 'error') } }
  return (
    <>
      <PageHead title="Delivery & Trip Tracking" sub={`${trips.length} trips`}><select aria-label="Trip status" className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option>{['Scheduled', 'On the Road', 'Delivered', 'Delayed'].map((s) => <option key={s}>{s}</option>)}</select></PageHead>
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
