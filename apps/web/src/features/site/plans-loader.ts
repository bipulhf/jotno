import type { PublicPlanDto } from '@jotno/shared/types/site'
import { siteGet } from '~/lib/public-api'

/** Plans for the landing and pricing pages, fetched during SSR; an empty list if the API is down. */
export async function loadPublicPlans(): Promise<PublicPlanDto[]> {
  return (await siteGet<{ plans: PublicPlanDto[] }>('/plans')).body?.plans ?? []
}
