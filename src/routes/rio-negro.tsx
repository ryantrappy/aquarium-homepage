import { createFileRoute } from '@tanstack/react-router'
import { ReefHome, getServerRuntimeConfig } from './index'

export const Route = createFileRoute('/rio-negro')({
  loader: () => getServerRuntimeConfig(),
  component: RioNegroTankRoute,
})

function RioNegroTankRoute() {
  const runtimeConfig = Route.useLoaderData()
  return (
    <ReefHome
      routeHabitat="rio-negro"
      serverDefaultHabitat={runtimeConfig.defaultHabitat}
      serverDefaultQuality={runtimeConfig.defaultReefQuality}
      serverDefaultQualitySource={runtimeConfig.defaultReefQualitySource}
    />
  )
}
