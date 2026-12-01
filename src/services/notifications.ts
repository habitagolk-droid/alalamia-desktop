import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Read-only notifications feed for the marketing module. */
export class NotificationsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('notifications.list', { ...options, pathParams: { store: storeId } })
  }

  detail<T = unknown>(storeId: string, notificationId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('notifications.detail', {
      ...options,
      pathParams: { store: storeId, notification: notificationId },
    })
  }
}
