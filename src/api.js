let token = localStorage.getItem('pf_token') || ''
let role = localStorage.getItem('pf_role') || ''
let onAuthFail = () => {}
export const setAuthFailHandler = (f) => { onAuthFail = f }
export const setSession = (t, r) => {
  token = t || ''; role = r || ''
  t ? (localStorage.setItem('pf_token', t), localStorage.setItem('pf_role', r)) : (localStorage.removeItem('pf_token'), localStorage.removeItem('pf_role'))
}
export const hasToken = () => !!token
// Paths starting with /auth are public; everything else is prefixed with the account's own API namespace.
export async function api(path, method = 'GET', body) {
  const url = path.startsWith('/auth') ? '/api' + path : `/api/${role}` + path
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  const res = await fetch(url, { method, headers: { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (token && !path.startsWith('/auth/login') && (res.status === 401 || data.suspended)) onAuthFail(res.status === 401 ? 'expired' : data.error)
    const e = new Error(data.error || 'Request failed'); e.status = res.status; e.fields = data.fields; throw e
  }
  return data
}
