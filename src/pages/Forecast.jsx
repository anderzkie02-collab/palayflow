import { useMemo, useState } from 'react'
import { Line, LineChart, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { useApp } from '../store'
import { pname, ymd, peso } from '../lib'
import { Badge, PageHead, Table } from '../ui'
import { ChartCard } from './Dashboard'

// Forecast model: 4-week moving average of recent sales, scaled by a seasonality
// factor (recent 4 weeks vs the prior 8 weeks, damped and capped at +/-25%).
export function forecastFor(weeks) {
  const last4 = weeks.slice(-4); const avg = last4.reduce((a, b) => a + b, 0) / Math.max(last4.length, 1)
  const prior = weeks.slice(0, -4); const pavg = prior.length ? prior.reduce((a, b) => a + b, 0) / prior.length : avg
  const season = Math.min(1.25, Math.max(0.75, 1 + ((avg / Math.max(pavg, 1)) - 1) * 0.5))
  const fc = [1, 2, 3, 4].map((w) => Math.round(avg * (1 + (season - 1) * (w / 4))))
  return { avg, season, fc }
}

export default function Forecast() {
  const { data } = useApp(); const [sel, setSel] = useState('all')
  const products = data.products || []; const history = data.history || []; const pos = data.procurement || []
  const weekKeys = useMemo(() => [...new Set(history.map((h) => ymd(h.weekStart)))].sort(), [history])
  const rows = useMemo(() => products.map((p) => {
    const weeks = weekKeys.map((k) => history.filter((h) => h.productId === p.id && ymd(h.weekStart) === k).reduce((a, h) => a + h.sacks, 0))
    const { avg, season, fc } = forecastFor(weeks)
    const inbound = pos.filter((x) => x.productId === p.id && x.status !== 'Received').reduce((a, x) => a + x.qty, 0)
    const need = fc.reduce((a, b) => a + b, 0)
    const reorder = Math.max(0, Math.ceil(need + p.reorderLevel * 0.5 - p.stock - inbound))
    const cover = p.stock / Math.max(avg, 0.1)
    const risk = cover < 2 ? 'High' : cover < 4 ? 'Medium' : 'Low'
    return { id: p.id, p, weeks, fc, avg, season, inbound, need, reorder, cover, risk }
  }), [products, history, pos, weekKeys])
  const chart = useMemo(() => {
    const pick = sel === 'all' ? rows : rows.filter((r) => String(r.id) === sel)
    const hist = weekKeys.map((k, i) => ({ label: k.slice(5), actual: pick.reduce((a, r) => a + r.weeks[i], 0) }))
    const out = [...hist]
    if (out.length) out[out.length - 1].forecast = out[out.length - 1].actual
    ;[0, 1, 2, 3].forEach((i) => out.push({ label: `+${i + 1}w`, forecast: pick.reduce((a, r) => a + r.fc[i], 0) }))
    return out
  }, [rows, sel, weekKeys])
  const cols = [
    { label: 'Product', render: (r) => <b>{pname(r.p)}</b> }, { label: 'Avg/wk', render: (r) => r.avg.toFixed(1) },
    ...[0, 1, 2, 3].map((i) => ({ label: `Wk +${i + 1}`, render: (r) => r.fc[i] })),
    { label: 'On hand', render: (r) => r.p.stock }, { label: 'Inbound POs', render: (r) => r.inbound }, { label: 'Cover', render: (r) => r.cover.toFixed(1) + ' wks' },
    { label: 'Stock-out risk', render: (r) => <Badge>{r.risk}</Badge> },
    { label: 'Reorder', render: (r) => r.reorder ? <b className="text-gold-700 dark:text-gold-300">{r.reorder} sacks</b> : <span className="text-slate-500">None</span> },
  ]
  const urgent = rows.filter((r) => r.risk === 'High')
  return (
    <>
      <PageHead title="Four-Week Demand Forecast" sub="Units are sacks. Based on 12 weeks of sales history.">
        <select aria-label="Product" className="input !w-auto" value={sel} onChange={(e) => setSel(e.target.value)}><option value="all">All products</option>{products.map((p) => <option key={p.id} value={p.id}>{pname(p)}</option>)}</select>
      </PageHead>
      <div className="card mb-4 text-sm"><b>How this is calculated.</b> Forecast = moving average of the last 4 weeks of sales, adjusted by a seasonality factor comparing the last 4 weeks with the prior 8 (lean-season demand tends to climb from July to September), limited to ±25%. Recommended reorder = 4-week demand + half the reorder level − stock on hand − inbound purchase orders. Risk is High under 2 weeks of cover, Medium under 4.
        {urgent.length > 0 && <p className="mt-2 font-semibold text-red-700 dark:text-red-300">Stock-out risk now: {urgent.map((r) => r.p.variety + ' ' + r.p.brand).join(', ')}.</p>}</div>
      <ChartCard title="Sales history and forecast (sacks per week)" h={300}><ResponsiveContainer><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="#dcefdf" /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend /><Line dataKey="actual" name="Actual" stroke="#1f6a3f" strokeWidth={3} dot={false} /><Line dataKey="forecast" name="Forecast" stroke="#d49a1a" strokeWidth={3} strokeDasharray="6 4" /></LineChart></ResponsiveContainer></ChartCard>
      <div className="card mt-4"><Table cols={cols} rows={rows} /></div>
    </>
  )
}
