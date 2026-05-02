'use client'

import useSWR from 'swr'
import type { Cluster } from '@/lib/types'

const fetcher = (url: string) => fetch(url).then(res => res.json())

export function useClusters() {
  const { data, error, isLoading } = useSWR<{ clusters: Cluster[] }>(
    '/api/sheets/clusters',
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  )

  return {
    clusters: data?.clusters ?? [],
    isLoading,
    isError: error,
  }
}
