import { z } from 'zod'

const common = { scopeId: z.string(), label: z.string().optional() }
const measured = z.object({
  ...common,
  status: z.enum(['fresh', 'stale']),
  totalBytes: z.string().regex(/^[1-9]\d*$/),
  availableBytes: z.string().regex(/^\d+$/),
  availablePercent: z.number().min(0).max(100),
  observedAt: z.iso.datetime(),
  message: z.string().optional(),
})
export const diskTelemetry = z.object({
  sources: z.array(z.object({ id: z.string(), label: z.string() })),
  reading: z.union([measured, z.object({ ...common, status: z.literal('unavailable'), message: z.string() })]),
})
export type ReservoirTelemetry = z.infer<typeof diskTelemetry>

export function formatDiskBytes(bytes: string) {
  const value = BigInt(bytes)
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB']
  let unit = 0
  let scale = 1n
  while (unit < units.length - 1 && value >= scale * 1024n) {
    scale *= 1024n
    unit++
  }
  const tenths = (value * 10n + scale / 2n) / scale
  return `${tenths / 10n}${tenths % 10n ? '.' + String(tenths % 10n) : ''} ${units[unit]}`
}
