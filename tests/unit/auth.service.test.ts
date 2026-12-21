import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AuthService } from '../../src/modules/auth/auth.service.js'

// argon2 мокаємо щоб не чекати хешування в тестах
vi.mock('argon2', () => ({
  default: {
    hash: vi.fn().mockResolvedValue('hashed_password'),
    verify: vi.fn().mockResolvedValue(true)
  }
}))

const mockJwt = {
  sign: vi.fn().mockReturnValue('mock.jwt.token')
}

function makeDb(overrides: Record<string, any> = {}) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([]),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([])
  }
  return { ...chain, ...overrides }
}

describe('AuthService', () => {
  let service: AuthService

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('register', () => {
    it('creates user and returns token', async () => {
      const newUser = { id: 1, name: 'Dmytro', email: 'd@test.com', role: 'user' }
      const db = makeDb()
      // перший where — email не знайдено (пусто)
      db.where
        .mockResolvedValueOnce([])
        // returning після insert
      db.returning.mockResolvedValue([newUser])

      service = new AuthService(db, mockJwt)
      const result = await service.register({
        name: 'Dmytro',
        email: 'd@test.com',
        password: '123456',
        role: 'user'
      })

      expect(result.user).toEqual(newUser)
      expect(result.token).toBe('mock.jwt.token')
      expect(mockJwt.sign).toHaveBeenCalledWith({ id: 1, role: 'user' })
    })

    it('throws if email already exists', async () => {
      const db = makeDb()
      db.where.mockResolvedValue([{ id: 1, email: 'd@test.com' }])

      service = new AuthService(db, mockJwt)
      await expect(
        service.register({ name: 'X', email: 'd@test.com', password: '123456', role: 'user' })
      ).rejects.toThrow('Email already in use')
    })
  })

  describe('login', () => {
    it('returns token on valid credentials', async () => {
      const existingUser = { id: 1, name: 'Dmytro', email: 'd@test.com', role: 'user', password: 'hashed' }
      const db = makeDb()
      db.where.mockResolvedValue([existingUser])

      service = new AuthService(db, mockJwt)
      const result = await service.login({ email: 'd@test.com', password: '123456' })

      expect(result.token).toBe('mock.jwt.token')
      expect(result.user.email).toBe('d@test.com')
    })

    it('throws on wrong email', async () => {
      const db = makeDb()
      db.where.mockResolvedValue([])

      service = new AuthService(db, mockJwt)
      await expect(
        service.login({ email: 'no@test.com', password: '123456' })
      ).rejects.toThrow('Invalid credentials')
    })

    it('throws on wrong password', async () => {
      const argon2 = await import('argon2')
      vi.mocked(argon2.default.verify).mockResolvedValueOnce(false)

      const existingUser = { id: 1, password: 'hashed', email: 'd@test.com', role: 'user', name: 'X' }
      const db = makeDb()
      db.where.mockResolvedValue([existingUser])

      service = new AuthService(db, mockJwt)
      await expect(
        service.login({ email: 'd@test.com', password: 'wrong' })
      ).rejects.toThrow('Invalid credentials')
    })
  })

  describe('me', () => {
    it('returns user by id', async () => {
      const user = { id: 1, name: 'Dmytro', email: 'd@test.com', role: 'user', createdAt: new Date() }
      const db = makeDb()
      db.where.mockResolvedValue([user])

      service = new AuthService(db, mockJwt)
      const result = await service.me(1)
      expect(result).toEqual(user)
    })

    it('throws if user not found', async () => {
      const db = makeDb()
      db.where.mockResolvedValue([])

      service = new AuthService(db, mockJwt)
      await expect(service.me(999)).rejects.toThrow('User not found')
    })
  })
})
