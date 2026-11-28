export type CampaignEnvironment = 'development' | 'test' | 'staging' | 'production'

export type CampaignSendBlockReason =
  | 'operational-approval-missing'
  | 'non-production'
  | 'contract-missing'
  | 'channel-disabled'
  | 'empty-audience'
  | 'invalid-schedule'
  | 'scheduled-in-past'

export interface CampaignSendContext {
  readonly operationalApproval: boolean
  readonly environment: CampaignEnvironment
  readonly contractRegistered: boolean
  readonly channelEnabled: boolean
  readonly recipientCount: number
  readonly scheduledAt?: Date
  readonly now?: Date
}

export type CampaignSendDecision =
  | { readonly allowed: true; readonly reason: 'allowed' }
  | { readonly allowed: false; readonly reason: CampaignSendBlockReason }

/**
 * Deny-by-default policy for real campaign sends. The UI may still create drafts and
 * preview audiences; nothing may leave the application unless every condition holds,
 * including a separate operational approval.
 */
export function evaluateCampaignSend(context: CampaignSendContext): CampaignSendDecision {
  if (!context.operationalApproval) {
    return { allowed: false, reason: 'operational-approval-missing' }
  }
  if (context.environment !== 'production') {
    return { allowed: false, reason: 'non-production' }
  }
  if (!context.contractRegistered) {
    return { allowed: false, reason: 'contract-missing' }
  }
  if (!context.channelEnabled) {
    return { allowed: false, reason: 'channel-disabled' }
  }
  if (!Number.isInteger(context.recipientCount) || context.recipientCount <= 0) {
    return { allowed: false, reason: 'empty-audience' }
  }
  if (context.scheduledAt !== undefined) {
    if (Number.isNaN(context.scheduledAt.getTime())) {
      return { allowed: false, reason: 'invalid-schedule' }
    }
    const now = context.now ?? new Date()
    if (context.scheduledAt.getTime() < now.getTime()) {
      return { allowed: false, reason: 'scheduled-in-past' }
    }
  }
  return { allowed: true, reason: 'allowed' }
}
