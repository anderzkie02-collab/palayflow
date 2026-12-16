import { useMemo } from 'react'
import { Line, LineChart, Bar, BarChart, Pie, PieChart, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { Banknote, ShoppingBag, Warehouse, AlertTriangle, Truck, HandCoins } from 'lucide-react'
import { useApp } from '../store'
import { peso, num, ymd, startOfDay, stockLevel } from '../lib'
import { Kpi, PageHead } from '../ui'

const COLORS = ['#1f6a3f', '#e6b52c', '#55a56b', '#b97a13', '#8bc799', '#945a13']
export const ChartCard = ({ title, children, h = 260 }) => (
  <div className="card"><h3 className="mb-3 font-semibold">{title}</h3><div style={{ height: h }}>{children}</div></div>
)
const tip = { contentStyle: { borderRadius: 12, border: '1px solid #dcefdf' } }

export default function Dashboard() {
  const { data, inRange, bounds } = useApp()
  const { orders = [], products = [], trips = [], history = [] } = data
  const live = orders.filter((o) => o.status !== 'Cancelled')
  const inR = live.filter((o) => inRange(o.createdAt))
  const today = orders.filter((o) => new Date(o.createdAt) >= startOfDay(new Date()))
  const stockKg = products.reduce((a, p) => a + p.stock * p.sackKg, 0)
  const low = products.filter((p) => p.stock <= p.reorderLevel)
  const pending = trips.filter((t) => t.status !== 'Delivered').length
  const recv = orders.filter((o) => o.paymentStatus === 'Unpaid' && o.status !== 'Cancelled').reduce((a, o) => a + o.total, 0)

  const trend = useMemo(() => {
    const days = Math.round((bounds[1] - bounds[0]) / 864e5)
    if (days <= 31) {
      const m = {}
      for (let i = 0; i <= days; i++) m[ymd(new Date(bounds[0].getTime() + i * 864e5))] = 0
      inR.forEach((o) => { const k = ymd(o.createdAt); if (k in m) m[k] += o.total })
      return Object.entries(m).map(([d, v]) => ({ label: d.slice(5), sales: v }))
    }
    const w = {}
    history.filter((h) => inRange(h.weekStart)).forEach((h) => { const k = ymd(h.weekStart); w[k] = (w[k] || 0) + h.amount })
    return Object.entries(w).map(([d, v]) => ({ label: d.slice(5), sales: v }))
  }, [orders, history, bounds])

  const byBrand = useMemo(() => {
    const m = {}
    inR.forEach((o) => o.items.forEach((i) => { const b = i.product.brand; m[b] = (m[b] || 0) + i.qty * i.unitPrice }))
    return Object.entries(m).map(([brand, sales]) => ({ brand, sales })).sort((a, b) => b.sales - a.sales)
  }, [orders, bounds])
  const split = ['Local', 'Imported'].map((o) => ({ name: o, value: products.filter((p) => p.origin === o).reduce((a, p) => a + p.stock * p.sackKg, 0) }))
  const topCus = useMemo(() => {
    const m = {}
    inR.forEach((o) => { m[o.customer.name] = (m[o.customer.name] || 0) + o.total })
    return Object.entries(m).map(([name, total]) => ({ name: name.length > 18 ? name.slice(0, 17) + '…' : name, total })).sort((a, b) => b.total - a.total).slice(0, 6)
  }, [orders, bounds])
  const axis = { tick: { fontSize: 11 }, stroke: '#94a3b8' }
  const noData = <p className="flex h-full items-center justify-center text-sm text-slate-500">No sales in this date range.</p>

  return (
    <>
      <PageHead title="Overview" sub="Sales, stock and deliveries at a glance. Charts follow the date range above." />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <Kpi icon={Banknote} label="Total Sales" value={peso(inR.reduce((a, o) => a + o.total, 0))} sub={`${inR.length} orders in range`} />
        <Kpi icon={ShoppingBag} label="Orders Today" value={today.length} />
        <Kpi icon={Warehouse} label="Stock on Hand" value={num(stockKg) + ' kg'} sub={`${num(products.reduce((a, p) => a + p.stock, 0))} sacks`} />
        <Kpi icon={AlertTriangle} label="Low-Stock Items" value={low.length} warn={low.length > 0} sub={low.slice(0, 2).map((p) => p.variety).join(', ')} />
        <Kpi icon={Truck} label="Pending Deliveries" value={pending} sub="trips not yet delivered" />
        <Kpi icon={HandCoins} label="Outstanding Receivables" value={peso(recv)} warn />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Sales trend">{trend.length ? <ResponsiveContainer><LineChart data={trend}><CartesianGrid strokeDasharray="3 3" stroke="#dcefdf" /><XAxis dataKey="label" {...axis} /><YAxis {...axis} tickFormatter={(v) => '₱' + v / 1000 + 'k'} /><Tooltip {...tip} formatter={(v) => peso(v)} /><Line type="monotone" dataKey="sales" stroke="#1f6a3f" strokeWidth={3} dot={{ r: 3 }} /></LineChart></ResponsiveContainer> : noData}</ChartCard>
        <ChartCard title="Sales by brand">{byBrand.length ? <ResponsiveContainer><BarChart data={byBrand}><CartesianGrid strokeDasharray="3 3" stroke="#dcefdf" /><XAxis dataKey="brand" {...axis} /><YAxis {...axis} tickFormatter={(v) => '₱' + v / 1000 + 'k'} /><Tooltip {...tip} formatter={(v) => peso(v)} /><Bar dataKey="sales" fill="#e6b52c" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : noData}</ChartCard>
        <ChartCard title="Local vs. imported stock (kg)"><ResponsiveContainer><PieChart><Pie data={split} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3} label={(e) => num(e.value)}>{split.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie><Tooltip {...tip} formatter={(v) => num(v) + ' kg'} /><Legend /></PieChart></ResponsiveContainer></ChartCard>
        <ChartCard title="Top retail customers">{topCus.length ? <ResponsiveContainer><BarChart data={topCus} layout="vertical" margin={{ left: 20 }}><CartesianGrid strokeDasharray="3 3" stroke="#dcefdf" /><XAxis type="number" {...axis} tickFormatter={(v) => '₱' + v / 1000 + 'k'} /><YAxis type="category" dataKey="name" width={120} {...axis} /><Tooltip {...tip} formatter={(v) => peso(v)} /><Bar dataKey="total" fill="#1f6a3f" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer> : noData}</ChartCard>
      </div>
    </>
  )
}
