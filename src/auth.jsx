import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Wheat, ShieldAlert } from 'lucide-react'
import { useApp } from './store'

export const home = (role) => (role === 'supplier' ? '/supplier/dashboard' : role === 'driver' ? '/driver/deliveries' : '/customer/dashboard')

function Brand() {
  return <div className="flex items-center gap-2 font-display text-2xl font-bold text-palay-800 dark:text-gold-300"><span className="rounded-xl bg-palay-700 p-1.5 text-gold-400"><Wheat size={22} /></span> PalayFlow</div>
}
function Shell({ children, wide }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-palay-50 via-cream to-gold-50 p-4 dark:from-palay-950 dark:via-palay-950 dark:to-palay-900">
      <div className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'}`}><div className="mb-5 flex justify-center"><Brand /></div>{children}
        <p className="mt-4 text-center text-xs text-slate-500">Rice sales, inventory and supply chain for Philippine rice suppliers</p></div>
    </div>
  )
}
function Pw({ id, label, value, onChange, error, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative"><input id={id} className="input !pr-10" type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} aria-invalid={!!error} />
        <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  )
}
const Inp = ({ id, label, error, ...p }) => <div><label className="label" htmlFor={id}>{label}</label><input id={id} className="input" aria-invalid={!!error} {...p} />{error && <p className="err" role="alert">{error}</p>}</div>

export function Login() {
  const { user, login, notice } = useApp()
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [errs, setErrs] = useState({}); const [fail, setFail] = useState(''); const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={home(user.role)} replace />
  const submit = async (e) => {
    e.preventDefault(); setFail('')
    const er = {}
    if (!email.trim()) er.email = 'Email is required.'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) er.email = 'Enter a valid email address.'
    if (!password) er.password = 'Password is required.'
    setErrs(er); if (Object.keys(er).length) return
    setBusy(true)
    try { await login(email, password) } catch (x) { setFail(x.message) } finally { setBusy(false) }
  }
  return (
    <Shell>
      <form onSubmit={submit} className="card space-y-4" noValidate>
        <h1 className="font-display text-2xl font-bold">Log in</h1>
        {notice && <p className="rounded-xl bg-gold-100 p-3 text-sm font-medium text-gold-700 dark:bg-gold-700/30 dark:text-gold-200" role="alert">{notice}</p>}
        <Inp id="email" label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
        <Pw id="password" label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errs.password} />
        {fail && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 dark:bg-red-900/30 dark:text-red-200" role="alert">{fail}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="text-center text-sm">New retail store? <Link className="font-semibold text-palay-700 underline dark:text-gold-300" to="/register">Create customer account</Link></p>
      </form>
    </Shell>
  )
}

const TYPES = ['Sari-sari store', 'Grocery', 'Rice retailer', 'Mini-mart', 'Other']
export function Register() {
  const { user, register } = useApp(); const nav = useNavigate()
  const [f, setF] = useState({ storeName: '', storeType: '', contactPerson: '', email: '', mobile: '', barangay: '', city: '', province: '', password: '', confirmPassword: '', agree: false })
  const [errs, setErrs] = useState({}); const [fail, setFail] = useState(''); const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={home(user.role)} replace />
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const validate = () => {
    const er = {}
    if (!f.storeName.trim()) er.storeName = 'Store name is required.'
    if (!f.storeType) er.storeType = 'Choose a store type.'
    if (!f.contactPerson.trim()) er.contactPerson = 'Owner / contact person is required.'
    if (!f.email.trim()) er.email = 'Email is required.'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = 'Enter a valid email address.'
    if (!/^(09|\+639)\d{9}$/.test(f.mobile.replace(/[\s-]/g, ''))) er.mobile = 'Use the format 09XX XXX XXXX.'
    if (!f.barangay.trim()) er.barangay = 'Barangay is required.'; if (!f.city.trim()) er.city = 'City or municipality is required.'; if (!f.province.trim()) er.province = 'Province is required.'
    if (f.password.length < 8 || !/\d/.test(f.password)) er.password = 'At least 8 characters with at least one number.'
    if (f.confirmPassword !== f.password) er.confirmPassword = 'Passwords do not match.'
    if (!f.agree) er.agree = 'You must accept the Terms and Privacy Policy.'
    return er
  }
  const submit = async (e) => {
    e.preventDefault(); setFail('')
    const er = validate(); setErrs(er); if (Object.keys(er).length) return
    setBusy(true)
    try { await register(f); nav('/customer/dashboard', { replace: true }) } catch (x) { if (x.fields) setErrs(x.fields); setFail(x.message) } finally { setBusy(false) }
  }
  return (
    <Shell wide>
      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2"><h1 className="font-display text-2xl font-bold">Create customer account</h1><p className="text-sm text-slate-600 dark:text-slate-400">For retail stores that buy rice in bulk. You can place your first order right after signing up.</p></div>
        <Inp id="storeName" label="Store name" value={f.storeName} onChange={set('storeName')} error={errs.storeName} />
        <div><label className="label" htmlFor="storeType">Store type</label><select id="storeType" className="input" value={f.storeType} onChange={set('storeType')} aria-invalid={!!errs.storeType}><option value="">Select…</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>{errs.storeType && <p className="err" role="alert">{errs.storeType}</p>}</div>
        <Inp id="contactPerson" label="Owner / contact person" value={f.contactPerson} onChange={set('contactPerson')} error={errs.contactPerson} autoComplete="name" />
        <Inp id="mobile" label="Mobile number" placeholder="09XX XXX XXXX" inputMode="tel" value={f.mobile} onChange={set('mobile')} error={errs.mobile} autoComplete="tel" />
        <div className="sm:col-span-2"><Inp id="email" label="Email address" type="email" value={f.email} onChange={set('email')} error={errs.email} autoComplete="email" /></div>
        <Inp id="barangay" label="Barangay (and street)" value={f.barangay} onChange={set('barangay')} error={errs.barangay} />
        <Inp id="city" label="City / municipality" value={f.city} onChange={set('city')} error={errs.city} />
        <div className="sm:col-span-2"><Inp id="province" label="Province" value={f.province} onChange={set('province')} error={errs.province} /></div>
        <Pw id="password" label="Password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errs.password} />
        <Pw id="confirmPassword" label="Confirm password" autoComplete="new-password" value={f.confirmPassword} onChange={set('confirmPassword')} error={errs.confirmPassword} />
        <div className="sm:col-span-2"><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.agree} onChange={set('agree')} /> <span>I agree to the Terms and Privacy Policy</span></label>{errs.agree && <p className="err" role="alert">{errs.agree}</p>}</div>
        {fail && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 sm:col-span-2 dark:bg-red-900/30 dark:text-red-200" role="alert">{fail}</p>}
        <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="text-center text-sm sm:col-span-2">Already registered? <Link className="font-semibold text-palay-700 underline dark:text-gold-300" to="/login">Log in</Link></p>
      </form>
    </Shell>
  )
}

export function Forbidden() {
  const { user } = useApp()
  return (
    <Shell>
      <div className="card space-y-3 text-center" role="alert">
        <ShieldAlert size={40} className="mx-auto text-red-600" />
        <h1 className="font-display text-3xl font-bold">403 Access Denied</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Your account doesn't have permission to open this page.</p>
        <Link className="btn-primary" to={home(user.role)}>Back to my {user.role === 'supplier' ? 'Supplier' : user.role === 'driver' ? 'Driver' : 'Customer'} Panel</Link>
      </div>
    </Shell>
  )
}

// Route guard: not logged in -> login; wrong role -> 403 page.
export function Guard({ role, children }) {
  const { user } = useApp()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Forbidden />
  return children
}
