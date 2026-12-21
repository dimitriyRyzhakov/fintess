import Fastify from 'fastify'
import fp from 'fastify-plugin'
import fastifyJwt from '@fastify/jwt'
import type { FastifyInstance } from 'fastify'
import { authRoutes } from '../../src/modules/auth/auth.routes.js'
import { workoutRoutes } from '../../src/modules/workouts/workouts.routes.js'
import { progressRoutes } from '../../src/modules/progress/progress.routes.js'
import { planRoutes } from '../../src/modules/plans/plans.routes.js'

export function buildApp(mockDb: any, mockRedis: any): FastifyInstance {
  const app = Fastify({ logger: false })

  // Мок db плагін
  app.register(fp(async (instance) => {
    instance.decorate('db', mockDb)
  }))

  // Мок redis плагін
  app.register(fp(async (instance) => {
    instance.decorate('redis', mockRedis)
  }))

  // Реальний JWT (не мокаємо — хочемо перевіряти токени)
  app.register(fp(async (instance) => {
    instance.register(fastifyJwt, { secret: 'test-secret' })
    instance.decorate('authenticate', async (req: any, reply: any) => {
      try {
        await req.jwtVerify()
      } catch {
        reply.status(401).send({ error: 'Unauthorized' })
      }
    })
  }))

  app.register(authRoutes)
  app.register(workoutRoutes)
  app.register(progressRoutes)
  app.register(planRoutes)

  app.setErrorHandler((error, _req, reply) => {
    const clientErrors = [
      'Invalid credentials', 'Email already in use', 'Session not found',
      'Set not found', 'User not found', 'Plan not found',
      'Plan already assigned to this user',
      'Only trainers can create plans', 'Only trainers can view their plans'
    ]
    if (clientErrors.includes(error.message)) {
      return reply.status(400).send({ error: error.message })
    }
    if (error.name === 'ZodError') {
      return reply.status(400).send({ error: 'Validation error', details: error.message })
    }
    return reply.status(500).send({ error: 'Internal server error' })
  })

  return app
}

export function signToken(app: FastifyInstance, payload: object): string {
  return (app as any).jwt.sign(payload)
}
