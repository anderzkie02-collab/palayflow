import { useEffect, useMemo, useState } from 'react'
import { FileDown, FileText } from 'lucide-react'
import { useApp } from '../store'
import { peso, num, fdate, pname, toCSV, download, ymd } from '../lib'
import { PageHead, Table } from '../ui'
import { api } from '../api'

const TABS = ['Sales', 'Inventory', 'Procurement', 'Delivery', 'Receivables', 'COD Collections']
export default function Reports() {
  const { data, inRange, toast, bounds } = useApp(); const [tab, setTab] = useState('Sales'); const [codRows,setCodRows]=useState([]); const [codDriver,setCodDriver]=useState('')
  useEffect(()=>{if(tab==='COD Collections') api('/cod-collections').then(setCodRows).catch(e=>toast(e.message,'error'))},[tab])
  const { orders = [], products = [], procurement = [], trips = [] } = data
  const rep = useMemo(() => {
    if (tab === 'Sales') {
      const r = orders.filter((o) => o.status !== 'Cancelled' && inRange(o.createdAt))
      return { sum: [['Orders', r.length], ['Gross sales', peso(r.reduce((a, o) => a + o.subtotal, 0))], ['Discounts', peso(r.reduce((a, o) => a + o.discount, 0))], ['Net sales', peso(r.reduce((a, o) => a + o.total, 0))]],
        rows: r.map((o) => ({ id: o.id, 'Order No': o.orderNo, Date: ymd(o.createdAt), Customer: o.customer.name, Sacks: o.items.reduce((a, i) => a + i.qty, 0), Total: o.total, Payment: o.paymentStatus, Status: o.status })) }
    }
    if (tab === 'Inventory') return { sum: [['SKUs', products.length], ['Sacks on hand', num(products.reduce((a, p) => a + p.stock, 0))], ['Kg on hand', num(products.reduce((a, p) => a + p.stock * p.sackKg, 0))], ['Inventory value (cost)', peso(products.reduce((a, p) => a + p.stock * p.cost, 0))]],
      rows: products.map((p) => ({ id: p.id, SKU: p.sku, Product: pname(p), Origin: p.origin, Stock: p.stock, 'Reorder level': p.reorderLevel, Location: p.location, Value: p.stock * p.cost })) }
    if (tab === 'Procurement') { const r = procurement.filter((p) => inRange(p.orderedAt)); return { sum: [['Purchase orders', r.length], ['Total spend', peso(r.reduce((a, p) => a + p.total, 0))], ['Sacks ordered', num(r.reduce((a, p) => a + p.qty, 0))], ['Received', r.filter((p) => p.status === 'Received').length]],
      rows: r.map((p) => ({ id: p.id, 'PO No': p.poNo, Supplier: p.supplier.name, Product: pname(p.product), Sacks: p.qty, Total: p.total, Ordered: ymd(p.orderedAt), Status: p.status })) } }
    if (tab === 'Delivery') { const r = trips.filter((t) => inRange(t.departure)); return { sum: [['Trips', r.length], ['Delivered', r.filter((t) => t.status === 'Delivered').length], ['Delayed', r.filter((t) => t.status === 'Delayed').length], ['Orders carried', r.reduce((a, t) => a + t.orders.length, 0)]],
      rows: r.map((t) => ({ id: t.id, Trip: t.tripNo, Driver: t.driver, Plate: t.plate, Route: t.route, Departure: ymd(t.departure), Status: t.status })) } }
    if(tab === 'COD Collections') {
      const r=codRows.filter(x=>inRange(x.date) && (!codDriver || x.driver===codDriver))
      return {sum:[['Drivers',new Set(r.map(x=>x.driver)).size],['Deliveries',r.length],['Total collected',peso(r.reduce((a,x)=>a+x.collected,0))],['Differences',r.filter(x=>Math.abs(x.difference)>.001).length]],rows:r.map((x,i)=>({id:i,Driver:x.driver,Date:ymd(x.date),Order:x.orderNo,Store:x.store,Collected:x.collected,'Order total':x.total,Difference:x.difference}))}
    }
    const r = orders.filter((o) => o.paymentStatus === 'Unpaid' && o.status !== 'Cancelled' && inRange(o.createdAt))
    const byC = {}; r.forEach((o) => { byC[o.customer.name] = (byC[o.customer.name] || 0) + o.total })
    return { sum: [['Customers owing', Object.keys(byC).length], ['Open invoices', r.length], ['Total receivable', peso(r.reduce((a, o) => a + o.total, 0))]],
      rows: r.map((o) => ({ id: o.id, Customer: o.customer.name, Invoice: o.orderNo, Date: ymd(o.createdAt), Amount: o.total, Terms: o.paymentMethod })) }
  }, [tab, data, bounds, codRows, codDriver])
  const cols = rep.rows[0] ? Object.keys(rep.rows[0]).filter((k) => k !== 'id').map((k) => ({ label: k, render: (r) => (['Total', 'Value', 'Amount', 'Collected', 'Order total'].includes(k) ? peso(r[k]) : r[k]) })) : []
  const exp = (kind) => {
    if (!rep.rows.length) return toast('Nothing to export for this date range.', 'error')
    if (kind === 'CSV') { download(`palayflow-${tab.toLowerCase()}-report.csv`, toCSV(rep.rows.map(({ id, ...r }) => r))); toast(`${tab} report exported as CSV.`) }
    else { toast(`Generating ${tab} report PDF…`); setTimeout(() => toast(`${tab} report PDF is ready (simulated).`), 1200) }
  }
  return (
    <>
      <PageHead title="Reports Workspace" sub={`${fdate(bounds[0])} to ${fdate(bounds[1])} (change in the header date range)`}>
        <button className="btn-ghost" onClick={() => exp('CSV')}><FileDown size={16} /> Export CSV</button><button className="btn-primary" onClick={() => exp('PDF')}><FileText size={16} /> Export PDF</button>
      </PageHead>
      {tab==='COD Collections' && <div className="mb-3"><label className="text-sm font-medium">Driver <select className="input mt-1 !w-auto" value={codDriver} onChange={e=>setCodDriver(e.target.value)}><option value="">All drivers</option>{(data.drivers||[]).map(d=><option key={d.id}>{d.fullName}</option>)}</select></label></div>}
      <div className="mb-4 flex gap-1 overflow-x-auto" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold ${tab === t ? 'bg-palay-700 text-white dark:bg-gold-400 dark:text-palay-950' : 'bg-white hover:bg-palay-50 dark:bg-palay-900'}`}>{t} {t === 'Receivables' ? '' : 'Report'}</button>)}</div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{rep.sum.map(([l, v]) => <div key={l} className="card"><p className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-400">{l}</p><p className="text-xl font-bold">{v}</p></div>)}</div>
      <div className="card"><Table cols={cols} rows={rep.rows} empty={{ title: 'No records in this range', hint: 'Widen the date range in the header.' }} /></div>
    </>
  )
}
