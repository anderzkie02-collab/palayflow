import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../store'
import { api } from '../api'
import { peso, num, fdt, pname, stockLevel } from '../lib'
import { Badge, Field, Modal, PageHead, Progress, Table } from '../ui'

export default function Inventory() {
  const { data, refresh, toast } = useApp(); const [sp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') || ''); const [flt, setFlt] = useState(''); const [adj, setAdj] = useState(null); const [delta, setDelta] = useState(''); const [reason, setReason] = useState('')
  const products = data.products || []; const mv = data.movements || []
  const rows = products.filter((p) => (!q || (pname(p) + p.sku).toLowerCase().includes(q.toLowerCase())) && (!flt || (flt === 'low' ? p.stock <= p.reorderLevel : p.origin === flt)))
  const lowCount = products.filter((p) => p.stock <= p.reorderLevel).length
  const save = async (e) => {
    e.preventDefault()
    if (!Number.isInteger(Number(delta)) || Number(delta) === 0) return toast('Enter a whole, non-zero number of sacks (negative to remove).', 'error')
    try { await api(`/products/${adj.id}/adjust`, 'POST', { delta: Number(delta), reason: reason || 'Manual adjustment' }); toast(`Stock updated for ${pname(adj)}.`); setAdj(null); setDelta(''); setReason(''); refresh() } catch (x) { toast(x.message, 'error') }
  }
  const cols = [
    { label: 'SKU', k: 'sku' }, { label: 'Product', render: (p) => <span><b>{pname(p)}</b><br /><span className="text-xs text-slate-500">{p.sackKg} kg sack · {p.supplier?.name}</span></span> },
    { label: 'Origin', render: (p) => <Badge>{p.origin}</Badge> },
    { label: 'Stock vs reorder', render: (p) => <div className="min-w-36"><div className="mb-1 flex justify-between text-xs"><b>{p.stock} sacks</b><span>reorder {p.reorderLevel}</span></div><Progress value={p.stock} max={p.reorderLevel * 2} color={p.stock <= p.reorderLevel * 0.5 ? 'bg-red-500' : p.stock <= p.reorderLevel ? 'bg-gold-400' : 'bg-palay-500'} /></div> },
    { label: 'Status', render: (p) => { const l = stockLevel(p); return <Badge t={l === 'Critical' ? 'red' : l === 'Low' ? 'gold' : 'green'}>{l === 'Critical' ? 'Critical' : l}</Badge> } },
    { label: 'Location', k: 'location' }, { label: 'Value', render: (p) => peso(p.stock * p.cost) },
    { label: '', render: (p) => <button className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setAdj(p) }}><SlidersHorizontal size={14} /> Adjust</button> },
  ]
  return (
    <>
      <PageHead title="Inventory Monitoring" sub={`${products.length} SKUs · ${lowCount} at or below reorder level`} />
      {lowCount > 0 && <div className="mb-4 flex flex-wrap gap-2" role="alert">{products.filter((p) => p.stock <= p.reorderLevel).map((p) => <span key={p.id} className={`badge ${p.stock <= p.reorderLevel * 0.5 ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' : 'bg-gold-100 text-gold-700 dark:bg-gold-700/30 dark:text-gold-200'}`}>{pname(p)}: {p.stock} left</span>)}</div>}
      <div className="card">
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          <div className="relative sm:col-span-2"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input aria-label="Search products" className="input !pl-9" placeholder="Search SKU, brand, variety" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select aria-label="Filter" className="input" value={flt} onChange={(e) => setFlt(e.target.value)}><option value="">All products</option><option value="low">Low stock only</option><option>Local</option><option>Imported</option></select>
        </div>
        <Table cols={cols} rows={rows} empty={{ title: 'No products found' }} />
      </div>
      <h2 className="mb-3 mt-6 font-display text-xl font-bold text-palay-800 dark:text-gold-300">Stock movement log</h2>
      <div className="card"><Table keyField="id" rows={mv} cols={[{ label: 'When', render: (m) => fdt(m.createdAt) }, { label: 'Product', render: (m) => pname(m.product) }, { label: 'Type', render: (m) => <Badge>{m.type}</Badge> }, { label: 'Qty (sacks)', render: (m) => <b className={m.type === 'OUT' ? 'text-red-600' : 'text-palay-600'}>{m.type === 'OUT' ? '-' : m.qty > 0 ? '+' : ''}{m.qty}</b> }, { label: 'Reference', k: 'reference' }]} empty={{ title: 'No movements yet' }} /></div>
      <Modal open={!!adj} onClose={() => setAdj(null)} title={adj ? `Adjust ${pname(adj)}` : ''}>
        <form onSubmit={save} className="space-y-3" noValidate>
          <p className="text-sm">Current stock: <b>{adj?.stock}</b> sacks ({num((adj?.stock || 0) * (adj?.sackKg || 0))} kg)</p>
          <Field label="Change in sacks (e.g. -2 for spoilage)"><input className="input" type="number" value={delta} onChange={(e) => setDelta(e.target.value)} /></Field>
          <Field label="Reason"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cycle count, spoilage, damaged sack…" /></Field>
          <button className="btn-primary w-full">Save adjustment</button>
        </form>
      </Modal>
    </>
  )
}
