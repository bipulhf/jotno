import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/app/')({ ssr: false, component: () => <h1>App</h1> })
