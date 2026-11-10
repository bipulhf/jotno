import { createFileRoute } from '@tanstack/react-router'
import { AiUsagePage } from '~/features/admin/AiUsagePage'

export const Route = createFileRoute('/admin/ai-usage')({ component: AiUsagePage })
