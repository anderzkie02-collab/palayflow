import { useEffect, useState } from 'react'
import { api } from '../api'
import { useApp } from '../store'
import { PageHead, Empty } from '../ui'
import { Proof } from './Driver'

const EMPTY_DRIVER = { fullName: '', mobile: '', vehiclePlate: '', email: '', password: '' }

export function Drivers() {
  const { data, refresh, toast } = useApp()
  const [drivers, setDrivers] = useState([])
  const [form, setForm] = useState(EMPTY_DRIVER)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editDriver, setEditDriver] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [passwordDriver, setPasswordDriver] = useState(null)
  const [newPassword, setNewPassword] = useState('')

  const loadDrivers = async () => setDrivers(await api('/drivers'))
  useEffect(() => { loadDrivers().catch(e => toast(e.message, 'error')) }, [data.trips])

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api('/drivers', 'POST', form)
      setForm(EMPTY_DRIVER)
      await refresh()
      await loadDrivers()
      toast('Driver account created.')
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  const update = async (d, patch) => {
    try {
      await api(`/drivers/${d.id}`, 'PATCH', patch)
      await loadDrivers()
      toast('Driver updated.')
    } catch (e) { toast(e.message, 'error') }
  }

  const saveDetails = async (e) => {
    e.preventDefault()
    if (!editDriver) return
    setSaving(true)
    try {
      await api(`/drivers/${editDriver.id}`, 'PATCH', editForm)
      await loadDrivers()
      setEditDriver(null)
      toast('Driver details saved.')
    } catch (e) { toast(e.message, 'error') } finally { setSaving(false) }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (!passwordDriver || newPassword.length < 8) return
    setSaving(true)
    try {
      await api(`/drivers/${passwordDriver.id}`, 'PATCH', { password: newPassword })
      const name = passwordDriver.fullName
      setPasswordDriver(null)
      setNewPassword('')
      toast(`Password reset for ${name}.`)
    } catch (e) { toast(e.message, 'error') } finally { setSaving(false) }
  }

  const assign = async (trip, driverId) => {
    try {
      await api(`/trips/${trip.id}/driver`, 'PATCH', { driverId })
      await refresh()
      toast('Trip assignment saved.')
    } catch (e) { toast(e.message, 'error') }
  }

  return <>
    <PageHead title="Drivers" sub="Create driver accounts and assign active drivers to trips." />
    <form className="card mb-4 grid gap-3 sm:grid-cols-2" onSubmit={add}>
      <h2 className="font-semibold sm:col-span-2">Add driver</h2>
      {[
        ['fullName', 'Full name'], ['mobile', 'Mobile number'], ['vehiclePlate', 'Vehicle plate'],
        ['email', 'Email'], ['password', 'Temporary password'],
      ].map(([key, label]) => <label key={key} className="text-sm font-medium">{label}
        <input className="input mt-1" required value={form[key]} type={key === 'password' ? 'password' : 'text'} onChange={e => setForm({ ...form, [key]: e.target.value })} />
      </label>)}
      <button disabled={busy} className="btn-primary sm:col-span-2">{busy ? 'Saving…' : 'Create driver'}</button>
    </form>

    <section className="card">
      <h2 className="mb-3 font-semibold">Driver accounts</h2>
      {!drivers.length ? <Empty title="No drivers yet" /> : <div className="space-y-3">{drivers.map(d => <article key={d.id} className="rounded-xl border border-palay-100 p-3 dark:border-palay-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><b>{d.fullName}</b><p className="text-sm text-slate-500">{d.user.email} · {d.mobile} · {d.vehiclePlate}</p></div>
          <div className="flex flex-wrap gap-2">
            <select aria-label={`${d.fullName} status`} className="input !w-auto" value={d.status} onChange={e => update(d, { status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select>
            <button type="button" className="btn-ghost btn-sm" onClick={() => { setEditDriver(d); setEditForm({ fullName: d.fullName, mobile: d.mobile, vehiclePlate: d.vehiclePlate, email: d.user.email }) }}>Edit details</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => { setPasswordDriver(d); setNewPassword('') }}>Reset password</button>
          </div>
        </div>
      </article>)}</div>}
    </section>

    <section className="card mt-4">
      <h2 className="mb-3 font-semibold">Assign drivers to delivery trips</h2>
      <div className="space-y-3">{(data.trips || []).map(t => <label key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-palay-100 p-3 dark:border-palay-800">
        <span><b>{t.tripNo}</b><small className="block text-slate-500">{t.route}</small></span>
        <select className="input !w-auto" aria-label={`Driver for ${t.tripNo}`} value={t.driverId || ''} onChange={e => assign(t, e.target.value)}><option value="">Unassigned</option>{drivers.filter(d => d.status === 'active').map(d => <option key={d.id} value={d.id}>{d.fullName} · {d.vehiclePlate}</option>)}</select>
      </label>)}</div>
    </section>

    {(editDriver || passwordDriver) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <section className="card w-full max-w-lg space-y-4" role="dialog" aria-modal="true" aria-labelledby="driver-dialog-title">
        <h2 id="driver-dialog-title" className="font-display text-xl font-bold">{editDriver ? 'Edit driver details' : `Reset password · ${passwordDriver?.fullName}`}</h2>
        {editDriver ? <form className="space-y-3" onSubmit={saveDetails}>
          {[
            ['fullName', 'Full name', 'text'], ['mobile', 'Mobile number', 'tel'],
            ['vehiclePlate', 'Vehicle plate', 'text'], ['email', 'Email', 'email'],
          ].map(([key, label, type]) => <label key={key} className="block text-sm font-medium">{label}
            <input className="input mt-1" type={type} autoComplete={key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'off'} required value={editForm[key] || ''} onChange={e => setEditForm({ ...editForm, [key]: e.target.value })} />
          </label>)}
          <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" disabled={saving} onClick={() => setEditDriver(null)}>Cancel</button><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save details'}</button></div>
        </form> : <form className="space-y-3" onSubmit={savePassword}>
          <label className="block text-sm font-medium">New temporary password
            <input className="input mt-1" type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e => setNewPassword(e.target.value)} />
          </label>
          <p className="text-xs text-slate-500">At least 8 characters. The driver must use this password next time they sign in.</p>
          <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" disabled={saving} onClick={() => setPasswordDriver(null)}>Cancel</button><button className="btn-primary" disabled={saving || newPassword.length < 8}>{saving ? 'Saving…' : 'Reset password'}</button></div>
        </form>}
      </section>
    </div>}
  </>
}

