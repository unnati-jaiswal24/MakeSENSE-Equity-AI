const path = require('node:path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true })

let prisma

function getPrisma() {
  if (prisma) return prisma
  if (!process.env.DATABASE_URL) throw new Error('Database configuration is unavailable.')
  const { PrismaClient } = require('../../generated/prisma')
  const { PrismaPg } = require('@prisma/adapter-pg')
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
  prisma = new PrismaClient({ adapter })
  return prisma
}

async function disconnectPrisma() {
  if (!prisma) return
  await prisma.$disconnect()
  prisma = null
}

module.exports = { getPrisma, disconnectPrisma }
