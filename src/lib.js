export const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
export const pesoD = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const num = (n) => Number(n || 0).toLocaleString('en-PH')
export const fdate = (d) => (d ? new Date(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '-')
export const fdt = (d) => (d ? new Date(d).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-')
export const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
export const pname = (p) => (p ? `${p.brand} ${p.variety}` : '')
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
export const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x }

export const tone = {
  green: 'bg-palay-100 text-palay-800 dark:bg-palay-800 dark:text-palay-100',
  gold: 'bg-gold-100 text-gold-700 dark:bg-gold-700/30 dark:text-gold-200',
  red: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
  blue: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  gray: 'bg-slate-100 text-slate-700 dark:bg-slate-700/50 dark:text-slate-200',
  purple: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200',
}
export const statusTone = {
  Pending: 'gold', Confirmed: 'blue', Packed: 'purple', 'Out for Delivery': 'blue', Delivered: 'green', Cancelled: 'red',
  Paid: 'green', Unpaid: 'red', Ordered: 'gold', 'In Transit': 'blue', Received: 'green',
  Scheduled: 'gray', 'On the Road': 'blue', Delayed: 'red',
  'In Stock': 'green', Low: 'gold', Insufficient: 'red', Critical: 'red', Local: 'green', Imported: 'blue',
  IN: 'green', OUT: 'red', ADJUST: 'gold', High: 'red', Medium: 'gold',
}
export const ORDER_FLOW = ['Pending', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered']
export const stockLevel = (p) => (p.stock <= 0 ? 'Critical' : p.stock <= p.reorderLevel ? (p.stock <= p.reorderLevel * 0.5 ? 'Critical' : 'Low') : 'In Stock')

// date range helpers
export function rangeBounds(r) {
  const now = new Date()
  if (r.preset === 'today') return [startOfDay(now), endOfDay(now)]
  if (r.preset === '7d') return [startOfDay(new Date(Date.now() - 6 * 864e5)), endOfDay(now)]
  if (r.preset === '30d') return [startOfDay(new Date(Date.now() - 29 * 864e5)), endOfDay(now)]
  return [startOfDay(r.from || new Date(Date.now() - 29 * 864e5)), endOfDay(r.to || now)]
}

export function toCSV(rows) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n')
}
export function download(name, text, mime = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
}
