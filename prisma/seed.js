import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
const db = new PrismaClient()
const safeSeedError = (message) => Object.assign(new Error(message), { safeToLog: true })
let seedN = 42
const rnd = () => ((seedN = (seedN * 1664525 + 1013904223) % 4294967296) / 4294967296)
const day = 86400000
const ago = (d, h = 9) => { const x = new Date(Date.now() - d * day); x.setHours(h, 0, 0, 0); return x }
const ahead = (d, h = 9) => ago(-d, h)

const suppliers = [
  ['Nueva Ecija Farmers Multi-Purpose Cooperative', 'Local Cooperative', 'Mang Roberto Dela Cruz', '0917 555 0101', 'neprodcoop@example.ph', 'Cabanatuan City, Nueva Ecija'],
  ['Isabela Palay Growers Association', 'Local Cooperative', 'Aling Teresita Domingo', '0918 555 0102', 'isabelagrowers@example.ph', 'Ilagan, Isabela'],
  ['Negros Occidental Rice Producers Coop', 'Local Cooperative', 'Mr. Ramon Lacson', '0919 555 0103', 'norpc@example.ph', 'Bacolod City, Negros Occidental'],
  ['Pangasinan-Iloilo Agri Trading', 'Local Cooperative', 'Ms. Grace Villanueva', '0920 555 0104', 'pigat@example.ph', 'Dagupan City, Pangasinan'],
  ['Siam Grains Philippines Inc.', 'Importer', 'Mr. Kenneth Sy', '02 8555 0105', 'orders@siamgrains.example.ph', 'Binondo, Manila'],
  ['Pacific Nippon Foods Importers', 'Importer', 'Ms. Yuki Tanaka-Reyes', '02 8555 0106', 'sales@pacificnippon.example.ph', 'Pasay City, Metro Manila'],
]
const products = [
  ['DM-JAS-25', 'Doña Maria', 'Thai Jasmine', 'Imported', 25, 1450, 1280, 180, 60, 'Warehouse A - Rack 1', 4],
  ['RU-HOM-25', 'Royal Umbrella', 'Thai Hom Mali', 'Imported', 25, 1680, 1490, 95, 50, 'Warehouse A - Rack 2', 4],
  ['MAH-WMR-25', 'Maharlika Rice', 'Well-Milled Rice (WMR)', 'Local', 25, 1180, 1020, 260, 80, 'Warehouse B - Rack 1', 0],
  ['KOK-ROS-25', 'Kokuho Rose', 'Japanese Premium', 'Imported', 25, 2450, 2180, 28, 40, 'Warehouse A - Cold Room', 5],
  ['NIS-PRM-25', 'Nishiki', 'Japanese Medium Grain', 'Imported', 25, 2280, 2050, 55, 40, 'Warehouse A - Cold Room', 5],
  ['HIN-JAP-25', 'Hinomaru', 'Japanese Short Grain', 'Imported', 25, 2150, 1930, 12, 35, 'Warehouse A - Cold Room', 5],
  ['SIN-50', 'House Brand', 'Sinandomeng', 'Local', 50, 2450, 2150, 140, 70, 'Warehouse B - Rack 2', 0],
  ['DIN-25', 'House Brand', 'Dinorado', 'Local', 25, 1520, 1330, 120, 60, 'Warehouse B - Rack 3', 1],
  ['JAS-25', 'House Brand', 'Jasponica', 'Local', 25, 1390, 1210, 70, 50, 'Warehouse B - Rack 3', 2],
  ['WMR-50', 'House Brand', 'Well-Milled Rice (WMR)', 'Local', 50, 2250, 1980, 320, 100, 'Warehouse B - Rack 4', 0],
  ['RMR-50', 'House Brand', 'Regular Milled Rice (RMR)', 'Local', 50, 2050, 1800, 410, 120, 'Warehouse B - Rack 5', 3],
  ['MAL-25', 'House Brand', 'Premium Malagkit', 'Local', 25, 1650, 1440, 38, 45, 'Warehouse B - Rack 6', 1],
  ['BRN-25', 'House Brand', 'Brown Rice', 'Local', 25, 1580, 1380, 64, 40, 'Warehouse B - Rack 6', 2],
]
const customers = [
  ["Aling Nena's Store", 'Sari-sari Store', 'Nena Bautista', '0917 301 1001', 'Brgy. Commonwealth, Quezon City', 'Quezon City', 0],
  ['Mercedes Mini-Mart', 'Mini-mart', 'Mercedes Aquino', '0918 301 1002', 'Poblacion, Makati', 'Makati', 15],
  ['Bacolod Grains Trading', 'Rice Retailer', 'Jonathan Lacson', '0919 301 1003', 'Burgos St., Bacolod', 'Bacolod City', 30],
  ['Kuya Jun Grocery', 'Grocery', 'Junie Ramos', '0920 301 1004', 'Brgy. San Roque, Marikina', 'Marikina', 7],
  ['Santos Family Rice Retail', 'Rice Retailer', 'Pedro Santos', '0921 301 1005', 'Pasig Public Market', 'Pasig', 15],
  ['Lola Remedios Sari-Sari', 'Sari-sari Store', 'Remedios Garcia', '0922 301 1006', 'Brgy. Bagong Silang, Caloocan', 'Caloocan', 0],
  ['Cebu Harvest Mart', 'Grocery', 'Maricel Go', '0923 301 1007', 'Mandaue City, Cebu', 'Cebu', 30],
  ['Dela Cruz Grains & Feeds', 'Rice Retailer', 'Rodel Dela Cruz', '0924 301 1008', 'Meycauayan, Bulacan', 'Bulacan', 15],
  ['Davao Fresh Mini-Mart', 'Mini-mart', 'Carmela Uy', '0925 301 1009', 'Matina, Davao City', 'Davao City', 7],
  ['Tindahan ni Ate Baby', 'Sari-sari Store', 'Baby Mendoza', '0926 301 1010', 'Brgy. Sta. Lucia, Pasig', 'Pasig', 0],
]
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12)

