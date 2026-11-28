/**
 * Only these device actions are documented for the desktop application. Listing,
 * registering, authorizing and revoking are record operations. Anything resembling
 * remote control or command execution is deliberately rejected.
 */
export const DOCUMENTED_DEVICE_ACTIONS = ['list', 'register', 'authorize', 'revoke'] as const

export type DocumentedDeviceAction = (typeof DOCUMENTED_DEVICE_ACTIONS)[number]

export type DeviceActionDecision =
  | { readonly allowed: true; readonly action: DocumentedDeviceAction }
  | { readonly allowed: false; readonly reason: 'undocumented-action' }

export function isDocumentedDeviceAction(action: string): action is DocumentedDeviceAction {
  return (DOCUMENTED_DEVICE_ACTIONS as readonly string[]).includes(action)
}

export function evaluateDeviceAction(action: string): DeviceActionDecision {
  if (isDocumentedDeviceAction(action)) {
    return { allowed: true, action }
  }
  return { allowed: false, reason: 'undocumented-action' }
}
