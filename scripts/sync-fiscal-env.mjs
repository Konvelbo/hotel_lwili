import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const FISCAL_KEYS = [
  'HOTEL_LEGAL_FORM',
  'HOTEL_LEGAL_NAME',
  'HOTEL_IFU',
  'HOTEL_RCCM',
  'HOTEL_TAX_REGIME',
  'HOTEL_TAX_OFFICE',
  'HOTEL_VAT_ENABLED',
  'HOTEL_VAT_RATE_PCT',
  'HOTEL_VAT_EXEMPT_REASON',
  'HOTEL_GEO_ADDRESS',
  'HOTEL_CADASTRAL_ADDRESS',
  'HOTEL_POSTAL_ADDRESS',
  'HOTEL_BANK_DETAILS',
  'HOTEL_INVOICE_PREFIX',
]

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}
  const content = fs.readFileSync(filePath, 'utf8')
  const map = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    map[key] = val
  }
  return map
}

const cwd = process.cwd()
const isProd = process.argv.includes('--prod')
const envData = {
  ...parseEnvFile(path.join(cwd, '.env')),
  ...parseEnvFile(path.join(cwd, '.env.local')),
}

const convexMainJs = path.join(cwd, 'node_modules', 'convex', 'bin', 'main.js')

let synced = 0
for (const key of FISCAL_KEYS) {
  if (!(key in envData)) continue
  const value = envData[key]
  if (!value) continue

  const cliArgs = ['env', 'set']
  if (isProd) cliArgs.push('--prod')
  cliArgs.push(key, value)

  const res = fs.existsSync(convexMainJs)
    ? spawnSync(process.execPath, [convexMainJs, ...cliArgs], {
        cwd,
        stdio: 'inherit',
        shell: false,
      })
    : spawnSync('npx', ['convex', ...cliArgs], {
        cwd,
        stdio: 'inherit',
        shell: false,
      })

  if (res.status !== 0) {
    console.error(`Échec lors de la synchronisation de ${key}`)
    process.exit(res.status ?? 1)
  }
  synced += 1
}

console.log(
  `\n✓ ${synced} variable(s) fiscale(s) DGI synchronisée(s) vers Convex${isProd ? ' (PROD)' : ' (DEV)'}.`,
)