async function seedData(client, passwords) {
  const db = client
  const sup = []
  for (const s of suppliers) sup.push(await db.supplier.create({ data: { name: s[0], type: s[1], contact: s[2], phone: s[3], email: s[4], location: s[5] } }))
  // local products rotate among local suppliers; index 0..3 map to supplier index
  const prod = []
  for (const p of products) prod.push(await db.product.create({ data: { sku: p[0], brand: p[1], variety: p[2], origin: p[3], sackKg: p[4], price: p[5], cost: p[6], stock: p[7], reorderLevel: p[8], location: p[9], supplierId: sup[p[10]].id } }))
  const cus = []
  for (const c of customers) cus.push(await db.customer.create({ data: { name: c[0], type: c[1], contact: c[2], phone: c[3], email: slug(c[0]) + '@example.ph', address: c[4], city: c[5], creditTerms: c[6] } }))

  const hash = (p) => bcrypt.hashSync(p, 10)
  // Only one supplier account exists, and it is created here (never through the website).
  await db.user.create({ data: { email: 'supplier@palayflow.test', name: 'PalayFlow Supplier Admin', role: 'supplier', passwordHash: hash(passwords.supplier) } })
  const accounts = [[0, 'aling.nena@palayflow.test'], [1, 'mercedes@palayflow.test'], [2, 'bacolod.grains@palayflow.test']]
  for (const [i, email] of accounts) await db.user.create({ data: { email, name: cus[i].contact, role: 'customer', customerId: cus[i].id, passwordHash: hash(passwords.customer) } })

  // 12 weeks of sales history (seasonal: lean season Jul-Sep lifts demand, plus trend)
  const weekMs = 7 * day
  const base = [26, 18, 40, 9, 12, 8, 30, 24, 16, 55, 70, 10, 12]
  for (let w = 12; w >= 1; w--) {
    const ws = new Date(Date.now() - w * weekMs); ws.setHours(0, 0, 0, 0)
    for (let i = 0; i < prod.length; i++) {
      const season = 1 + 0.18 * Math.sin((12 - w) / 12 * Math.PI)
      const sacks = Math.max(2, Math.round(base[i] * season * (0.85 + rnd() * 0.3)))
      await db.salesHistory.create({ data: { weekStart: ws, productId: prod[i].id, sacks, amount: sacks * prod[i].price } })
    }
  }

  // trips
  const trips = [
    ['TRP-2026-001', 'Ramil Cabrera', 'Isuzu Elf 6-wheeler', 'NBA 4821', 'Warehouse Valenzuela → Quezon City → Marikina', 'Valenzuela,Quezon City,Marikina', 100, ago(2, 6), ago(2, 14), 'Delivered'],
    ['TRP-2026-002', 'Eddie Manalo', 'Hino 300 Dropside', 'CAX 7710', 'Warehouse Valenzuela → Makati → Pasig', 'Valenzuela,Makati,Pasig', 60, ago(0, 6), ahead(0, 17), 'On the Road'],
    ['TRP-2026-003', 'Joel Padilla', 'Isuzu Giga 10-wheeler', 'ABC 1290', 'Warehouse Valenzuela → Caloocan → Bulacan', 'Valenzuela,Caloocan,Bulacan', 30, ago(0, 5), ahead(0, 12), 'Delayed'],
    ['TRP-2026-004', 'Mark Tolentino', 'Mitsubishi L300', 'DAM 3356', 'Warehouse Valenzuela → Pasig', 'Valenzuela,Pasig', 0, ahead(1, 7), ahead(1, 13), 'Scheduled'],
    ['TRP-2026-005', 'Ricky Salonga', 'Isuzu Elf 6-wheeler', 'NCL 5642', 'Warehouse Valenzuela → Quezon City', 'Valenzuela,Quezon City', 0, ahead(2, 7), ahead(2, 12), 'Scheduled'],
    ['TRP-2026-006', 'Bong Ilagan', 'Hino 500 Wing Van', 'GAB 9021', 'Manila North Port → Bacolod (RORO)', 'Manila,Batangas Port,Iloilo,Bacolod', 100, ago(6, 4), ago(3, 18), 'Delivered'],
  ]
  const tr = []
  for (const t of trips) tr.push(await db.deliveryTrip.create({ data: { tripNo: t[0], driver: t[1], vehicle: t[2], plate: t[3], route: t[4], stops: t[5], progress: t[6], departure: t[7], eta: t[8], status: t[9] } }))
  const driver1User = await db.user.create({ data: { email: 'driver1@palayflow.test', name: 'Ramil Cabrera', role: 'driver', passwordHash: hash(passwords.driver) } })
  const driver2User = await db.user.create({ data: { email: 'driver2@palayflow.test', name: 'Eddie Manalo', role: 'driver', passwordHash: hash(passwords.driver) } })
  const driver1 = await db.driver.create({ data: { userId: driver1User.id, fullName: 'Ramil Cabrera', mobile: '0917 555 2201', vehiclePlate: 'CAX 7710' } })
  const driver2 = await db.driver.create({ data: { userId: driver2User.id, fullName: 'Eddie Manalo', mobile: '0917 555 2202', vehiclePlate: 'ABC 1290' } })
  await db.deliveryTrip.update({ where: { id: tr[1].id }, data: { driverId: driver1.id } })
  await db.deliveryTrip.update({ where: { id: tr[2].id }, data: { driverId: driver2.id } })

  // 25 orders
  const statuses = ['Delivered', 'Delivered', 'Delivered', 'Delivered', 'Delivered', 'Delivered', 'Delivered', 'Delivered', 'Out for Delivery', 'Out for Delivery', 'Out for Delivery', 'Packed', 'Packed', 'Confirmed', 'Confirmed', 'Confirmed', 'Pending', 'Pending', 'Pending', 'Pending', 'Pending', 'Cancelled', 'Delivered', 'Delivered', 'Pending']
  const methods = ['Cash on Delivery', 'Bank Transfer', 'GCash', 'Credit Terms']
  const ageDays = [75, 68, 61, 54, 47, 40, 33, 26, 5, 1, 0, 1, 2, 1, 2, 0, 0, 0, 0, 0, 3, 20, 15, 9, 0]
  for (let i = 0; i < 25; i++) {
    const c = cus[i % cus.length]
    const n = 1 + Math.floor(rnd() * 3)
    const picks = [...new Set(Array.from({ length: n }, () => Math.floor(rnd() * prod.length)))]
    const items = picks.map((pi) => ({ productId: prod[pi].id, qty: 5 + Math.floor(rnd() * 20) * 1, unitPrice: prod[pi].price }))
    const subtotal = items.reduce((a, b) => a + b.qty * b.unitPrice, 0)
    const discount = subtotal > 40000 ? Math.round(subtotal * 0.03) : 0
    const st = statuses[i]
    const method = methods[i % 4]
    const pay = st === 'Cancelled' ? 'Unpaid' : st === 'Delivered' ? (i % 5 === 3 ? 'Unpaid' : 'Paid') : (method === 'Credit Terms' || method === 'Cash on Delivery' ? 'Unpaid' : 'Paid')
    const trip = st === 'Out for Delivery' ? tr[1 + (i % 2)].id : st === 'Delivered' ? (i < 12 ? tr[0].id : null) : null
    await db.order.create({ data: {
      orderNo: `PF-2026-${String(1001 + i)}`, customerId: c.id, status: st, paymentStatus: pay, paymentMethod: method,
      subtotal, discount, total: subtotal - discount, createdAt: ago(ageDays[i], 8 + (i % 8)), deliveryDate: ahead(1 + (i % 4)), tripId: trip,
      items: { create: items },
    } })
  }

  // procurement
  const po = [
    [0, 0, 120, 'Received', -20, -12], [1, 8, 80, 'Received', -18, -9], [4, 3, 60, 'In Transit', -9, 3], [4, 5, 50, 'In Transit', -7, 5],
    [5, 3, 40, 'Ordered', -2, 14], [2, 11, 100, 'Ordered', -1, 6], [3, 10, 300, 'Received', -14, -7], [4, 0, 150, 'Ordered', 0, 12],
  ]
  // [supplierIdx, productIdx, qty, status, orderedOffset, expectedOffset]
  const poMap = [[0, 9], [1, 7], [4, 3], [5, 5], [5, 3], [2, 6], [3, 10], [4, 1]]
  for (let i = 0; i < 8; i++) {
    const [si, pi] = poMap[i], [, , qty, status, o, e] = po[i]
    const p = prod[pi]
    await db.procurement.create({ data: { poNo: `PO-2026-${String(201 + i)}`, supplierId: sup[si].id, productId: p.id, qty, costPerSack: p.cost, total: qty * p.cost, orderedAt: ahead(o), expectedAt: ahead(e), status } })
  }

  // stock movements
  const mv = [[0, 'IN', 120, 'PO-2026-201'], [2, 'OUT', 14, 'PF-2026-1001'], [3, 'OUT', 6, 'PF-2026-1002'], [9, 'IN', 300, 'PO-2026-207'], [5, 'OUT', 10, 'PF-2026-1010'], [6, 'ADJUST', -2, 'Cycle count - spoilage'], [11, 'OUT', 12, 'PF-2026-1012'], [1, 'OUT', 8, 'PF-2026-1013']]
  for (let i = 0; i < mv.length; i++) await db.stockMovement.create({ data: { productId: prod[mv[i][0]].id, type: mv[i][1], qty: mv[i][2], reference: mv[i][3], createdAt: ago(i * 0.7) } })

  const nots = [
    ['supplier', null, 'low-stock', 'Low stock: Hinomaru', 'Hinomaru Japanese Short Grain is at 12 sacks (reorder level 35).'],
    ['supplier', null, 'low-stock', 'Low stock: Kokuho Rose', 'Kokuho Rose is at 28 sacks (reorder level 40).'],
    ['supplier', null, 'new-order', 'New order PF-2026-1025', 'Aling Nena\'s Store placed a new wholesale order.'],
    ['supplier', null, 'delayed', 'Trip TRP-2026-003 delayed', 'Joel Padilla reports heavy traffic along MacArthur Highway.'],
    ['supplier', null, 'arrived', 'Shipment arrived', 'PO-2026-201 from Nueva Ecija Farmers Coop was received at Warehouse B.'],
  ]
  for (const n of nots) await db.notification.create({ data: { audience: n[0], customerId: n[1], type: n[2], title: n[3], body: n[4], read: false } })
  for (const c of cus.slice(0, 3)) {
    await db.notification.create({ data: { audience: 'customer', customerId: c.id, type: 'promo', title: 'Welcome to PalayFlow', body: 'Order rice by the sack and track your delivery in real time.' } })
  }
  console.log('Seeded preview demo data.')
}

