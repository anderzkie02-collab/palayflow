import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { peso, fdate, pname, ymd } from '../lib'
import { Badge, Field, Modal, PageHead, Table } from '../ui'

export default function Procurement() {
  const { data, refresh, toast, inRange } = useApp()
  const [open, setOpen] = useState(false); const [f, setF] = useState({ supplierId: '', productId: '', qty: '', costPerSack: '', expectedAt: '' }); const [errs, setErrs] = useState({}); const [st, setSt] = useState(''); const [src, setSrc] = useState('')
  const pos = data.procurement || []; const suppliers = data.suppliers || []; const products = data.products || []
  const rows = pos.filter((p) => inRange(p.orderedAt) || p.status !== 'Received').filter((p) => (!st || p.status === st) && (!src || p.supplier.type === src))
  const setField = (k, v) => { const n = { ...f, [k]: v }; if (k === 'productId') { const p = products.find((x) => x.id === Number(v)); if (p) { n.costPerSack = p.cost; if (p.supplierId) n.supplierId = String(p.supplierId) } } setF(n) }
  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (!f.supplierId) er.supplierId = 'Choose a supplier.'; if (!f.productId) er.productId = 'Choose a product.'
    if (!(Number(f.qty) >= 1)) er.qty = 'At least 1 sack.'; if (!(Number(f.costPerSack) > 0)) er.costPerSack = 'Enter a cost.'; if (!f.expectedAt) er.expectedAt = 'Pick expected arrival.'
    setErrs(er); if (Object.keys(er).length) return
    try { const po = await api('/procurement', 'POST', f); toast(`${po.poNo} created with ${po.supplier.name}.`); setOpen(false); setF({ supplierId: '', productId: '', qty: '', costPerSack: '', expectedAt: '' }); refresh() } catch (x) { toast(x.message, 'error') }
  }
  const setStatus = async (po, status) => { try { await api(`/procurement/${po.id}/status`, 'PATCH', { status }); toast(status === 'Received' ? `${po.poNo} received: +${po.qty} sacks added to inventory.` : `${po.poNo} is now ${status}.`); refresh() } catch (x) { toast(x.message, 'error') } }
  const cols = [
    { label: 'PO No.', render: (p) => <b>{p.poNo}</b> }, { label: 'Supplier', render: (p) => p.supplier.name }, { label: 'Source', render: (p) => <Badge t={p.supplier.type === 'Importer' ? 'blue' : 'green'}>{p.supplier.type === 'Importer' ? 'Import' : 'Local'}</Badge> },
    { label: 'Product', render: (p) => pname(p.product) }, { label: 'Qty', render: (p) => `${p.qty} sacks` }, { label: 'Cost/sack', render: (p) => peso(p.costPerSack) }, { label: 'Total', render: (p) => peso(p.total) },
    { label: 'Ordered', render: (p) => fdate(p.orderedAt) }, { label: 'Expected', render: (p) => fdate(p.expectedAt) }, { label: 'Status', render: (p) => <Badge>{p.status}</Badge> },
    { label: 'Action', render: (p) => p.status === 'Ordered' ? <button className="btn-ghost btn-sm" onClick={() => setStatus(p, 'In Transit')}>Mark in transit</button> : p.status === 'In Transit' ? <button className="btn-primary btn-sm" onClick={() => setStatus(p, 'Received')}>Mark received</button> : <span className="text-xs text-slate-500">Stocked</span> },
  ]
  return (
    <>
      <PageHead title="Procurement Records" sub="Purchase orders from local cooperatives and import suppliers."><button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Add procurement</button></PageHead>
      <div className="card">
        <div className="mb-4 grid gap-2 sm:grid-cols-4">
          <select aria-label="Status" className="input" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option><option>Ordered</option><option>In Transit</option><option>Received</option></select>
          <select aria-label="Source" className="input" value={src} onChange={(e) => setSrc(e.target.value)}><option value="">All sources</option><option>Local Cooperative</option><option>Importer</option></select>
        </div>
        <Table cols={cols} rows={rows} empty={{ title: 'No purchase orders in range' }} />
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Add procurement" wide>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <Field label="Product" error={errs.productId}><select className="input" value={f.productId} onChange={(e) => setField('productId', e.target.value)}><option value="">Select…</option>{products.map((p) => <option key={p.id} value={p.id}>{pname(p)} · {p.sackKg}kg</option>)}</select></Field>
          <Field label="Supplier" error={errs.supplierId}><select className="input" value={f.supplierId} onChange={(e) => setField('supplierId', e.target.value)}><option value="">Select…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.type})</option>)}</select></Field>
          <Field label="Quantity (sacks)" error={errs.qty}><input type="number" min="1" className="input" value={f.qty} onChange={(e) => setField('qty', e.target.value)} /></Field>
          <Field label="Cost per sack (₱)" error={errs.costPerSack}><input type="number" min="1" className="input" value={f.costPerSack} onChange={(e) => setField('costPerSack', e.target.value)} /></Field>
          <Field label="Expected arrival" error={errs.expectedAt}><input type="date" min={ymd(new Date())} className="input" value={f.expectedAt} onChange={(e) => setField('expectedAt', e.target.value)} /></Field>
          <div className="flex items-end"><p className="text-sm">Total: <b>{peso((Number(f.qty) || 0) * (Number(f.costPerSack) || 0))}</b></p></div>
          <button className="btn-primary sm:col-span-2">Create purchase order</button>
        </form>
      </Modal>
    </>
  )
}
