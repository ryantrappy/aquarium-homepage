import { createFileRoute } from '@tanstack/react-router'
import { ReefHome, getServerRuntimeConfig } from './index'

export const Route = createFileRoute('/reef')({
  loader: () => getServerRuntimeConfig(),
  component: ReefTankRoute,
})

function ReefTankRoute() {
  const runtimeConfig = Route.useLoaderData()
  return (
    <ReefHome
      routeHabitat="reef"
      serverDefaultHabitat={runtimeConfig.defaultHabitat}
      serverDefaultQuality={runtimeConfig.defaultReefQuality}
      serverDefaultQualitySource={runtimeConfig.defaultReefQualitySource}
    />
  )
}
