import { describe, it, expect, vi, beforeEach } from 'vitest'
import { WorkoutsService } from '../../src/modules/workouts/workouts.service.js'

function makeDb() {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([]),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([]),
    leftJoin: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis()
  }
}

const mockRedis = {
  get: vi.fn().mockResolvedValue(null),
  set: vi.fn().mockResolvedValue('OK'),
  del: vi.fn().mockResolvedValue(1),
  keys: vi.fn().mockResolvedValue([])
}

describe('WorkoutsService', () => {
  let service: WorkoutsService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new WorkoutsService(makeDb(), mockRedis)
  })

  describe('createExercise', () => {
    it('inserts and returns exercise', async () => {
      const exercise = { id: 1, name: 'Bench Press', muscleGroup: 'chest' }
      const db = makeDb()
      db.returning.mockResolvedValue([exercise])
      service = new WorkoutsService(db, mockRedis)

      const result = await service.createExercise({ name: 'Bench Press', muscleGroup: 'chest' })
      expect(result).toEqual(exercise)
    })
  })

  describe('createSession', () => {
    it('creates session for user', async () => {
      const session = { id: 1, userId: 42, notes: 'Chest day', date: new Date() }
      const db = makeDb()
      db.returning.mockResolvedValue([session])
      service = new WorkoutsService(db, mockRedis)

      const result = await service.createSession(42, { notes: 'Chest day' })
      expect(result).toEqual(session)
    })
  })

  describe('getSessionById', () => {
    it('returns session with sets', async () => {
      const session = { id: 1, userId: 42, notes: 'test' }
      const sets = [{ id: 1, sets: 4, reps: 8, weight: '80', exercise: { id: 1, name: 'Bench Press', muscleGroup: 'chest' } }]

      const db = makeDb()
      // перший where — сесія
      db.where.mockResolvedValueOnce([session])
      // другий where — сети
      db.where.mockResolvedValueOnce(sets)
      service = new WorkoutsService(db, mockRedis)

      const result = await service.getSessionById(42, 1)
      expect(result.id).toBe(1)
      expect(result.sets).toEqual(sets)
    })

    it('throws if session not found', async () => {
      const db = makeDb()
      db.where.mockResolvedValue([])
      service = new WorkoutsService(db, mockRedis)

      await expect(service.getSessionById(42, 999)).rejects.toThrow('Session not found')
    })
  })

  describe('addSet', () => {
    it('adds set and invalidates redis cache', async () => {
      const session = { id: 1, userId: 42 }
      const newSet = { id: 10, sessionId: 1, exerciseId: 1, sets: 3, reps: 10 }

      const db = makeDb()
      db.where.mockResolvedValueOnce([session])
      db.returning.mockResolvedValue([newSet])
      service = new WorkoutsService(db, mockRedis)

      const result = await service.addSet(1, 42, { exerciseId: 1, sets: 3, reps: 10 })
      expect(result).toEqual(newSet)
      expect(mockRedis.keys).toHaveBeenCalledWith('*:user:42*')
    })

    it('throws if session belongs to different user', async () => {
      const db = makeDb()
      db.where.mockResolvedValue([])
      service = new WorkoutsService(db, mockRedis)

      await expect(service.addSet(1, 99, { exerciseId: 1, sets: 3, reps: 10 }))
        .rejects.toThrow('Session not found')
    })
  })
})
