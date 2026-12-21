import 'dotenv/config'
import Fastify from 'fastify'
import multipart from '@fastify/multipart'
import dbPlugin from './plugins/db'
import redisPlugin from './plugins/redis'
import jwtPlugin from './plugins/jwt'
import { authRoutes } from './modules/auth/auth.routes'
import { workoutRoutes } from './modules/workouts/workouts.routes'
import { progressRoutes } from './modules/progress/progress.routes'
import { planRoutes } from './modules/plans/plans.routes'

const app = Fastify({ logger: true })

app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } })
app.register(dbPlugin)
app.register(redisPlugin)
app.register(jwtPlugin)
app.register(authRoutes)
app.register(workoutRoutes)
app.register(progressRoutes)
app.register(planRoutes)

app.setErrorHandler((error, _req, reply) => {
  app.log.error(error)

  const clientErrors = [
    'Invalid credentials',
    'Email already in use',
    'Session not found',
    'Set not found',
    'User not found',
    'Plan not found',
    'Plan already assigned to this user',
    'Only trainers can create plans',
    'Only trainers can view their plans'
  ]
  if (clientErrors.includes(error.message)) {
    return reply.status(400).send({ error: error.message })
  }

  if (error.name === 'ZodError') {
    return reply.status(400).send({ error: 'Validation error', details: error.message })
  }

  return reply.status(500).send({ error: 'Internal server error' })
})

app.listen({ port: 3000 }, (err) => {
  if (err) process.exit(1)
})
