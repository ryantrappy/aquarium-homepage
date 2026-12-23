import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCpuTemperatureStore } from '../../../server/cpu-temperature'
import {
  createCpuTemperatureGetHandler,
  createCpuTemperatureHandlers,
  DEFAULT_CPU_HWMON_ROOTS,
  resolveCpuHwmonRoots,
} from './cpu-temperature'

const roots: string[] = []

async function makeSource({ chip = 'coretemp', label = 'Package id 0' }: { chip?: string; label?: string } = {}) {
  const rootPath = await mkdtemp(join(tmpdir(), 'reef-cpu-temperature-route-'))
  roots.push(rootPath)
  const hwmonPath = join(rootPath, 'hwmon', 'hwmon4')
  await mkdir(hwmonPath, { recursive: true })
  await writeFile(join(hwmonPath, 'name'), `${chip}\n`)
  await writeFile(join(hwmonPath, 'temp1_label'), `${label}\n`)
  await writeFile(join(hwmonPath, 'temp1_input'), '44750\n')
  await writeFile(join(hwmonPath, 'temp2_label'), 'Core 0\n')
  await writeFile(join(hwmonPath, 'temp2_input'), '46125\n')
  return createCpuTemperatureStore({ rootPath, now: () => 1_800_000_000_000 })
}

afterEach(async () => {
  vi.unstubAllEnvs()
  await Promise.all(roots.splice(0).map((rootPath) => rm(rootPath, { recursive: true, force: true })))
})

describe('CPU temperature API handler', () => {
  it('exposes GET and ANY only, leaving HEAD to the framework GET fallback', async () => {
    const handlers = createCpuTemperatureHandlers(await makeSource())
    expect(Object.keys(handlers).sort()).toEqual(['ANY', 'GET'])
  })

  it.each(['POST', 'PUT', 'DELETE'])('rejects %s with 405 without reading sensors', async (method) => {
    const store = await makeSource()
    const read = vi.spyOn(store, 'read')
    const getSensors = vi.spyOn(store, 'getSensors')
    const handlers = createCpuTemperatureHandlers(store)
    const response = await handlers.ANY({ request: new Request('http://reef-control/api/telemetry/cpu-temperature', { method }) })

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe('GET, HEAD')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    await expect(response.json()).resolves.toEqual({ message: 'Method not allowed.' })
    expect(read).not.toHaveBeenCalled()
    expect(getSensors).not.toHaveBeenCalled()
  })

  it('returns discovered sensors and the selected live measurement without caching', async () => {
    const handler = createCpuTemperatureGetHandler(await makeSource())
    const response = await handler({ request: new Request('http://reef-control/api/telemetry/cpu-temperature?sensorId=coretemp.0%3Acore-0') })

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    await expect(response.json()).resolves.toEqual({
      sensors: [
        { id: 'coretemp.0:core-0', chip: 'coretemp', label: 'Core 0', unit: '°C' },
        { id: 'coretemp.0:package-id-0', chip: 'coretemp', label: 'Package id 0', unit: '°C' },
      ],
      reading: {
        status: 'fresh',
        sensorId: 'coretemp.0:core-0',
        chip: 'coretemp',
        label: 'Core 0',
        value: 46.125,
        unit: '°C',
        observedAt: '2027-01-15T08:00:00.000Z',
        ageMs: 0,
      },
    })
  })

  it('returns AMD sensor descriptors and readings through the API handler', async () => {
    const handler = createCpuTemperatureGetHandler(await makeSource({ chip: 'zenpower', label: 'Tdie' }))
    const response = await handler({ request: new Request('http://reef-control/api/telemetry/cpu-temperature?sensorId=zenpower.0%3Atdie') })
    await expect(response.json()).resolves.toEqual({
      sensors: [{ id: 'zenpower.0:tdie', chip: 'zenpower', label: 'Tdie', unit: '°C' }],
      reading: {
        status: 'fresh', sensorId: 'zenpower.0:tdie', chip: 'zenpower', label: 'Tdie', value: 44.75,
        unit: '°C', observedAt: '2027-01-15T08:00:00.000Z', ageMs: 0,
      },
    })
  })

  it('resolves candidate Docker and Linux sysfs hwmon roots when env is unset or empty, and honors explicit root', () => {
    expect(resolveCpuHwmonRoots({})).toEqual(DEFAULT_CPU_HWMON_ROOTS)
    expect(resolveCpuHwmonRoots({ REEF_CPU_HWMON_ROOT: '' })).toEqual(DEFAULT_CPU_HWMON_ROOTS)
    expect(resolveCpuHwmonRoots({ REEF_CPU_HWMON_ROOT: '   ' })).toEqual(DEFAULT_CPU_HWMON_ROOTS)
    expect(resolveCpuHwmonRoots({ REEF_CPU_HWMON_ROOT: ' /run/custom-sensors ' })).toBe('/run/custom-sensors')
  })

  it('rejects unauthenticated and read-only CPU temperature requests without reading sensors, and allows authenticated users', async () => {
    const store = await makeSource()
    const readSpy = vi.spyOn(store, 'read')
    const sensorsSpy = vi.spyOn(store, 'getSensors')
    const handler = createCpuTemperatureGetHandler(store)

    vi.stubEnv('REEF_AUTH_MODE', 'proxy')
    const unauth = await handler({
      request: new Request('https://aquarium.example.com/api/telemetry/cpu-temperature'),
    })
    expect(unauth.status).toBe(401)
    expect(unauth.headers.get('Cache-Control')).toBe('no-store')
    expect(readSpy).not.toHaveBeenCalled()
    expect(sensorsSpy).not.toHaveBeenCalled()

    const authed = await handler({
      request: new Request('https://aquarium.example.com/api/telemetry/cpu-temperature', {
        headers: { 'Remote-User': 'ryan' },
      }),
    })
    expect(authed.status).toBe(200)
    await expect(authed.json()).resolves.toMatchObject({
      reading: { status: 'fresh', value: 44.75 },
    })

    readSpy.mockClear()
    sensorsSpy.mockClear()
    vi.stubEnv('REEF_READ_ONLY', 'true')
    const readOnly = await handler({
      request: new Request('https://aquarium.example.com/api/telemetry/cpu-temperature', {
        headers: { 'Remote-User': 'ryan' },
      }),
    })
    expect(readOnly.status).toBe(403)
    expect(readSpy).not.toHaveBeenCalled()
    expect(sensorsSpy).not.toHaveBeenCalled()
  })
})
