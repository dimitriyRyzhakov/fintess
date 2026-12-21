import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { buildApp, signToken } from '../helpers/build-app.js'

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
  set: vi.fn(),
  del: vi.fn(),
  keys: vi.fn().mockResolvedValue([])
}

describe('Workouts routes', () => {
  let app: any
  let token: string

  beforeEach(async () => {
    vi.clearAllMocks()
    app = buildApp(makeDb(), mockRedis)
    await app.ready()
    token = signToken(app, { id: 42, role: 'user' })
  })

  afterEach(async () => app.close())

  describe('POST /exercises', () => {
    it('201 creates exercise', async () => {
      const exercise = { id: 1, name: 'Bench Press', muscleGroup: 'chest' }
      app.db.returning.mockResolvedValue([exercise])

      const res = await app.inject({
        method: 'POST',
        url: '/exercises',
        headers: { authorization: `Bearer ${token}` },
        payload: { name: 'Bench Press', muscleGroup: 'chest' }
      })

      expect(res.statusCode).toBe(201)
      expect(res.json().name).toBe('Bench Press')
    })

    it('401 without token', async () => {
      const res = await app.inject({ method: 'POST', url: '/exercises', payload: { name: 'X' } })
      expect(res.statusCode).toBe(401)
    })
  })

  describe('POST /sessions', () => {
    it('201 creates session', async () => {
      const session = { id: 1, userId: 42, notes: 'Chest day', date: new Date().toISOString() }
      app.db.returning.mockResolvedValue([session])

      const res = await app.inject({
        method: 'POST',
        url: '/sessions',
        headers: { authorization: `Bearer ${token}` },
        payload: { notes: 'Chest day' }
      })

      expect(res.statusCode).toBe(201)
      expect(res.json().notes).toBe('Chest day')
    })
  })

  describe('POST /sessions/:id/sets', () => {
    it('201 adds set to session', async () => {
      const session = { id: 1, userId: 42 }
      const newSet = { id: 10, sessionId: 1, exerciseId: 1, sets: 4, reps: 8 }

      app.db.where
        .mockResolvedValueOnce([session])
      app.db.returning.mockResolvedValue([newSet])

      const res = await app.inject({
        method: 'POST',
        url: '/sessions/1/sets',
        headers: { authorization: `Bearer ${token}` },
        payload: { exerciseId: 1, sets: 4, reps: 8, weight: 80 }
      })

      expect(res.statusCode).toBe(201)
      expect(res.json().sets).toBe(4)
    })

    it('400 if session not found', async () => {
      app.db.where.mockResolvedValue([])

      const res = await app.inject({
        method: 'POST',
        url: '/sessions/999/sets',
        headers: { authorization: `Bearer ${token}` },
        payload: { exerciseId: 1, sets: 4, reps: 8 }
      })

      expect(res.statusCode).toBe(400)
      expect(res.json().error).toBe('Session not found')
    })

    it('400 on invalid payload (missing reps)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/sessions/1/sets',
        headers: { authorization: `Bearer ${token}` },
        payload: { exerciseId: 1, sets: 4 }
      })

      expect(res.statusCode).toBe(400)
    })
  })

  describe('GET /sessions/:id', () => {
    it('200 returns session with sets', async () => {
      const session = { id: 1, userId: 42, notes: 'test' }
      const sets = [{ id: 1, sets: 3, reps: 10, weight: '70', exercise: { id: 1, name: 'Squat', muscleGroup: 'legs' } }]

      app.db.where
        .mockResolvedValueOnce([session])
        .mockResolvedValueOnce(sets)

      const res = await app.inject({
        method: 'GET',
        url: '/sessions/1',
        headers: { authorization: `Bearer ${token}` }
      })

      expect(res.statusCode).toBe(200)
      expect(res.json().sets).toHaveLength(1)
    })
  })
})
