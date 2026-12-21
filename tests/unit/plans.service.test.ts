import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PlansService } from '../../src/modules/plans/plans.service.js'

function makeDb() {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([]),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([]),
    leftJoin: vi.fn().mockReturnThis()
  }
}

describe('PlansService', () => {
  let service: PlansService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new PlansService(makeDb())
  })

  describe('createPlan', () => {
    it('creates plan for trainer', async () => {
      const plan = { id: 1, trainerId: 5, title: 'Plan A', description: null }
      const db = makeDb()
      db.returning.mockResolvedValue([plan])
      service = new PlansService(db)

      const result = await service.createPlan(5, 'trainer', { title: 'Plan A' })
      expect(result).toEqual(plan)
    })

    it('throws if role is user', async () => {
      await expect(
        service.createPlan(1, 'user', { title: 'Plan A' })
      ).rejects.toThrow('Only trainers can create plans')
    })
  })

  describe('assignPlan', () => {
    it('assigns plan to user', async () => {
      const plan = { id: 1, trainerId: 5 }
      const targetUser = { id: 10 }
      const assignment = { id: 1, planId: 1, userId: 10 }

      const db = makeDb()
      db.where
        .mockResolvedValueOnce([plan])       // знайшли план
        .mockResolvedValueOnce([targetUser]) // знайшли юзера
        .mockResolvedValueOnce([])           // assignment не існує
      db.returning.mockResolvedValue([assignment])
      service = new PlansService(db)

      const result = await service.assignPlan(1, 5, { userId: 10 })
      expect(result).toEqual(assignment)
    })

    it('throws if plan not found', async () => {
      const db = makeDb()
      db.where.mockResolvedValue([])
      service = new PlansService(db)

      await expect(service.assignPlan(999, 5, { userId: 10 }))
        .rejects.toThrow('Plan not found')
    })

    it('throws if plan already assigned', async () => {
      const plan = { id: 1, trainerId: 5 }
      const targetUser = { id: 10 }
      const existingAssignment = { id: 1, planId: 1, userId: 10 }

      const db = makeDb()
      db.where
        .mockResolvedValueOnce([plan])
        .mockResolvedValueOnce([targetUser])
        .mockResolvedValueOnce([existingAssignment])
      service = new PlansService(db)

      await expect(service.assignPlan(1, 5, { userId: 10 }))
        .rejects.toThrow('Plan already assigned to this user')
    })
  })
})
