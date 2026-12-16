// Runs on every start; seeds sample data only when the database has no users yet.
import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()
const n = await db.user.count()
await db.$disconnect()
if (n === 0) { console.log('Empty database: seeding sample data'); await import('./seed.js') } else console.log('Database already has data: skipping seed')
