import { useQuery } from '@tanstack/react-query'

import { data } from './api/source'

/** The deposit % set in Settings, Pricing rules. Undefined until the server answers. */
export function useDepositPercent(): number | undefined {
  return useQuery({ queryKey: ['deposit-percent'], queryFn: () => data.depositPercent() }).data
}
