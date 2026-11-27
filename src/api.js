async function request(path, options) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 6000)
  try {
    const response = await fetch(path, { ...options, cache: 'no-store', signal: controller.signal })
    const data = await response.json()
    if (!response.ok) throw Object.assign(new Error('Request failed'), { code: data.code })
    return data
  } finally {
    clearTimeout(timeout)
  }
}

export function saveRecord(record) {
  return request('/api/records', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  })
}

export function getRecords() {
  return request('/api/records')
}

export function getPrize(code) {
  return request('/api/prizes/' + encodeURIComponent(code))
}

export function redeemPrize(code) {
  return request('/api/prizes/' + encodeURIComponent(code), { method: 'POST' })
}
