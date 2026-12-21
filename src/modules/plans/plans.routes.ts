import type { FastifyInstance } from 'fastify'
import { PlansService } from './plans.service'
import { createPlanSchema, assignPlanSchema } from './plans.schema'

export async function planRoutes(app: FastifyInstance) {
  const service = new PlansService(app.db)
  const auth = { preHandler: [app.authenticate] }

  // POST /plans — trainer створює план
  app.post('/plans', auth, async (req, reply) => {
    const { id, role } = req.user as { id: number; role: string }
    const input = createPlanSchema.parse(req.body)
    const plan = await service.createPlan(id, role, input)
    return reply.status(201).send(plan)
  })

  // GET /plans — trainer бачить свої плани
  app.get('/plans', auth, async (req) => {
    const { id, role } = req.user as { id: number; role: string }
    return service.getMyPlans(id, role)
  })

  // GET /plans/:id — деталі плану з призначеннями
  app.get<{ Params: { id: string } }>('/plans/:id', auth, async (req, reply) => {
    const { id: trainerId } = req.user as { id: number }
    const plan = await service.getPlanById(Number(req.params.id), trainerId)
    return reply.send(plan)
  })

  // DELETE /plans/:id
  app.delete<{ Params: { id: string } }>('/plans/:id', auth, async (req, reply) => {
    const { id: trainerId } = req.user as { id: number }
    await service.deletePlan(Number(req.params.id), trainerId)
    return reply.status(204).send()
  })

  // POST /plans/:id/assign — призначити план юзеру
  app.post<{ Params: { id: string } }>('/plans/:id/assign', auth, async (req, reply) => {
    const { id: trainerId } = req.user as { id: number }
    const input = assignPlanSchema.parse(req.body)
    const assignment = await service.assignPlan(Number(req.params.id), trainerId, input)
    return reply.status(201).send(assignment)
  })

  // GET /my-plans — юзер бачить призначені йому плани
  app.get('/my-plans', auth, async (req) => {
    const { id } = req.user as { id: number }
    return service.getAssignedPlans(id)
  })
}
