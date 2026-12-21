import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()
const app = express()
const SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? (() => { throw new Error('JWT_SECRET is required') })() : 'dev-secret')
app.use(cors())
app.use(express.json({ limit: '7mb' }))

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const auth = (roles) => async (req, res, next) => {
  const h = req.headers.authorization || ''
  let u
  try { u = jwt.verify(h.replace('Bearer ', ''), SECRET) } catch { return res.status(401).json({ error: 'Please sign in' }) }
  if (roles && !roles.includes(u.role)) return res.status(403).json({ error: 'Access denied for your account type' })
  if (u.role === 'driver') {
    const d = await db.driver.findFirst({ where: { userId: u.id, status: 'active' } })
    if (!d) return res.status(403).json({ error: 'Driver account is inactive' })
    u.driverId = d.id
  }
  if (u.role === 'customer') {
    const c = await db.customer.findUnique({ where: { id: u.customerId || 0 } }).catch(() => null)
    if (!c) return res.status(401).json({ error: 'Please sign in' })
    if (c.status === 'suspended') return res.status(403).json({ error: SUSPENDED, suspended: true })
  }
  req.user = u
  next()
}
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg })

// ---------- auth ----------
app.get('/api/health', (_, res) => res.json({ ok: true }))
const userOut = (u) => ({ id: u.id, email: u.email, role: u.role, customerId: u.customerId, name: u.driverProfile?.fullName || (u.customer ? u.customer.contact : 'Supplier Admin'), customer: u.customer || null })
const sign = (u) => jwt.sign({ id: u.id, role: u.role, customerId: u.customerId }, SECRET, { expiresIn: '8h' })
const SUSPENDED = 'Your account is suspended. Please contact the supplier.'
app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body || {}
  if (!email || !password) return bad(res, 'Email and password are required')
  const u = await db.user.findUnique({ where: { email: String(email).toLowerCase().trim() }, include: { customer: true, driverProfile: true } })
  if (!u || !bcrypt.compareSync(String(password), u.passwordHash)) return bad(res, 'Invalid email or password', 401)
  if (u.role === 'driver' && u.driverProfile?.status !== 'active') return bad(res, 'Driver account is inactive. Contact your supplier.', 403)
  if (u.role === 'customer' && u.customer?.status === 'suspended') return bad(res, SUSPENDED, 403)
  res.json({ token: sign(u), user: userOut(u) })
}))

const STORE_TYPES = ['Sari-sari store', 'Grocery', 'Rice retailer', 'Mini-mart', 'Other']
// Public registration. It can ONLY create customer accounts: any "role" in the body is ignored.
app.post('/api/auth/register', wrap(async (req, res) => {
  const b = req.body || {}
  const f = {}
  const str = (k) => String(b[k] ?? '').trim()
  const storeName = str('storeName'), contactPerson = str('contactPerson'), email = str('email').toLowerCase()
  const mobile = str('mobile').replace(/[\s-]/g, ''), barangay = str('barangay'), city = str('city'), province = str('province')
  if (!storeName) f.storeName = 'Store name is required.'
  if (!STORE_TYPES.includes(str('storeType'))) f.storeType = 'Choose a store type.'
  if (!contactPerson) f.contactPerson = 'Owner / contact person is required.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) f.email = 'Enter a valid email address.'
  if (!/^(09|\+639)\d{9}$/.test(mobile)) f.mobile = 'Use the format 09XX XXX XXXX.'
  if (!barangay) f.barangay = 'Barangay is required.'
  if (!city) f.city = 'City or municipality is required.'
  if (!province) f.province = 'Province is required.'
  const pw = String(b.password || '')
  if (pw.length < 8 || !/\d/.test(pw)) f.password = 'At least 8 characters with at least one number.'
  if (b.confirmPassword !== pw) f.confirmPassword = 'Passwords do not match.'
  if (b.agree !== true) f.agree = 'You must accept the Terms and Privacy Policy.'
  if (Object.keys(f).length) return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: f })
  if (await db.user.findUnique({ where: { email } })) return res.status(409).json({ error: 'This email is already registered.', fields: { email: 'This email is already registered' } })
  const user = await db.$transaction(async (tx) => {
    const c = await tx.customer.create({ data: { name: storeName, type: str('storeType'), contact: contactPerson, phone: mobile.startsWith('+63') ? '0' + mobile.slice(3) : mobile, email, address: `${barangay}, ${city}, ${province}`, city, status: 'active' } })
    const u = await tx.user.create({ data: { email, role: 'customer', customerId: c.id, name: contactPerson, passwordHash: bcrypt.hashSync(pw, 10) }, include: { customer: true } })
    await tx.notification.create({ data: { audience: 'supplier', type: 'new-customer', title: `New customer registered: ${storeName}`, body: `${contactPerson} (${city}) just created an account.` } })
    await tx.notification.create({ data: { audience: 'customer', customerId: c.id, type: 'promo', title: 'Welcome to PalayFlow', body: 'Browse the Product Catalog and place your first wholesale order.' } })
    return u
  })
  res.status(201).json({ token: sign(user), user: userOut(user) })
}))
app.get('/api/auth/me', wrap(async (req, res, next) => auth()(req, res, async () => {
  const u = await db.user.findUnique({ where: { id: req.user.id }, include: { customer: true, driverProfile: true } })
  if (!u) return bad(res, 'Please sign in', 401)
  if (u.role === 'driver' && u.driverProfile?.status !== 'active') return bad(res, 'Driver account is inactive', 403)
  if (u.role === 'customer' && u.customer?.status === 'suspended') return bad(res, SUSPENDED, 403)
  res.json(userOut(u))
})))

