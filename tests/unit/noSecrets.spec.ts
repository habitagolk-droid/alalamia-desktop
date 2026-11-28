import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const SOURCE_ROOT = join(ROOT, 'src')
const CODE_FILE = /\.(?:ts|vue|js|json|css)$/

function walk(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory)) {
    const fullPath = join(directory, entry)
    if (statSync(fullPath).isDirectory()) files.push(...walk(fullPath))
    else if (CODE_FILE.test(entry)) files.push(fullPath)
  }
  return files
}

const SOURCE_FILES = walk(SOURCE_ROOT)

const SECRET_PATTERNS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: 'private key', pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: 'GitHub token', pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { name: 'AWS access key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Slack token', pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'provider key', pattern: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { name: 'literal bearer token', pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}\b/ },
]

const CREDENTIAL_STORAGE = [
  /localStorage\.setItem\(\s*['"][^'"]*(?:token|password|secret|session)/i,
  /sessionStorage\.setItem\(\s*['"][^'"]*(?:token|password|secret|session)/i,
  /document\.cookie\s*=/,
]

describe('repository secret guard', () => {
  it('scans the source tree', () => {
    expect(SOURCE_FILES.length).toBeGreaterThan(20)
  })

  it('contains no hardcoded credentials or private keys', () => {
    for (const file of SOURCE_FILES) {
      const text = readFileSync(file, 'utf8')
      for (const { name, pattern } of SECRET_PATTERNS) {
        expect(pattern.test(text), `${name} found in ${relative(ROOT, file)}`).toBe(false)
      }
    }
  })

  it('does not persist credentials in browser storage', () => {
    for (const file of SOURCE_FILES) {
      const text = readFileSync(file, 'utf8')
      for (const pattern of CREDENTIAL_STORAGE) {
        expect(pattern.test(text), `credential storage found in ${relative(ROOT, file)}`).toBe(false)
      }
    }
  })

  it('keeps environment files out of version control and the example value-free', () => {
    const ignore = readFileSync(join(ROOT, '.gitignore'), 'utf8')
    expect(ignore).toMatch(/^\.env$/m)
    expect(ignore).toMatch(/^\.env\.\*$/m)
    expect(ignore).toMatch(/^!\.env\.example$/m)

    const example = readFileSync(join(ROOT, '.env.example'), 'utf8')
    expect(example).toMatch(/^VITE_ALALAMIA_API_BASE_URL=$/m)
  })
})
