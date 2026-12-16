import { useEffect, useRef } from 'react'
import { X, Inbox } from 'lucide-react'
import { statusTone, tone } from './lib'

export const Badge = ({ children, t }) => <span className={`badge ${tone[t || statusTone[children] || 'gray']}`}>{children}</span>

export function Modal({ open, onClose, title, children, side, wide }) {
  const ref = useRef()
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    const prev = document.activeElement
    ref.current?.focus()
    return () => { document.removeEventListener('keydown', h); prev?.focus?.() }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={side
        ? 'absolute right-0 top-0 h-full w-full max-w-lg overflow-y-auto bg-white p-5 shadow-2xl dark:bg-palay-900'
        : `absolute left-1/2 top-1/2 max-h-[90vh] w-[calc(100%-1.5rem)] ${wide ? 'max-w-2xl' : 'max-w-md'} -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-palay-900`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-palay-800 dark:text-gold-300">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, error, children }) {
  return <label className="block"><span className="label">{label}</span>{children}{error && <p className="err" role="alert">{error}</p>}</label>
}

export function Empty({ title = 'Nothing here yet', hint }) {
  return <div className="flex flex-col items-center gap-2 py-12 text-center text-slate-600 dark:text-slate-400"><Inbox size={36} className="text-palay-300" /><p className="font-semibold">{title}</p>{hint && <p className="text-sm">{hint}</p>}</div>
}

export function Skeleton({ rows = 4 }) {
  return <div className="space-y-3" aria-busy="true" aria-label="Loading">{Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-12" />)}</div>
}

// Responsive table: real table on md+, stacked cards on small screens.
export function Table({ cols, rows, onRow, empty, keyField = 'id' }) {
  if (!rows.length) return <Empty {...(empty || {})} />
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead className="border-b border-palay-100 dark:border-palay-800"><tr>{cols.map((c) => <th key={c.label} className="th">{c.label}</th>)}</tr></thead>
          <tbody className="divide-y divide-palay-50 dark:divide-palay-800">
            {rows.map((r) => (
              <tr key={r[keyField]} className={onRow ? 'cursor-pointer hover:bg-palay-50 dark:hover:bg-palay-800/60' : ''} onClick={() => onRow?.(r)}
                tabIndex={onRow ? 0 : undefined} onKeyDown={(e) => onRow && e.key === 'Enter' && onRow(r)}>
                {cols.map((c) => <td key={c.label} className="td">{c.render ? c.render(r) : r[c.k]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((r) => (
          <div key={r[keyField]} className="rounded-xl border border-palay-100 p-3 dark:border-palay-800" onClick={() => onRow?.(r)} role={onRow ? 'button' : undefined} tabIndex={onRow ? 0 : undefined} onKeyDown={(e) => onRow && e.key === 'Enter' && onRow(r)}>
            {cols.map((c) => (
              <div key={c.label} className="flex items-start justify-between gap-3 py-1 text-sm">
                <span className="shrink-0 text-xs font-semibold uppercase text-slate-500">{c.label}</span>
                <span className="text-right">{c.render ? c.render(r) : r[c.k]}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

export const PageHead = ({ title, sub, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="font-display text-2xl font-bold text-palay-800 dark:text-gold-300 sm:text-3xl">{title}</h1>{sub && <p className="text-sm text-slate-600 dark:text-slate-400">{sub}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
)

export const Kpi = ({ icon: Icon, label, value, sub, warn }) => (
  <div className="card flex items-start gap-3">
    <div className={`rounded-xl p-2.5 ${warn ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' : 'bg-palay-100 text-palay-700 dark:bg-palay-800 dark:text-gold-300'}`}><Icon size={20} /></div>
    <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{label}</p><p className="truncate text-xl font-bold sm:text-2xl">{value}</p>{sub && <p className="text-xs text-slate-500">{sub}</p>}</div>
  </div>
)

export const Progress = ({ value, max, color }) => {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100))
  return <div className="h-2 w-full overflow-hidden rounded-full bg-palay-100 dark:bg-palay-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${color || 'bg-palay-500'}`} style={{ width: pct + '%' }} /></div>
}
