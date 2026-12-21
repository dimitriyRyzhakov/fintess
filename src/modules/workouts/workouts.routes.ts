import path from 'path'
import fs from 'fs'
import { pipeline } from 'stream/promises'
import { fileURLToPath } from 'url'
import type { FastifyInstance } from 'fastify'
import { WorkoutsService } from './workouts.service'
import { createSessionSchema, updateSessionSchema, addSetSchema, createExerciseSchema, updateSetSchema } from './workouts.schema'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export async function workoutRoutes(app: FastifyInstance) {
  const service = new WorkoutsService(app.db, app.redis)
  const auth = { preHandler: [app.authenticate] }

  app.post('/exercises', auth, async (req, reply) => {
    const input = createExerciseSchema.parse(req.body)
    const exercise = await service.createExercise(input)
    return reply.status(201).send(exercise)
  })

  app.get('/exercises', auth, async () => {
    return service.getExercises()
  })

  app.post('/sessions', auth, async (req, reply) => {
    const { id } = req.user as { id: number }
    const input = createSessionSchema.parse(req.body)
    const session = await service.createSession(id, input)
    return reply.status(201).send(session)
  })

  app.get('/sessions', auth, async (req) => {
    const { id } = req.user as { id: number }
    return service.getSessions(id)
  })

  app.get<{ Params: { id: string } }>('/sessions/:id', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    const session = await service.getSessionById(userId, Number(req.params.id))
    return reply.send(session)
  })

  app.patch<{ Params: { id: string } }>('/sessions/:id', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    const input = updateSessionSchema.parse(req.body)
    const session = await service.updateSession(userId, Number(req.params.id), input)
    return reply.send(session)
  })

  app.delete<{ Params: { id: string } }>('/sessions/:id', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    await service.deleteSession(userId, Number(req.params.id))
    return reply.status(204).send()
  })

  app.post<{ Params: { id: string } }>('/sessions/:id/sets', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    const input = addSetSchema.parse(req.body)
    const set = await service.addSet(Number(req.params.id), userId, input)
    return reply.status(201).send(set)
  })

  app.patch<{ Params: { id: string } }>('/sets/:id', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    const input = updateSetSchema.parse(req.body)
    const set = await service.updateSet(userId, Number(req.params.id), input)
    return reply.send(set)
  })

  app.delete<{ Params: { id: string } }>('/sets/:id', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    await service.deleteSet(userId, Number(req.params.id))
    return reply.status(204).send()
  })

  app.post<{ Params: { id: string; type: string } }>('/sets/:id/media/:type', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    const setId = Number(req.params.id)
    const type = req.params.type as 'audio' | 'video'
    if (type !== 'audio' && type !== 'video') return reply.status(400).send({ error: 'Invalid type' })

    const data = await req.file()
    if (!data) return reply.status(400).send({ error: 'No file' })

    const uploadDir = path.join(__dirname, '..', '..', '..', 'uploads', type)
    fs.mkdirSync(uploadDir, { recursive: true })

    const defaultExt = type === 'audio' ? '.webm' : '.mp4'
    const ext = path.extname(data.filename || '').toLowerCase() || defaultExt
    const filename = `set-${setId}-${Date.now()}${ext}`
    const filepath = path.join(uploadDir, filename)
    await pipeline(data.file, fs.createWriteStream(filepath))

    const mediaPath = `${type}/${filename}`
    const media = await service.addSetMedia(userId, setId, type, mediaPath)
    return reply.status(201).send(media)
  })

  app.delete<{ Params: { id: string } }>('/media/:id', auth, async (req, reply) => {
    const { id: userId } = req.user as { id: number }
    const mediaId = Number(req.params.id)
    const filePath = await service.deleteSetMedia(userId, mediaId)
    const fullPath = path.join(__dirname, '..', '..', '..', 'uploads', filePath)
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
    return reply.status(204).send()
  })

  app.get<{ Params: { '*': string } }>('/uploads/*', async (req, reply) => {
    const filename = req.params['*']
    const filepath = path.join(__dirname, '..', '..', '..', 'uploads', filename)
    if (!fs.existsSync(filepath)) return reply.status(404).send({ error: 'Not found' })

    const ext = path.extname(filename).toLowerCase()
    const mime: Record<string, string> = {
      '.webm': filename.startsWith('video/') ? 'video/webm' : 'audio/webm',
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
    }
    const contentType = mime[ext] ?? 'application/octet-stream'
    const { size } = fs.statSync(filepath)
    const rangeHeader = (req.headers as Record<string, string>)['range']

    if (rangeHeader) {
      const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-')
      const start = parseInt(startStr, 10)
      const end = endStr ? parseInt(endStr, 10) : size - 1
      const chunkSize = end - start + 1

      return reply
        .status(206)
        .header('Content-Type', contentType)
        .header('Content-Range', `bytes ${start}-${end}/${size}`)
        .header('Accept-Ranges', 'bytes')
        .header('Content-Length', chunkSize)
        .send(fs.createReadStream(filepath, { start, end }))
    }

    return reply
      .header('Content-Type', contentType)
      .header('Accept-Ranges', 'bytes')
      .header('Content-Length', size)
      .send(fs.createReadStream(filepath))
  })
}