export function DeliveryProofs() {
  const { data, toast } = useApp()
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [driverId, setDriverId] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [payment, setPayment] = useState('')
  useEffect(() => {
    const p = new URLSearchParams({ q, from, to, driverId, customerId, paymentMethod: payment })
    api(`/delivery-proofs?${p}`).then(setRows).catch(e => toast(e.message, 'error'))
  }, [q, from, to, driverId, customerId, payment])
  return <>
    <PageHead title="Delivery Proofs" sub={`${rows.length} confirmed deliveries`} />
    <div className="card mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
      <input className="input" aria-label="Search order or store" placeholder="Order number or store" value={q} onChange={e => setQ(e.target.value)} />
      <input className="input" type="date" aria-label="From" value={from} onChange={e => setFrom(e.target.value)} />
      <input className="input" type="date" aria-label="To" value={to} onChange={e => setTo(e.target.value)} />
      <select className="input" value={driverId} onChange={e => setDriverId(e.target.value)}><option value="">All drivers</option>{(data.drivers || []).map(d => <option key={d.id} value={d.id}>{d.fullName}</option>)}</select>
      <select className="input" value={customerId} onChange={e => setCustomerId(e.target.value)}><option value="">All customers</option>{(data.customers || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select className="input" value={payment} onChange={e => setPayment(e.target.value)}><option value="">All payment types</option><option value="COD">COD</option><option value="non-COD">Not COD</option></select>
    </div>
    {!rows.length ? <div className="card"><Empty title="No delivery proofs match" /></div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map(r => <article key={r.id} className="card space-y-2">
      <h2 className="font-semibold">{r.order.orderNo} · {r.order.customer.name}</h2>
      <p className="text-sm">Driver: {r.driver.fullName}<br />Received by: {r.receivedBy}<br />{new Date(r.confirmedAt).toLocaleString()}</p>
      <Proof url={r.proofImageUrl} />
      {r.paymentCollected && <b>COD collected {Number(r.amountCollected).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' })}</b>}
      {r.notes && <p className="text-sm">{r.notes}</p>}
      <button type="button" className="btn-ghost btn-sm" onClick={async () => {
        const receivedBy = window.prompt('Correct received-by name:', r.receivedBy)
        if (receivedBy === null) return
        const notes = window.prompt('Correct delivery notes:', r.notes || '')
        if (notes === null) return
        const amountCollected = r.paymentCollected ? window.prompt('Correct COD amount collected:', String(r.amountCollected)) : undefined
        if (r.paymentCollected && amountCollected === null) return
        try {
          await api(`/delivery-proofs/${r.id}`, 'PATCH', { receivedBy, notes, ...(r.paymentCollected ? { amountCollected } : {}) })
          const p = new URLSearchParams({ q, from, to, driverId, customerId, paymentMethod: payment })
          setRows(await api(`/delivery-proofs?${p}`))
          toast('Delivery details corrected and recorded.')
        } catch (e) { toast(e.message, 'error') }
      }}>Correct details</button>
    </article>)}</div>}
  </>
}
