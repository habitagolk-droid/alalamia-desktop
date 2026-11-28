import type { ApiClient } from '@/api/client'
import { VERIFIED_CONTRACTS, type ContractRegistry } from '@/api/contracts'
import { ConversationsService } from './conversations'
import { CustomersService } from './customers'
import { OrdersService } from './orders'
import { ProductsService } from './products'

export interface DomainServices {
  orders: OrdersService
  products: ProductsService
  customers: CustomersService
  conversations: ConversationsService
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
  }
}