async function main() {
  if (process.env.PALAYFLOW_SEED_PREVIEW_DATA !== 'true') return

  const production = process.env.NODE_ENV === 'production'
  const passwords = production ? {
    supplier: process.env.PALAYFLOW_SEED_SUPPLIER_PASSWORD,
    customer: process.env.PALAYFLOW_SEED_CUSTOMER_PASSWORD,
    driver: process.env.PALAYFLOW_SEED_DRIVER_PASSWORD,
  } : {
    supplier: process.env.PALAYFLOW_SEED_SUPPLIER_PASSWORD || 'Supplier@123',
    customer: process.env.PALAYFLOW_SEED_CUSTOMER_PASSWORD || 'Customer@123',
    driver: process.env.PALAYFLOW_SEED_DRIVER_PASSWORD || 'Driver@123',
  }
  const passwordVariable = {
    supplier: 'PALAYFLOW_SEED_SUPPLIER_PASSWORD',
    customer: 'PALAYFLOW_SEED_CUSTOMER_PASSWORD',
    driver: 'PALAYFLOW_SEED_DRIVER_PASSWORD',
  }

  await db.$transaction(async (tx) => {
    const marker = await tx.seedMarker.findUnique({ where: { key: 'preview-demo-v1' } })
    if (marker) return

    const counts = await Promise.all([
      tx.user.count(), tx.product.count(), tx.supplier.count(), tx.customer.count(), tx.order.count(),
      tx.procurement.count(), tx.deliveryTrip.count(), tx.driver.count(), tx.stockMovement.count(),
      tx.salesHistory.count(), tx.notification.count(), tx.deliveryConfirmation.count(), tx.activityLog.count(),
    ])
    if (counts.some(count => count > 0)) {
      console.info('Preview data import skipped: production database already contains records.')
      return
    }

    const invalidPasswordVariables = Object.entries(passwords)
      .filter(([name, value]) => !value || value.length < 8)
      .map(([name]) => passwordVariable[name])
    if (invalidPasswordVariables.length) {
      throw safeSeedError(`Set valid preview data seed password variables before import: ${invalidPasswordVariables.join(', ')}`)
    }

    await seedData(tx, passwords)
    await tx.seedMarker.create({ data: { key: 'preview-demo-v1' } })
  }, { isolationLevel: 'Serializable', timeout: 120000 })
}

main().then(() => db.$disconnect()).catch((error) => {
  console.error(error?.safeToLog ? error.message : 'Preview data import failed; its transaction was rolled back.')
  process.exit(1)
})
