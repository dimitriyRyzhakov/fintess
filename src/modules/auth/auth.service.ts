import argon2 from 'argon2'
import { eq } from 'drizzle-orm'
import { users } from '../../db/schema/index'
import type { RegisterInput, LoginInput } from './auth.schema'

export class AuthService {
  constructor(private db: any, private jwt: any) {}

  async register(input: RegisterInput) {
    const [existing] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, input.email))

    if (existing) throw new Error('Email already in use')

    const password = await argon2.hash(input.password)

    const [user] = await this.db
      .insert(users)
      .values({ ...input, password })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role
      })

    const token = this.jwt.sign({ id: user.id, role: user.role })
    return { user, token }
  }

  async login(input: LoginInput) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, input.email))

    if (!user) throw new Error('Invalid credentials')

    const valid = await argon2.verify(user.password, input.password)
    if (!valid) throw new Error('Invalid credentials')

    const token = this.jwt.sign({ id: user.id, role: user.role })
    return {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token
    }
  }

  async me(userId: number) {
    const [user] = await this.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt
      })
      .from(users)
      .where(eq(users.id, userId))

    if (!user) throw new Error('User not found')
    return user
  }
}
