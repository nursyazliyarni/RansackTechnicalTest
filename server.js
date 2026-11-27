import express from 'express'
import { readFile, rename, writeFile } from 'node:fs/promises'
import config, { maximumScore, pointsToWin } from './src/config.js'

const app = express()
const recordsFile = new URL('./.play-and-win-records.json', import.meta.url)
const tempFile = new URL('./.play-and-win-records.tmp', import.meta.url)
const isId = (value) => typeof value === 'string' && /^[0-9a-f]{16}$/.test(value)
let pendingWrite = Promise.resolve()

app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.json({ limit: '8kb' }))

async function readRecords() {
  try {
    return JSON.parse(await readFile(recordsFile, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

function updateRecords(fn) {
  // Keep each read, duplicate check, and atomic replacement in one queue.
  const update = pendingWrite.then(async () => {
    const records = await readRecords()
    const { status = 200, body, record } = fn(records)
    if (record) {
      records.push({ ...record, recordedAt: new Date().toISOString() })
      await writeFile(tempFile, JSON.stringify(records, null, 2) + '\n')
      await rename(tempFile, recordsFile)
    }
    return { status, body }
  })
  pendingWrite = update.catch(() => {})
  return update
}

function findRecord(records, type, id) {
  return records.find((record) => record.type === type && record.id === id)
}

function validateRecord(input, records) {
  if (!input || !isId(input.id)) return
  const { type, id, playerId, game, score, attemptId } = input
  switch (type) {
    case 'player':
      return { type, id }
    case 'pick':
      if ((game === 'quiz' || game === 'match') && findRecord(records, 'player', playerId)) {
        return { type, id, playerId, game, maxScore: maximumScore(game), passMark: config.passMark }
      }
      return
    case 'result': {
      const pick = findRecord(records, 'pick', id)
      if (pick && Number.isInteger(score) && score >= 0 && score <= pick.maxScore) {
        return { type, id, game: pick.game, score, won: score >= pointsToWin(pick.maxScore, pick.passMark) }
      }
      return
    }
    case 'finalView':
      if (findRecord(records, 'result', attemptId)?.won) return { type, id, attemptId }
      return
  }
}

app.get('/api/ping', (_req, res) => res.json({ ok: true }))

app.get('/api/records', async (_req, res) => {
  await pendingWrite
  res.json(await readRecords())
})

app.post('/api/records', async (req, res) => {
  const { status, body } = await updateRecords((records) => {
    const record = validateRecord(req.body, records)
    if (!record) return { status: 400, body: { code: 'invalid_record' } }

    const previous = findRecord(records, record.type, record.id)
    if (previous) {
      const sameEvent = ['playerId', 'game', 'score', 'attemptId'].every(
        (key) => record[key] === previous[key],
      )
      return sameEvent
        ? { body: { ok: true } }
        : { status: 409, body: { code: 'record_conflict' } }
    }
    return { status: 201, body: { ok: true }, record }
  })
  res.status(status).json(body)
})

app.get('/api/prizes/:code', async (req, res) => {
  await pendingWrite
  const records = await readRecords()
  const id = req.params.code
  if (!findRecord(records, 'result', id)?.won) {
    return res.status(404).json({ code: 'prize_missing' })
  }
  res.json({ collected: Boolean(findRecord(records, 'redeem', id)) })
})

app.post('/api/prizes/:code', async (req, res) => {
  const id = req.params.code
  const { status, body } = await updateRecords((records) => {
    if (!findRecord(records, 'result', id)?.won) {
      return { status: 404, body: { code: 'prize_missing' } }
    }
    if (findRecord(records, 'redeem', id)) {
      return { status: 409, body: { code: 'prize_collected' } }
    }
    return { status: 201, body: { collected: true }, record: { type: 'redeem', id } }
  })
  res.status(status).json(body)
})

app.use((error, _req, res, _next) => {
  if (error.status && error.status < 500) return res.status(error.status).json({ code: 'invalid_request' })
  console.error(error)
  res.status(500).json({ code: 'storage_error' })
})

app.listen(3001, '127.0.0.1', () => console.log('Server running on http://127.0.0.1:3001'))
