import { useQuery } from '@tanstack/vue-query'
import { invoke } from '@tauri-apps/api/core'
import { isTauriRuntime } from '@/lib/tauri'
import type { AppMetadata } from '@/types/app'

export const APP_METADATA_QUERY_KEY = ['app', 'metadata'] as const

export function useAppMetadataQuery() {
  return useQuery({
    queryKey: APP_METADATA_QUERY_KEY,
    queryFn: () => invoke<AppMetadata>('app_metadata'),
    enabled: isTauriRuntime(),
    staleTime: Infinity,
    retry: false,
  })
}
