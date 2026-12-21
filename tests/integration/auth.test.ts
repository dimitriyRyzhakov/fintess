import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildApp, signToken } from '../helpers/build-app.js'

vi.mock('argon2', () => ({
  default: {
    hash: vi.fn().mockResolvedValue('hashed'),
    verify: vi.fn().mockResolvedValue(true)
  }
}))

function makeDb() {
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([]),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([])
  }
}

const mockRedis = {
  get: vi.fn().mockResolvedValue(null),
  set: vi.fn(),
  del: vi.fn(),
  keys: vi.fn().mockResolvedValue([])
}

describe('POST /auth/register', () => {
  it('201 + token on valid input', async () => {
    const user = { id: 1, name: 'Dmytro', email: 'd@test.com', role: 'user' }
    const db = makeDb()
    db.where.mockResolvedValue([])
    db.returning.mockResolvedValue([user])

    const app = buildApp(db, mockRedis)
    await app.ready()

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: 'Dmytro', email: 'd@test.com', password: '123456' }
    })

    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.token).toBeDefined()
    expect(body.user.email).toBe('d@test.com')
    await app.close()
  })

  it('400 on duplicate email', async () => {
    const db = makeDb()
    db.where.mockResolvedValue([{ id: 1 }])

    const app = buildApp(db, mockRedis)
    await app.ready()

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: 'Dmytro', email: 'd@test.com', password: '123456' }
    })

    expect(res.statusCode).toBe(400)
    expect(res.json().error).toBe('Email already in use')
    await app.close()
  })

  it('400 on invalid body (short password)', async () => {
    const app = buildApp(makeDb(), mockRedis)
    await app.ready()

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: 'X', email: 'd@test.com', password: '123' }
    })

    expect(res.statusCode).toBe(400)
    await app.close()
  })
})

describe('POST /auth/login', () => {
  it('200 + token on valid credentials', async () => {
    const user = { id: 1, name: 'Dmytro', email: 'd@test.com', role: 'user', password: 'hashed' }
    const db = makeDb()
    db.where.mockResolvedValue([user])

    const app = buildApp(db, mockRedis)
    await app.ready()

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'd@test.com', password: '123456' }
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().token).toBeDefined()
    await app.close()
  })

  it('400 on wrong email', async () => {
    const db = makeDb()
    db.where.mockResolvedValue([])

    const app = buildApp(db, mockRedis)
    await app.ready()

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'no@test.com', password: '123456' }
    })

    expect(res.statusCode).toBe(400)
    await app.close()
  })
})

describe('GET /auth/me', () => {
  it('200 with valid token', async () => {
    const user = { id: 1, name: 'Dmytro', email: 'd@test.com', role: 'user', createdAt: new Date() }
    const db = makeDb()
    db.where.mockResolvedValue([user])

    const app = buildApp(db, mockRedis)
    await app.ready()
    const token = signToken(app, { id: 1, role: 'user' })

    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` }
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().email).toBe('d@test.com')
    await app.close()
  })

  it('401 without token', async () => {
    const app = buildApp(makeDb(), mockRedis)
    await app.ready()

    const res = await app.inject({ method: 'GET', url: '/auth/me' })
    expect(res.statusCode).toBe(401)
    await app.close()
  })
})
