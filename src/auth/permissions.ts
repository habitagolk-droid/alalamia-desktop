export class PermissionDeniedError extends Error {
  readonly permission: string

  constructor(permission: string) {
    super(`Missing permission: ${permission}`)
    this.name = 'PermissionDeniedError'
    this.permission = permission
  }
}

/**
 * Deny-by-default permission set. It only ever holds strings the backend session provided;
 * no permission names, roles, wildcards or implicit grants are defined in the client.
 */
export class PermissionPolicy {
  private readonly granted: ReadonlySet<string>

  private constructor(granted: ReadonlySet<string>) {
    this.granted = granted
  }

  static empty(): PermissionPolicy {
    return new PermissionPolicy(new Set<string>())
  }

  static from(permissions: readonly string[]): PermissionPolicy {
    const granted = new Set<string>()
    for (const permission of permissions) {
      if (typeof permission !== 'string' || permission.trim().length === 0) continue
      granted.add(permission.trim())
    }
    return new PermissionPolicy(granted)
  }

  get size(): number {
    return this.granted.size
  }

  can(permission: string): boolean {
    if (typeof permission !== 'string' || permission.trim().length === 0) return false
    return this.granted.has(permission.trim())
  }

  assert(permission: string): void {
    if (!this.can(permission)) throw new PermissionDeniedError(permission)
  }

  snapshot(): readonly string[] {
    return [...this.granted].sort()
  }
}
