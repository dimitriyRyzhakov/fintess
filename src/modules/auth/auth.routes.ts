import type { FastifyInstance } from 'fastify'
import { AuthService } from './auth.service'
import { registerSchema, loginSchema } from './auth.schema'

export async function authRoutes(app: FastifyInstance) {
  const service = new AuthService(app.db, app.jwt)

  app.post('/auth/register', async (req, reply) => {
    const input = registerSchema.parse(req.body)
    const result = await service.register(input)
    return reply.status(201).send(result)
  })

  app.post('/auth/login', async (req, reply) => {
    const input = loginSchema.parse(req.body)
    const result = await service.login(input)
    return reply.send(result)
  })

  app.get('/auth/me', { preHandler: [app.authenticate] }, async (req, reply) => {
    const { id } = req.user as { id: number }
    const user = await service.me(id)
    return reply.send(user)
  })
}
