import { saveRecord } from './api.js'

const storageKey = 'play-and-win'
const saved = readSession()
const outbox = Array.isArray(saved.outbox) ? saved.outbox : []
let syncing = false
let retryTimer
let paused = false

export const session = { playerId: saved.playerId ?? null, win: saved.win ?? null }

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) ?? {}
  } catch {
    return {}
  }
}

export function persistSession() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ ...session, outbox }))
  } catch {
    // Play still works in browsers that disable session storage.
  }
}

export function makeId() {
  // getRandomValues also works on the local HTTP address used by phones.
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function notify() {
  window.dispatchEvent(new CustomEvent('record-sync', { detail: { paused } }))
}

export function isResultPending(id) {
  return outbox.some((record) => record.type === 'result' && record.id === id)
}

export function queueRecords(...records) {
  outbox.push(...records)
  persistSession()
  void syncRecords()
}

export async function syncRecords() {
  if (syncing || !outbox.length) return
  syncing = true
  clearTimeout(retryTimer)

  try {
    while (outbox.length) {
      try {
        await saveRecord(outbox[0])
      } catch (error) {
        if (error.code !== 'invalid_record' && error.code !== 'record_conflict') throw error
        console.error('The server rejected a play record', error)
      }
      outbox.shift()
      persistSession()
      paused = false
      notify()
    }
  } catch {
    paused = true
    notify()
    retryTimer = setTimeout(syncRecords, 3500)
  } finally {
    syncing = false
  }
}
