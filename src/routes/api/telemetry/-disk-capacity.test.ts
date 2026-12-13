import { describe, expect, it, vi } from 'vitest'
import { createDiskCapacityStore } from '../../../server/disk-capacity'
import { diskTelemetry } from '../../../lib/disk-reservoir'
import { diskCapacityHandlers } from './disk-capacity'

describe('disk capacity endpoint', () => {
  it('exposes stable scopes and exact decimal bytes, with stale last-good values after a failure', async () => {
    const statfs = vi.fn(async () => ({ type: 0xef53n, bsize: 4096n, blocks: 4000000000000n, bavail: 1000000000000n }))
    const store = createDiskCapacityStore({
      platform: 'linux', sources: [{ id: 'media', label: 'Media', directory: '/trusted/media' }],
      stat: async () => ({ dev: 2n, isDirectory: () => true }), statfs,
    })
    const handlers = diskCapacityHandlers(store)
    const request = new Request('http://localhost/api/telemetry/disk-capacity?scope=media')
    const response = await handlers.GET({ request })
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const body = await response.json()
    expect(JSON.stringify(body)).not.toContain('/trusted/')
    expect(diskTelemetry.parse(body)).toMatchObject({
      sources: [{ id: 'media', label: 'Media' }],
      reading: { status: 'fresh', totalBytes: '16384000000000000', availableBytes: '4096000000000000', availablePercent: 25 },
    })
    statfs.mockRejectedValueOnce(new Error('offline'))
    expect(await (await handlers.GET({ request })).json()).toMatchObject({
      reading: { status: 'stale', availablePercent: 25, observedAt: body.reading.observedAt },
    })
    expect(handlers.ANY().status).toBe(405)
    expect((await (await handlers.GET({ request: new Request('http://localhost/?scope=/etc') })).json()).reading.status).toBe('unavailable')
    expect(statfs).toHaveBeenCalledTimes(2)
  })
})
