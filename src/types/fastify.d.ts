import type { drizzle } from 'drizzle-orm/postgres-js'
import type { Redis } from 'ioredis'
import type { FastifyRequest, FastifyReply } from 'fastify'

declare module 'fastify' {
  interface FastifyInstance {
    db: ReturnType<typeof drizzle>
    redis: Redis
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}
