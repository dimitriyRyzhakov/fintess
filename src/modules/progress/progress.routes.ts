import type { FastifyInstance } from 'fastify'
import { ProgressService } from './progress.service'
import { progressQuerySchema } from './progress.schema'

export async function progressRoutes(app: FastifyInstance) {
  const service = new ProgressService(app.db, app.redis)
  const auth = { preHandler: [app.authenticate] }

  // GET /progress/records — особисті рекорди по всіх вправах
  app.get('/progress/records', auth, async (req) => {
    const { id } = req.user as { id: number }
    return service.getPersonalRecords(id)
  })

  // GET /progress/history?exerciseId=1&from=...&to=... — динаміка для графіка
  app.get('/progress/history', auth, async (req) => {
    const { id } = req.user as { id: number }
    const query = progressQuerySchema.parse(req.query)
    return service.getExerciseHistory(id, query)
  })

  // GET /progress/summary — загальна статистика
  app.get('/progress/summary', auth, async (req) => {
    const { id } = req.user as { id: number }
    return service.getSummary(id)
  })
}
