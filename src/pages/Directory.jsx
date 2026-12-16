import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Mail, MapPin, Phone, Search } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { peso, fdate, pname } from '../lib'
import { Badge, Modal, PageHead, Table, Empty } from '../ui'

export default function Directory() {
  const { data, refresh, toast } = useApp(); const [sp] = useSearchParams()
  const [tab, setTab] = useState('Customers'); const [q, setQ] = useState(sp.get('q') || ''); const [sel, setSel] = useState(null)
  const cs = (data.customers || []).filter((c) => (c.name + c.city + c.contact).toLowerCase().includes(q.toLowerCase()))
  const ss = (data.suppliers || []).filter((s) => (s.name + s.location + s.contact).toLowerCase().includes(q.toLowerCase()))
  const orders = data.orders || []
  const hist = sel ? (tab === 'Customers' ? orders.filter((o) => o.customerId === sel.id).map((o) => ({ id: o.id, a: o.orderNo, b: fdate(o.createdAt), c: peso(o.total), d: o.status })) : sel.procurements.map((p) => ({ id: p.id, a: p.poNo, b: fdate(p.orderedAt), c: `${p.qty} sacks · ${pname(p.product)}`, d: p.status }))) : []
  const setStatus = async (c) => {
    const status = c.status === 'suspended' ? 'active' : 'suspended'
    if (status === 'suspended' && !window.confirm(`Suspend ${c.name}? They will not be able to log in.`)) return
    try { await api(`/customers/${c.id}/status`, 'PATCH', { status }); toast(`${c.name} is now ${status}.`); setSel({ ...c, status }); refresh() } catch (e) { toast(e.message, 'error') }
  }
  const rows = tab === 'Customers' ? cs : ss
  const owed = (c) => orders.filter((o) => o.customerId === c.id && o.paymentStatus === 'Unpaid' && o.status !== 'Cancelled').reduce((a, o) => a + o.total, 0)
  return (
    <>
      <PageHead title="Customers & Suppliers" sub="Contact details and transaction history." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {['Customers', 'Suppliers'].map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-palay-700 text-white dark:bg-gold-400 dark:text-palay-950' : 'bg-white dark:bg-palay-900'}`}>{t}</button>)}
        <div className="relative ml-auto w-full sm:w-72"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input aria-label="Search directory" className="input !pl-9" placeholder="Search name, city, contact" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {!rows.length ? <div className="card"><Empty title="No matches" /></div> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <button key={r.id} onClick={() => setSel(r)} className="card text-left transition hover:border-gold-400">
              <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{r.name}</h3><span className="flex flex-col items-end gap-1"><Badge t={tab === 'Customers' ? 'green' : r.type === 'Importer' ? 'blue' : 'gold'}>{r.type}</Badge>{tab === 'Customers' && r.status === 'suspended' && <Badge t="red">Suspended</Badge>}</span></div>
              <p className="mt-2 flex items-center gap-2 text-sm"><MapPin size={14} />{tab === 'Customers' ? r.address : r.location}</p>
              <p className="flex items-center gap-2 text-sm"><Phone size={14} />{r.contact} · {r.phone}</p>
              {tab === 'Customers' && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Terms: {r.creditTerms ? r.creditTerms + ' days' : 'Cash'} · Owes {peso(owed(r))}</p>}
            </button>
          ))}
        </div>
      )}
      <Modal side open={!!sel} onClose={() => setSel(null)} title={sel?.name || ''}>
        {sel && <div className="space-y-3 text-sm"><p className="flex items-center gap-2"><MapPin size={14} />{tab === 'Customers' ? sel.address : sel.location}</p><p className="flex items-center gap-2"><Phone size={14} />{sel.contact} · {sel.phone}</p><p className="flex items-center gap-2"><Mail size={14} />{sel.email}</p>
          {tab === 'Customers' && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-palay-50 p-3 dark:bg-palay-800"><span>Account: <Badge t={sel.status === 'suspended' ? 'red' : 'green'}>{sel.status === 'suspended' ? 'Suspended' : 'Active'}</Badge></span>
            <button className={sel.status === 'suspended' ? 'btn-primary btn-sm' : 'btn-danger btn-sm'} onClick={() => setStatus(sel)}>{sel.status === 'suspended' ? 'Reactivate account' : 'Suspend account'}</button></div>}
          <h3 className="pt-2 font-semibold">Transaction history</h3>
          <Table rows={hist} cols={[{ label: 'Ref', k: 'a' }, { label: 'Date', k: 'b' }, { label: 'Detail', k: 'c' }, { label: 'Status', render: (r) => <Badge>{r.d}</Badge> }]} empty={{ title: 'No transactions yet' }} /></div>}
      </Modal>
    </>
  )
}