// Role-scoped routers. The role check happens on the server for every route.
const S = express.Router(); S.use(auth(['supplier']))
const C = express.Router(); C.use(auth(['customer']))
const D = express.Router(); D.use(auth(['driver']))
app.use('/api/supplier', S)
app.use('/api/customer', C)
app.use('/api/driver', D)
const both = (method, path, h) => { S[method](path, h); C[method](path, h) }
D.get('/notifications', wrap(async (req, res) => res.json(await db.notification.findMany({ where: { audience: 'driver', customerId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 50 }))))
const stripOrderCost = (o) => ({ ...o, confirmation: o.confirmation ? { ...o.confirmation, driver: o.confirmation.driver ? { fullName: o.confirmation.driver.fullName } : null } : null, items: o.items?.map((i) => ({ ...i, product: i.product && stripCost(i.product) })) })

// ---------- drivers and delivery proofs ----------
S.get('/drivers', wrap(async (_, res) => res.json(await db.driver.findMany({ orderBy: { id: 'asc' }, include: { user: { select: { email: true } }, trips: { select: { id: true, tripNo: true, status: true } } } }))))
S.post('/drivers', wrap(async (req, res) => {
  const { fullName, mobile, vehiclePlate, email, password } = req.body || {}
  const e = String(email || '').trim().toLowerCase()
  if (!String(fullName || '').trim() || !String(mobile || '').trim() || !String(vehiclePlate || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || String(password || '').length < 8) return bad(res, 'Name, mobile, plate, valid email and temporary password (8+ characters) are required')
  if (await db.user.findUnique({ where: { email: e } })) return bad(res, 'Email already exists', 409)
  const d = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { email: e, name: String(fullName).trim(), role: 'driver', passwordHash: bcrypt.hashSync(String(password), 10) } })
    return tx.driver.create({ data: { userId: u.id, fullName: String(fullName).trim(), mobile: String(mobile).trim(), vehiclePlate: String(vehiclePlate).trim() }, include: { user: { select: { email: true } } } })
  })
  res.status(201).json(d)
}))
S.patch('/drivers/:id', wrap(async (req, res) => {
  const id = Number(req.params.id), { fullName, mobile, vehiclePlate, email, status, password } = req.body || {}
  if (status && !['active', 'inactive'].includes(status)) return bad(res, 'Status must be active or inactive')
  if (password !== undefined && String(password).length < 8) return bad(res, 'Password must be at least 8 characters')
  const d = await db.driver.findUnique({ where: { id }, include: { user: true } }); if (!d) return bad(res, 'Driver not found', 404)
  if (email !== undefined) { const e=String(email).trim().toLowerCase(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))return bad(res,'Enter a valid email'); if(await db.user.findFirst({where:{email:e,id:{not:d.userId}}}))return bad(res,'Email already exists',409) }
  const out = await db.$transaction(async (tx) => {
    const updated = await tx.driver.update({ where: { id }, data: { ...(fullName ? { fullName: String(fullName).trim() } : {}), ...(mobile ? { mobile: String(mobile).trim() } : {}), ...(vehiclePlate ? { vehiclePlate: String(vehiclePlate).trim() } : {}), ...(status ? { status } : {}) } })
    if (password !== undefined) await tx.user.update({ where: { id: d.userId }, data: { passwordHash: bcrypt.hashSync(String(password), 10) } })
    if (email !== undefined) await tx.user.update({ where: { id: d.userId }, data: { email: String(email).trim().toLowerCase() } })
    return updated
  })
  res.json(out)
}))
S.patch('/trips/:id/driver', wrap(async (req, res) => {
  const tripId = Number(req.params.id), driverId = Number(req.body.driverId) || null
  const d = driverId ? await db.driver.findFirst({ where: { id: driverId, status: 'active' } }) : null
  if (driverId && !d) return bad(res, 'Select an active driver')
  const t = await db.deliveryTrip.update({ where: { id: tripId }, data: { driverId, ...(d ? { driver: d.fullName, plate: d.vehiclePlate } : {}) } })
  res.json(t)
}))
S.get('/delivery-proofs', wrap(async (req, res) => {
  const { from, to, driverId, customerId, paymentMethod, q } = req.query
  const list = await db.deliveryConfirmation.findMany({ where: { ...(driverId ? { driverId: Number(driverId) } : {}), ...(customerId ? { order: { customerId: Number(customerId) } } : {}), ...(from || to ? { confirmedAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to + 'T23:59:59.999Z') } : {}) } } : {}), ...(paymentMethod === 'COD' ? { paymentCollected: true } : paymentMethod === 'non-COD' ? { paymentCollected: false } : {}) }, include: { driver: true, order: { include: { customer: true } } }, orderBy: { confirmedAt: 'desc' } })
  res.json(q ? list.filter(x => x.order.orderNo.toLowerCase().includes(String(q).toLowerCase()) || x.order.customer.name.toLowerCase().includes(String(q).toLowerCase())) : list)
}))
S.patch('/delivery-proofs/:id', wrap(async (req, res) => {
  const id = Number(req.params.id), before = await db.deliveryConfirmation.findUnique({ where: { id }, include: { order: true } })
  if (!before) return bad(res, 'Delivery proof not found', 404)
  const { receivedBy, notes, amountCollected } = req.body || {}
  const data = { ...(receivedBy !== undefined ? { receivedBy: String(receivedBy).trim() } : {}), ...(notes !== undefined ? { notes: String(notes).trim() || null } : {}) }
  if (before.paymentCollected && amountCollected !== undefined) { const amount=Number(amountCollected); if(!Number.isFinite(amount)||amount<0)return bad(res,'Enter a valid collected amount'); data.amountCollected=amount }
  const result=await db.$transaction(async tx=>{
    const after=await tx.deliveryConfirmation.update({where:{id},data})
    if(before.paymentCollected && amountCollected!==undefined) await tx.order.update({where:{id:before.orderId},data:{paymentStatus:Math.abs(Number(amountCollected)-before.order.total)<=.001?'Paid':'Unpaid'}})
    await tx.activityLog.create({data:{actorUserId:req.user.id,action:'delivery.corrected',entityType:'delivery_confirmation',entityId:id,changes:{before:{receivedBy:before.receivedBy,notes:before.notes,amountCollected:before.amountCollected},after:{receivedBy:after.receivedBy,notes:after.notes,amountCollected:after.amountCollected}}}})
    return after
  })
  res.json(result)
}))
S.get('/cod-collections', wrap(async (req, res) => {
  const rows = await db.deliveryConfirmation.findMany({ where: { paymentCollected: true }, include: { driver: true, order: { include: { customer: true } } }, orderBy: { confirmedAt: 'desc' } })
  const filtered = rows.filter(x => (!req.query.driverId || x.driverId === Number(req.query.driverId)) && (!req.query.from || x.confirmedAt >= new Date(req.query.from)) && (!req.query.to || x.confirmedAt <= new Date(req.query.to + 'T23:59:59.999Z')))
  res.json(filtered.map(x => ({ orderNo: x.order.orderNo, store: x.order.customer.name, driver: x.driver.fullName, date: x.confirmedAt, collected: x.amountCollected, total: x.order.total, difference: Number((x.amountCollected - x.order.total).toFixed(2)) })))
}))
D.get('/deliveries', wrap(async (req, res) => {
  const d = await db.driver.findFirst({ where: { userId: req.user.id, status: 'active' } }); if (!d) return bad(res, 'Driver inactive', 403)
  const trips = await db.deliveryTrip.findMany({ where: { driverId: d.id }, include: { orders: { where: { status: { in: ['Out for Delivery', 'Delivered'] } }, include: { customer: true, items: { include: { product: { select: { brand: true, variety: true, sackKg: true } } }, }, confirmation: true } } }, orderBy: { departure: 'desc' } })
  res.json(trips.map(t => ({ id: t.id, tripNo: t.tripNo, status: t.status, route: t.route, orders: t.orders.map(o => ({ id: o.id, orderNo: o.orderNo, status: o.status, paymentMethod: o.paymentMethod, total: o.paymentMethod === 'Cash on Delivery' ? o.total : null, deliveryDate: o.deliveryDate, customer: { name: o.customer.name, phone: o.customer.phone, address: o.customer.address }, items: o.items.map(i => ({ qty: i.qty, product: i.product })), confirmation: o.confirmation })) })))
}))
D.post('/deliveries/:orderId/confirm', wrap(async (req, res) => {
  const orderId = Number(req.params.orderId), d = await db.driver.findFirst({ where: { userId: req.user.id, status: 'active' } })
  if (!d) return bad(res, 'Driver account is inactive', 403)
  const { proof, receivedBy, paymentReceived, amountCollected, notes } = req.body || {}
  if (!String(receivedBy || '').trim()) return bad(res, 'Enter who received the delivery')
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(proof || ''))
  if (!m) return bad(res, 'Upload a JPG, PNG or WEBP proof photo')
  const bytes = Buffer.from(m[2], 'base64'); if (!bytes.length || bytes.length > 5 * 1024 * 1024) return bad(res, 'Photo must be no larger than 5 MB')
  const sigOk = (m[1] === 'jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8) || (m[1] === 'png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) || (m[1] === 'webp' && bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP')
  if (!sigOk) return bad(res, 'Photo contents do not match the selected image type')
  const o = await db.order.findUnique({ where: { id: orderId }, include: { customer: true, trip: true } })
  if (!o || !o.trip || o.trip.driverId !== d.id) return bad(res, 'This order is not assigned to you', 403)
  if (o.status !== 'Out for Delivery') return bad(res, 'Only orders Out for Delivery can be confirmed', 409)
  const cod = o.paymentMethod === 'Cash on Delivery', amount = Number(amountCollected)
  if (cod && (paymentReceived !== true || !Number.isFinite(amount) || Math.abs(amount - o.total) > 0.001)) return bad(res, 'Confirm full COD payment and enter the exact order total')
  const ext = { jpeg: 'jpg', png: 'png', webp: 'webp' }[m[1]], file = crypto.randomBytes(32).toString('hex') + '.' + ext
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'private-proofs')
  fs.mkdirSync(dir, { recursive: true }); const dest = path.join(dir, file), tmp = dest + '.tmp'
  fs.writeFileSync(tmp, bytes, { flag: 'wx' }); fs.renameSync(tmp, dest)
  try {
    const result = await db.$transaction(async tx => {
      const fresh = await tx.order.findUnique({ where: { id: orderId }, include: { trip: true, customer: true } })
      if (!fresh || fresh.status !== 'Out for Delivery' || fresh.trip?.driverId !== d.id || await tx.deliveryConfirmation.findUnique({ where: { orderId } })) throw new Error('Order is no longer eligible for confirmation')
      const c = await tx.deliveryConfirmation.create({ data: { orderId, tripId: fresh.tripId, driverId: d.id, proofImageUrl: `/api/proofs/${file}`, receivedBy: String(receivedBy).trim(), paymentCollected: cod, amountCollected: cod ? amount : null, notes: String(notes || '').trim() || null } })
      await tx.order.update({ where: { id: orderId }, data: { status: 'Delivered', ...(cod ? { paymentStatus: 'Paid' } : {}) } })
      const remaining = await tx.order.count({ where: { tripId: fresh.tripId, status: { not: 'Delivered' } } })
      if (remaining === 0) await tx.deliveryTrip.update({ where: { id: fresh.tripId }, data: { status: 'Delivered', progress: 100 } })
      const driverUser = await tx.user.findUnique({ where: { id: req.user.id } })
      await tx.notification.create({ data: { audience: 'supplier', type: 'delivery', title: `Order ${fresh.orderNo} delivered by ${d.fullName}`, body: `${fresh.orderNo} delivered to ${fresh.customer.name}. Proof available.` } })
      await tx.notification.create({ data: { audience: 'customer', customerId: fresh.customerId, type: 'delivery', title: `Order ${fresh.orderNo} delivered`, body: 'Your order has been delivered.' } })
      if (cod) await tx.activityLog.create({ data: { actorUserId: req.user.id, action: 'delivery.confirmed', entityType: 'order', entityId: orderId, changes: { from: fresh.status, to: 'Delivered', amountCollected: amount, driver: driverUser?.name } } })
      else await tx.activityLog.create({ data: { actorUserId: req.user.id, action: 'delivery.confirmed', entityType: 'order', entityId: orderId, changes: { from: fresh.status, to: 'Delivered' } } })
      return c
    })
    res.status(201).json(result)
  } catch (e) { fs.unlinkSync(dest); return bad(res, e.message, 409) }
}))
app.get('/api/proofs/:file', wrap(async (req, res) => {
  const h = req.headers.authorization || ''; let u; try { u = jwt.verify(h.replace('Bearer ', ''), SECRET) } catch { return bad(res, 'Please sign in', 401) }
  if (!/^[a-f0-9]{64}\.(jpg|png|webp)$/.test(req.params.file)) return bad(res, 'Not found', 404)
  const c = await db.deliveryConfirmation.findFirst({ where: { proofImageUrl: `/api/proofs/${req.params.file}` }, include: { order: true, driver: true } }); if (!c) return bad(res, 'Not found', 404)
  const allowed = u.role === 'supplier' || (u.role === 'customer' && u.customerId === c.order.customerId) || (u.role === 'driver' && c.driver.userId === u.id)
  if (!allowed) return bad(res, 'Access denied', 403)
  res.setHeader('Cache-Control', 'private, no-store'); res.sendFile(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'private-proofs', req.params.file))
}))

