import { z } from 'zod'
import { REEF_FISH } from './fish'

export const serviceUrlSchema = z.string().trim().refine((value) => {
  if (value === '') return true
  try {
    const url = new URL(value)
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}, 'Enter a complete http:// or https:// address without a username or password.')

export const MAX_SERVICE_CATEGORY_LENGTH = 24

export const serviceCategorySchema = z
  .string()
  .trim()
  .max(MAX_SERVICE_CATEGORY_LENGTH, `Use a category of ${MAX_SERVICE_CATEGORY_LENGTH} characters or fewer.`)
  .transform((value) => (value.length > 0 ? value : undefined))
  .optional()

export const serviceConfigSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(80),
  url: serviceUrlSchema,
  fishId: z.string().refine((id) => REEF_FISH.some((fish) => fish.id === id), 'Choose a reef fish from the catalog.'),
  category: serviceCategorySchema,
  isExample: z.boolean().optional().default(false),
  requiresAuth: z.boolean().optional(),
}).strict()

export const serviceListSchema = z.array(serviceConfigSchema).superRefine((services, context) => {
  const seen = new Set<string>()
  const uniqueFishServices = new Set<string>()
  services.forEach((service, index) => {
    if (seen.has(service.id)) {
      context.addIssue({ code: 'custom', path: [index, 'id'], message: 'Service IDs must be unique.' })
    }
    seen.add(service.id)
    const species = REEF_FISH.find((fish) => fish.id === service.fishId)
    if (species?.uniqueService && uniqueFishServices.has(species.id)) {
      context.addIssue({ code: 'custom', path: [index, 'fishId'], message: 'A cave-resident species can be assigned to only one service.' })
    }
    if (species?.uniqueService) uniqueFishServices.add(species.id)
  })
})

export const serviceDraftSchema = serviceConfigSchema.omit({ id: true, isExample: true })

export const sharedConfigSchema = z.object({
  version: z.literal(1),
  mode: z.literal('reef'),
  services: serviceListSchema,
}).strict()

export type SharedConfig = z.infer<typeof sharedConfigSchema>
