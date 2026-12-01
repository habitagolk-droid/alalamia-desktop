import type { ApiClient } from '@/api/client'
import { VERIFIED_CONTRACTS, type ContractRegistry } from '@/api/contracts'
import { ConversationsService } from './conversations'
import { CustomersService } from './customers'
import { DirectoryService } from './directory'
import { NotificationsService } from './notifications'
import { OrdersService } from './orders'
import { ProductsService } from './products'
import { ReportsService } from './reports'
import { IntegrationsService } from './integrations'
import { PlatformService } from './platform'

export interface DomainServices {
  orders: OrdersService
  products: ProductsService
  customers: CustomersService
  conversations: ConversationsService
  directory: DirectoryService
  notifications: NotificationsService
  reports: ReportsService
  integrations: IntegrationsService
  platform: PlatformService
}

export function createDomainServices(
  client: ApiClient,
  contracts: ContractRegistry = VERIFIED_CONTRACTS,
): DomainServices {
  return {
    orders: new OrdersService(client, contracts),
    products: new ProductsService(client, contracts),
    customers: new CustomersService(client, contracts),
    conversations: new ConversationsService(client, contracts),
    directory: new DirectoryService(client, contracts),
    notifications: new NotificationsService(client, contracts),
    reports: new ReportsService(client, contracts),
    integrations: new IntegrationsService(client, contracts),
    platform: new PlatformService(client, contracts),
  }
}