// ---------- reads ----------
const stripCost = (p) => { const { cost, ...rest } = p; return rest }
both('get', '/products', wrap(async (req, res) => {
  const list = await db.product.findMany({ include: { supplier: true }, orderBy: { id: 'asc' } })
  res.json(req.user.role === 'supplier' ? list : list.map(stripCost))
}))
S.get('/customers', wrap(async (_, res) => res.json(await db.customer.findMany({ orderBy: { id: 'asc' } }))))
S.patch('/customers/:id/status', wrap(async (req, res) => {
  const status = req.body?.status
  if (!['active', 'suspended'].includes(status)) return bad(res, 'Invalid status')
  res.json(await db.customer.update({ where: { id: Number(req.params.id) }, data: { status } }))
}))
S.get('/suppliers', wrap(async (_, res) => res.json(await db.supplier.findMany({ orderBy: { id: 'asc' }, include: { procurements: { include: { product: true } } } }))))
both('get', '/orders', wrap(async (req, res) => {
  const where = req.user.role === 'customer' ? { customerId: req.user.customerId } : {}
  const list = await db.order.findMany({ where, orderBy: { createdAt: 'desc' }, include: { customer: true, items: { include: { product: true } }, trip: true, confirmation: { include: { driver: true } } } })
  res.json(req.user.role === 'customer' ? list.map(stripOrderCost) : list)
}))
S.get('/procurement', wrap(async (_, res) => res.json(await db.procurement.findMany({ orderBy: { orderedAt: 'desc' }, include: { supplier: true, product: true } }))))
S.get('/movements', wrap(async (_, res) => res.json(await db.stockMovement.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { product: true } }))))
S.get('/history', wrap(async (_, res) => res.json(await db.salesHistory.findMany({ orderBy: { weekStart: 'asc' } }))))
both('get', '/trips', wrap(async (req, res) => {
  const where = req.user.role === 'customer' ? { orders: { some: { customerId: req.user.customerId } } } : {}
  const trips = await db.deliveryTrip.findMany({ where, orderBy: { departure: 'desc' }, include: { orders: { include: { customer: true, confirmation: true } } } })
  res.json(req.user.role === 'customer' ? trips.map((t) => ({ ...t, orders: t.orders.filter((o) => o.customerId === req.user.customerId) })) : trips)
}))
both('get', '/notifications', wrap(async (req, res) => {
  const where = req.user.role === 'supplier' ? { audience: 'supplier' } : { audience: 'customer', customerId: req.user.customerId }
  res.json(await db.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50 }))
}))
both('post', '/notifications/read', wrap(async (req, res) => {
  const where = req.user.role === 'supplier' ? { audience: 'supplier' } : { audience: 'customer', customerId: req.user.customerId }
  const { id } = req.body || {}
  await db.notification.updateMany({ where: id ? { ...where, id } : where, data: { read: true } })
  res.json({ ok: true })
}))

