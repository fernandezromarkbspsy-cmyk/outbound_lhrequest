'use client'

import useSWR from 'swr'
import { POLLING_INTERVAL } from '@/lib/constants'
import type { LineHaulRequest, RequestStatus } from '@/lib/types'

const fetcher = (url: string) => fetch(url).then(res => res.json())

interface UseRequestsOptions {
  status?: RequestStatus
  dateFrom?: string
  dateTo?: string
  plateNumber?: string
}

export function useRequests(options?: UseRequestsOptions) {
  const params = new URLSearchParams()
  
  if (options?.status) params.append('status', options.status)
  if (options?.dateFrom) params.append('dateFrom', options.dateFrom)
  if (options?.dateTo) params.append('dateTo', options.dateTo)
  if (options?.plateNumber) params.append('plateNumber', options.plateNumber)

  const queryString = params.toString()
  const url = `/api/sheets/requests${queryString ? `?${queryString}` : ''}`

  const { data, error, isLoading, mutate } = useSWR<{ requests: LineHaulRequest[] }>(
    url,
    fetcher,
    {
      refreshInterval: POLLING_INTERVAL,
      revalidateOnFocus: true,
      dedupingInterval: 2000,
    }
  )

  return {
    requests: data?.requests ?? [],
    isLoading,
    isError: error,
    mutate,
  }
}
