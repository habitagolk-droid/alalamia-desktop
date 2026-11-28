import { describe, expect, it } from 'vitest'
import {
  DOCUMENTED_DEVICE_ACTIONS,
  evaluateDeviceAction,
  isDocumentedDeviceAction,
} from '@/operations/devicePolicy'

describe('device action policy', () => {
  it('allows only the documented record actions', () => {
    for (const action of DOCUMENTED_DEVICE_ACTIONS) {
      expect(isDocumentedDeviceAction(action)).toBe(true)
      expect(evaluateDeviceAction(action)).toEqual({ allowed: true, action })
    }
  })

  it('rejects undocumented remote-control or execution capabilities', () => {
    const rejected = ['executeCommand', 'remoteControl', 'screenView', 'shell', 'reboot', 'delete']
    for (const action of rejected) {
      expect(isDocumentedDeviceAction(action)).toBe(false)
      expect(evaluateDeviceAction(action)).toEqual({
        allowed: false,
        reason: 'undocumented-action',
      })
    }
  })
})