// ---------- helpers ----------
const notify = (tx, data) => tx.notification.create({ data })
async function nextOrderNo(tx) {
  const last = await tx.order.findFirst({ orderBy: { id: 'desc' } })
  const n = last ? parseInt(last.orderNo.split('-')[2], 10) + 1 : 1001
  return `PF-${new Date().getFullYear()}-${n}`
}

// ---------- orders ----------
both('post', '/orders', wrap(async (req, res) => {
  const { items, paymentMethod = 'Cash on Delivery', deliveryDate, notes, discountPct = 0 } = req.body || {}
  const customerId = req.user.role === 'customer' ? req.user.customerId : Number(req.body.customerId)
  if (!customerId) return bad(res, 'Choose a customer')
  if (!Array.isArray(items) || !items.length) return bad(res, 'Add at least one item')
  const pct = req.user.role === 'supplier' ? Math.min(Math.max(Number(discountPct) || 0, 0), 20) : 0
  try {
    const order = await db.$transaction(async (tx) => {
      const lines = []
      for (const it of items) {
        const qty = parseInt(it.qty, 10)
        if (!qty || qty < 1) throw new Error('Quantity must be at least 1 sack')
        const p = await tx.product.findUnique({ where: { id: Number(it.productId) } })
        if (!p) throw new Error('Unknown product')
        const r = await tx.product.updateMany({ where: { id: p.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })
        if (r.count === 0) throw new Error(`Insufficient stock for ${p.brand} ${p.variety} (${p.stock} sacks left)`)
        lines.push({ productId: p.id, qty, unitPrice: p.price, p })
      }
      const subtotal = lines.reduce((a, l) => a + l.qty * l.unitPrice, 0)
      const discount = Math.round(subtotal * pct / 100)
      const orderNo = await nextOrderNo(tx)
      const o = await tx.order.create({
        data: {
          orderNo, customerId, subtotal, discount, total: subtotal - discount, paymentMethod,
          paymentStatus: 'Unpaid', status: req.user.role === 'supplier' ? 'Confirmed' : 'Pending',
          deliveryDate: deliveryDate ? new Date(deliveryDate) : null, notes: notes || null,
          items: { create: lines.map(({ p, ...l }) => l) },
        },
        include: { customer: true },
      })
      for (const l of lines) {
        await tx.stockMovement.create({ data: { productId: l.productId, type: 'OUT', qty: l.qty, reference: orderNo } })
        const fresh = await tx.product.findUnique({ where: { id: l.productId } })
        if (fresh.stock <= fresh.reorderLevel) await notify(tx, { audience: 'supplier', type: 'low-stock', title: `Low stock: ${fresh.brand} ${fresh.variety}`, body: `Now ${fresh.stock} sacks (reorder level ${fresh.reorderLevel}).` })
      }
      await notify(tx, { audience: 'supplier', type: 'new-order', title: `New order ${orderNo}`, body: `${o.customer.name} - ${new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(o.total)}` })
      return o
    })
    res.status(201).json(order)
  } catch (e) { bad(res, e.message, 409) }
}))

const FLOW = ['Pending', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered']
S.patch('/orders/:id/status', wrap(async (req, res) => {
  const id = Number(req.params.id), { status } = req.body || {}
  if (![...FLOW, 'Cancelled'].includes(status)) return bad(res, 'Invalid status')
  if (status === 'Delivered') return bad(res, 'Mark an order Delivered through its delivery confirmation', 409)
  const out = await db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id }, include: { items: true } })
    if (!o) throw new Error('Order not found')
    if (o.status === 'Cancelled' || o.status === 'Delivered') throw new Error(`Order is already ${o.status}`)
    if (status === 'Cancelled') for (const it of o.items) {
      await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.qty } } })
      await tx.stockMovement.create({ data: { productId: it.productId, type: 'IN', qty: it.qty, reference: `${o.orderNo} cancelled` } })
    }
    const u = await tx.order.update({ where: { id }, data: { status, ...(status === 'Delivered' && o.paymentMethod !== 'Credit Terms' && o.paymentMethod !== 'Cash on Delivery' ? {} : {}) } })
    await notify(tx, { audience: 'customer', customerId: o.customerId, type: 'order', title: `Order ${o.orderNo}: ${status}`, body: `Your order is now ${status}.` })
    return u
  }).catch((e) => ({ error: e.message }))
  if (out.error) return bad(res, out.error, 409)
  res.json(out)
}))
S.patch('/orders/:id/trip', wrap(async (req, res) => {
  const id = Number(req.params.id)
  const rawTripId = req.body?.tripId
  const tripId = rawTripId === null || rawTripId === '' ? null : Number(rawTripId)
  if (tripId !== null && (!Number.isInteger(tripId) || tripId <= 0)) return bad(res, 'Choose a valid delivery trip')
  const order = await db.order.findUnique({ where: { id }, include: { confirmation: true } })
  if (!order) return bad(res, 'Order not found', 404)
  if (!['Confirmed', 'Packed'].includes(order.status) || order.confirmation) return bad(res, 'Only approved, not-yet-dispatched orders can be assigned', 409)
  if (tripId !== null) {
    const trip = await db.deliveryTrip.findUnique({ where: { id: tripId } })
    if (!trip) return bad(res, 'Delivery trip not found', 404)
    if (trip.status === 'Delivered') return bad(res, 'Cannot assign an order to a delivered trip', 409)
  }
  res.json(await db.order.update({ where: { id }, data: { tripId }, include: { trip: true } }))
}))
S.patch('/orders/:id/payment', wrap(async (req, res) => {
  const o = await db.order.update({ where: { id: Number(req.params.id) }, data: { paymentStatus: req.body.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid' } })
  res.json(o)
}))

// ---------- procurement ----------
S.post('/procurement', wrap(async (req, res) => {
  const { supplierId, productId, qty, costPerSack, expectedAt } = req.body || {}
  const q = parseInt(qty, 10), c = Number(costPerSack)
  if (!supplierId || !productId) return bad(res, 'Supplier and product are required')
  if (!q || q < 1) return bad(res, 'Quantity must be at least 1 sack')
  if (!c || c <= 0) return bad(res, 'Cost per sack must be greater than 0')
  if (!expectedAt) return bad(res, 'Expected arrival date is required')
  const last = await db.procurement.findFirst({ orderBy: { id: 'desc' } })
  const n = last ? parseInt(last.poNo.split('-')[2], 10) + 1 : 201
  const po = await db.procurement.create({ data: { poNo: `PO-${new Date().getFullYear()}-${n}`, supplierId: Number(supplierId), productId: Number(productId), qty: q, costPerSack: c, total: q * c, orderedAt: new Date(), expectedAt: new Date(expectedAt) }, include: { supplier: true, product: true } })
  res.status(201).json(po)
}))
S.patch('/procurement/:id/status', wrap(async (req, res) => {
  const id = Number(req.params.id), { status } = req.body || {}
  if (!['Ordered', 'In Transit', 'Received'].includes(status)) return bad(res, 'Invalid status')
  const out = await db.$transaction(async (tx) => {
    const po = await tx.procurement.findUnique({ where: { id }, include: { product: true, supplier: true } })
    if (!po) throw new Error('PO not found')
    if (po.status === 'Received') throw new Error('Already received')
    if (status === 'Received') {
      await tx.product.update({ where: { id: po.productId }, data: { stock: { increment: po.qty } } })
      await tx.stockMovement.create({ data: { productId: po.productId, type: 'IN', qty: po.qty, reference: po.poNo } })
      await notify(tx, { audience: 'supplier', type: 'arrived', title: 'Shipment arrived', body: `${po.poNo} from ${po.supplier.name}: ${po.qty} sacks of ${po.product.brand} ${po.product.variety} received.` })
    }
    return tx.procurement.update({ where: { id }, data: { status } })
  }).catch((e) => ({ error: e.message }))
  if (out.error) return bad(res, out.error, 409)
  res.json(out)
}))

// ---------- inventory ----------
S.post('/products/:id/adjust', wrap(async (req, res) => {
  const id = Number(req.params.id), delta = parseInt(req.body.delta, 10)
  if (!delta) return bad(res, 'Enter a non-zero adjustment')
  const p = await db.product.findUnique({ where: { id } })
  if (!p || p.stock + delta < 0) return bad(res, 'Adjustment would make stock negative', 409)
  const [u] = await db.$transaction([
    db.product.update({ where: { id }, data: { stock: { increment: delta } } }),
    db.stockMovement.create({ data: { productId: id, type: 'ADJUST', qty: delta, reference: req.body.reason || 'Manual adjustment' } }),
  ])
  res.json(u)
}))

// ---------- trips ----------
S.post('/trips', wrap(async (req, res) => {
  const { route, stops, departure, eta, vehicle } = req.body || {}
  const routeName = String(route || '').trim()
  const stopList = String(stops || '').split(',').map(s => s.trim()).filter(Boolean)
  const departureAt = new Date(departure), etaAt = new Date(eta)
  if (!routeName) return bad(res, 'Route is required')
  if (stopList.length < 2) return bad(res, 'Enter at least two stops, separated by commas')
  if (!departure || Number.isNaN(departureAt.getTime()) || !eta || Number.isNaN(etaAt.getTime())) return bad(res, 'Valid departure and ETA are required')
  if (etaAt <= departureAt) return bad(res, 'ETA must be after departure')
  const driverId = Number(req.body.driverId) || null
  const driver = driverId ? await db.driver.findFirst({ where: { id: driverId, status: 'active' } }) : null
  if (driverId && !driver) return bad(res, 'Select an active driver')
  const year = new Date().getFullYear(), prefix = `TRP-${year}-`
  const trip = await db.$transaction(async (tx) => {
    const last = await tx.deliveryTrip.findFirst({ where: { tripNo: { startsWith: prefix } }, orderBy: { tripNo: 'desc' } })
    const next = last ? Number(last.tripNo.slice(prefix.length)) + 1 : 1
    return tx.deliveryTrip.create({ data: {
      tripNo: `${prefix}${String(next).padStart(3, '0')}`, driver: driver?.fullName || 'Unassigned',
      vehicle: String(vehicle || '').trim() || 'To be assigned', plate: driver?.vehiclePlate || 'Unassigned',
      route: routeName, stops: stopList.join(','), departure: departureAt, eta: etaAt,
      driverId: driver?.id || null, status: 'Scheduled', progress: 0,
    } })
  })
  res.status(201).json(trip)
}))
S.patch('/trips/:id/status', wrap(async (req, res) => {
  const id = Number(req.params.id), { status } = req.body || {}
  if (!['Scheduled', 'On the Road', 'Delivered', 'Delayed'].includes(status)) return bad(res, 'Invalid status')
  if (status === 'Delivered') return bad(res, 'A trip becomes Delivered when all assigned orders have confirmations', 409)
  const t = await db.deliveryTrip.findUnique({ where: { id }, include: { orders: true } })
  if (!t) return bad(res, 'Trip not found', 404)
  const stops = t.stops.split(',').length
  const progress = status === 'Delivered' ? 100 : status === 'Scheduled' ? 0 : Math.min(t.progress === 0 ? Math.round(100 / stops) : t.progress, 90)
  const u = await db.$transaction(async (tx) => {
    if (status === 'Delivered') for (const o of t.orders) if (!['Delivered', 'Cancelled'].includes(o.status)) {
      await tx.order.update({ where: { id: o.id }, data: { status: 'Delivered' } })
      await notify(tx, { audience: 'customer', customerId: o.customerId, type: 'order', title: `Order ${o.orderNo}: Delivered`, body: 'Your rice has been delivered.' })
    }
    if (status === 'On the Road') for (const o of t.orders) if (['Confirmed', 'Packed'].includes(o.status)) await tx.order.update({ where: { id: o.id }, data: { status: 'Out for Delivery' } })
    if (status === 'Delayed') await notify(tx, { audience: 'supplier', type: 'delayed', title: `Trip ${t.tripNo} delayed`, body: `${t.driver} (${t.plate}) is running late.` })
    return tx.deliveryTrip.update({ where: { id }, data: { status, progress } })
  })
  res.json(u)
}))
S.patch('/trips/:id/advance', wrap(async (req, res) => {
  const t = await db.deliveryTrip.findUnique({ where: { id: Number(req.params.id) } })
  const step = Math.round(100 / t.stops.split(',').length)
  const progress = Math.min(100, t.progress + step)
  res.json(await db.deliveryTrip.update({ where: { id: t.id }, data: { progress, status: t.status === 'Scheduled' ? 'On the Road' : t.status } }))
}))

// ---------- static client ----------
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.get(/^(?!\/api).*/, (_, res) => res.sendFile(path.join(dist, 'index.html')))
}
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }) })
const port = process.env.PORT || 3000
app.listen(port, '0.0.0.0', () => console.log('PalayFlow API on', port))
