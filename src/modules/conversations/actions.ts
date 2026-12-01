import { domainServices } from '@/api'

/** Write operations a conversation pane can perform; injectable so tests never hit the network. */
export interface ConversationActions {
  reply(storeId: string, conversationId: string, body: string): Promise<unknown>
  assign(storeId: string, conversationId: string, userId: string): Promise<unknown>
  close(storeId: string, conversationId: string): Promise<unknown>
  reopen(storeId: string, conversationId: string): Promise<unknown>
  setPriority(storeId: string, conversationId: string, priority: string): Promise<unknown>
}

export function createProductionConversationActions(): ConversationActions {
  return {
    reply: (storeId, id, body) => domainServices.conversations.reply(id, body, { storeId }),
    assign: (storeId, id, userId) => domainServices.conversations.assign(id, userId, { storeId }),
    close: (storeId, id) => domainServices.conversations.close(id, { storeId }),
    reopen: (storeId, id) => domainServices.conversations.reopen(id, { storeId }),
    setPriority: (storeId, id, priority) => domainServices.conversations.setPriority(id, priority, { storeId }),
  }
}
