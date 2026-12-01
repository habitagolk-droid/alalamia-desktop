#!/usr/bin/env node
/**
 * Live integration check against a real platform-core instance.
 *
 * It exercises exactly the routes the desktop client calls, including the failure paths the
 * UI depends on. Credentials come from the environment and are never written anywhere.
 *
 * Usage:
 *   ALALAMIA_API_BASE_URL=http://127.0.0.1:8000 \
 *   ALALAMIA_TEST_EMAIL=agent@example.invalid \
 *   ALALAMIA_TEST_PASSWORD=change-me \
 *   node scripts/verify-backend-integration.mjs
 */
const BASE = (process.env.ALALAMIA_API_BASE_URL ?? '').replace(/\/$/, '')
const EMAIL = process.env.ALALAMIA_TEST_EMAIL ?? ''
const PASSWORD = process.env.ALALAMIA_TEST_PASSWORD ?? ''

if (!BASE || !EMAIL || !PASSWORD) {
  console.error('ALALAMIA_API_BASE_URL, ALALAMIA_TEST_EMAIL and ALALAMIA_TEST_PASSWORD are required.')
  process.exit(2)
}

const results = []
const failures = []

function record(name, ok, detail) {
  results.push({ name, ok, detail })
  if (!ok) failures.push(name)
  const mark = ok ? 'PASS' : 'FAIL'
  console.log(`${mark}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function call(method, path, { token, body } = {}) {
  const headers = { accept: 'application/json', 'X-Client-Mode': 'desktop' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { status: response.status, data }
}

const login = await call('POST', '/api/v1/auth/login', { body: { email: EMAIL, password: PASSWORD } })
record('POST /v1/auth/login', login.status === 200 && typeof login.data?.access_token === 'string')
record(
  'login returns a desktop refresh token',
  typeof login.data?.refresh_token === 'string' && login.data?.channel === 'business',
)
const token = login.data?.access_token
if (!token) {
  console.error('Cannot continue without an access token.')
  process.exit(1)
}

const me = await call('GET', '/api/v1/auth/me', { token })
const grants = me.data?.data ?? {}
record('GET /v1/auth/me', me.status === 200)
record('me exposes server-computed permissions', Array.isArray(grants.permissions) && grants.permissions.length > 0,
  `${grants.permissions?.length ?? 0} permissions`)
record('me exposes store memberships', Array.isArray(grants.memberships?.stores) && grants.memberships.stores.length > 0)

const storeId = grants.memberships?.stores?.[0]?.id
const store = `/api/v1/business/stores/${storeId}`

const stores = await call('GET', '/api/v1/business/stores', { token })
record('GET /v1/business/stores', stores.status === 200 && Array.isArray(stores.data?.data))

const conversations = await call('GET', `${store}/conversations`, { token })
const conversationList = conversations.data?.data ?? []
record('GET .../conversations', conversations.status === 200 && Array.isArray(conversationList),
  `${conversationList.length} rows`)

const customers = await call('GET', `${store}/customers`, { token })
record('GET .../customers', customers.status === 200 && Array.isArray(customers.data?.data),
  `${customers.data?.data?.length ?? 0} rows`)

const orders = await call('GET', `${store}/orders`, { token })
record('GET .../orders', orders.status === 200 && Array.isArray(orders.data?.data))

const notifications = await call('GET', `${store}/notifications`, { token })
record('GET .../notifications', notifications.status === 200 && Array.isArray(notifications.data?.data))

const members = await call('GET', `${store}/members`, { token })
record('GET .../members', members.status === 200 && Array.isArray(members.data?.data))

const products = await call('GET', `${store}/products`, { token })
record(
  'GET .../products degrades gracefully until the store is linked',
  products.status === 404 && products.data?.error?.code === 'store_integration_unavailable',
  `status ${products.status}`,
)

const conversationId = conversationList[0]?.id
if (conversationId) {
  const detail = await call('GET', `${store}/conversations/${conversationId}`, { token })
  record('GET .../conversations/{id}', detail.status === 200 && Array.isArray(detail.data?.data?.messages),
    `${detail.data?.data?.messages?.length ?? 0} messages`)

  const reply = await call('POST', `${store}/conversations/${conversationId}/messages`, {
    token,
    body: { body: 'رد اختبار التكامل من تطبيق Desktop' },
  })
  record('POST .../messages (reply)', reply.status === 201 && reply.data?.data?.author_type === 'agent')

  const handoff = await call('POST', `${store}/conversations/${conversationId}/handoff`, {
    token,
    body: { user_id: grants.id },
  })
  record('POST .../handoff (assign)', handoff.status === 200 && handoff.data?.data?.assigned_user_id === grants.id)
} else {
  record('conversation detail/reply/handoff', false, 'no conversation available in the fixture store')
}

const unauthorized = await call('GET', `${store}/conversations`, { token: 'not-a-real-token' })
record('401 on an invalid access token', unauthorized.status === 401)

const missingStore = await call('GET', '/api/v1/business/stores/01missingstore00000000000000/conversations', { token })
record('404 store_not_found for an unknown store', missingStore.status === 404)

const validation = conversationId
  ? await call('POST', `${store}/conversations/${conversationId}/messages`, { token, body: { body: '' } })
  : { status: 0 }
record('422 validation error for an empty reply', validation.status === 422)

const refreshed = await call('POST', '/api/v1/auth/refresh', { body: { refresh_token: login.data.refresh_token } })
record(
  'POST /v1/auth/refresh rotates the pair',
  refreshed.status === 200 && refreshed.data?.refresh_token !== login.data.refresh_token,
)

const rotatedAccess = refreshed.data?.access_token
const logout = await call('POST', '/api/v1/auth/logout', { token: rotatedAccess })
record('POST /v1/auth/logout', logout.status === 200 && logout.data?.data?.signed_out === true, `status ${logout.status}`)

const afterLogout = await call('GET', '/api/v1/auth/me', { token: rotatedAccess })
record('access token is rejected after logout', afterLogout.status === 401)

const reused = await call('POST', '/api/v1/auth/refresh', { body: { refresh_token: login.data.refresh_token } })
record(
  'a rotated (or revoked) refresh token cannot be replayed',
  reused.status === 401 || reused.status === 429,
  `status ${reused.status}`,
)

console.log(`
${results.filter((entry) => entry.ok).length}/${results.length} checks passed`)
if (failures.length > 0) {
  console.error(`Failed: ${failures.join(', ')}`)
  process.exit(1)
}
