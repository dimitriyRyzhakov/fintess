import fp from 'fastify-plugin'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../db/schema/index'

export default fp(async (app) => {
  const client = postgres(process.env.DATABASE_URL!)
  const db = drizzle(client, { schema })
  app.decorate('db', db)
})
