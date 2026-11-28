import { describe, expect, it } from 'vitest'
import { evaluateCampaignSend, type CampaignSendContext } from '@/operations/campaignSafety'

const READY: CampaignSendContext = {
  operationalApproval: true,
  environment: 'production',
  contractRegistered: true,
  channelEnabled: true,
  recipientCount: 25,
}

describe('campaign send policy', () => {
  it('denies by default when operational approval is missing', () => {
    expect(evaluateCampaignSend({ ...READY, operationalApproval: false })).toEqual({
      allowed: false,
      reason: 'operational-approval-missing',
    })
  })

  it('denies outside production environments', () => {
    for (const environment of ['development', 'test', 'staging'] as const) {
      expect(evaluateCampaignSend({ ...READY, environment })).toEqual({
        allowed: false,
        reason: 'non-production',
      })
    }
  })

  it('denies when no verified contract is registered', () => {
    expect(evaluateCampaignSend({ ...READY, contractRegistered: false })).toEqual({
      allowed: false,
      reason: 'contract-missing',
    })
  })

  it('denies when the channel is disabled in the backend integration', () => {
    expect(evaluateCampaignSend({ ...READY, channelEnabled: false })).toEqual({
      allowed: false,
      reason: 'channel-disabled',
    })
  })

  it('denies an empty audience', () => {
    expect(evaluateCampaignSend({ ...READY, recipientCount: 0 })).toEqual({
      allowed: false,
      reason: 'empty-audience',
    })
    for (const recipientCount of [Number.NaN, Number.POSITIVE_INFINITY, 1.5]) {
      expect(evaluateCampaignSend({ ...READY, recipientCount })).toEqual({
        allowed: false,
        reason: 'empty-audience',
      })
    }
  })

  it('denies an invalid schedule date instead of treating it as upcoming', () => {
    expect(evaluateCampaignSend({ ...READY, scheduledAt: new Date('invalid') })).toEqual({
      allowed: false,
      reason: 'invalid-schedule',
    })
  })

  it('denies a schedule in the past', () => {
    const now = new Date(2026, 0, 15, 12, 0, 0, 0)
    expect(
      evaluateCampaignSend({ ...READY, now, scheduledAt: new Date(2026, 0, 15, 11, 59, 0, 0) }),
    ).toEqual({ allowed: false, reason: 'scheduled-in-past' })
  })

  it('allows only when every condition holds', () => {
    const now = new Date(2026, 0, 15, 12, 0, 0, 0)
    expect(evaluateCampaignSend({ ...READY, now })).toEqual({ allowed: true, reason: 'allowed' })
    expect(
      evaluateCampaignSend({ ...READY, now, scheduledAt: new Date(2026, 0, 15, 13, 0, 0, 0) }),
    ).toEqual({ allowed: true, reason: 'allowed' })
  })
})
