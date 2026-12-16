import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api, setSession, hasToken, setAuthFailHandler } from './api'
import { rangeBounds } from './lib'

const Ctx = createContext()
export const useApp = () => useContext(Ctx)
const IDLE_MS = 30 * 60 * 1000
const EXPIRED = 'Session expired, please log in again.'

export function Provider({ children }) {
  const [user, setUser] = useState(null)
  const [booting, setBooting] = useState(true)
  const [data, setData] = useState({})
  const [loading, setLoading] = useState(false)
  const [toasts, setToasts] = useState([])
  const [range, setRange] = useState({ preset: '30d' })
  const [notice, setNotice] = useState('')
  const [dark, setDark] = useState(() => localStorage.getItem('pf_dark') === '1')
  const role = user?.role

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('pf_dark', dark ? '1' : '0') }, [dark])

  const toast = useCallback((msg, type = 'success') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])

  const logout = useCallback((msg = '') => {
    setSession('', ''); localStorage.removeItem('pf_last'); localStorage.removeItem('pf_cart'); window.dispatchEvent(new Event('pf-logout')); setUser(null); setData({}); setNotice(typeof msg === 'string' ? msg : '')
  }, [])
  useEffect(() => { setAuthFailHandler((why) => logout(why === 'expired' ? EXPIRED : why)) }, [logout])

  const load = useCallback(async (r = role) => {
    const reqs = r === 'supplier'
      ? { products: '/products', customers: '/customers', suppliers: '/suppliers', orders: '/orders', procurement: '/procurement', movements: '/movements', history: '/history', trips: '/trips', notifications: '/notifications', drivers: '/drivers' }
      : r === 'driver' ? { deliveries: '/deliveries', notifications: '/notifications' } : { products: '/products', orders: '/orders', trips: '/trips', notifications: '/notifications' }
    const entries = await Promise.all(Object.entries(reqs).map(async ([k, v]) => [k, await api(v)]))
    setData(Object.fromEntries(entries))
  }, [role])
  const refresh = useCallback(async () => { try { await load() } catch (e) { if (e.status !== 401) toast(e.message, 'error') } }, [load, toast])

  // restore session (and enforce the 30 minute idle limit across reloads)
  useEffect(() => {
    (async () => {
      if (hasToken()) {
        const last = Number(localStorage.getItem('pf_last') || 0)
        if (last && Date.now() - last > IDLE_MS) { logout(EXPIRED) }
        else { try { setUser(await api('/auth/me')) } catch { /* handler logs out */ } }
      }
      setBooting(false)
    })()
  }, [])

  const startSession = (d) => { setSession(d.token, d.user.role); localStorage.setItem('pf_last', String(Date.now())); setNotice(''); setUser(d.user) }
  const login = async (email, password) => startSession(await api('/auth/login', 'POST', { email, password }))
  const register = async (form) => startSession(await api('/auth/register', 'POST', form))

  useEffect(() => {
    if (!user) return
    setLoading(true)
    load(user.role).catch((e) => { if (e.status !== 401) toast(e.message, 'error') }).finally(() => setLoading(false))
  }, [user])

  useEffect(() => {
    if (!user) return
    let previous = new Set()
    const poll = async () => {
      try {
        const old = data.orders || []
        await load(user.role)
        if (user.role !== 'driver') {
          const fresh = await api('/orders')
          const had = new Set(old.filter(o => o.confirmation).map(o => o.confirmation.id))
          const newOnes = fresh.filter(o => o.confirmation && !had.has(o.confirmation.id))
          newOnes.forEach(o => toast(user.role === 'supplier' ? `${o.orderNo} was delivered by ${o.confirmation.driver?.fullName || 'a driver'}.` : `Your order ${o.orderNo} has been delivered.`))
        }
      } catch {}
    }
    const id = setInterval(poll, 20000)
    return () => clearInterval(id)
  }, [user, load, data.orders, toast])

  // inactivity timer
  const timer = useRef()
  useEffect(() => {
    if (!user) return
    const bump = () => { localStorage.setItem('pf_last', String(Date.now())); clearTimeout(timer.current); timer.current = setTimeout(() => logout(EXPIRED), IDLE_MS) }
    const ev = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']
    let t0 = 0
    const throttled = () => { const n = Date.now(); if (n - t0 > 5000) { t0 = n; bump() } }
    ev.forEach((e) => window.addEventListener(e, throttled, { passive: true })); bump()
    return () => { ev.forEach((e) => window.removeEventListener(e, throttled)); clearTimeout(timer.current) }
  }, [user, logout])

  const bounds = useMemo(() => rangeBounds(range), [range])
  const inRange = useCallback((d) => { const t = new Date(d).getTime(); return t >= bounds[0].getTime() && t <= bounds[1].getTime() }, [bounds])

  const value = { user, role, booting, data, loading, toasts, toast, range, setRange, bounds, inRange, dark, setDark, login, register, logout, refresh, setToasts, notice, setNotice }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
