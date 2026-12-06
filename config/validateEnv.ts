/**
 * Build-time environment validation (runs in Node from vite.config.ts; never
 * bundled into the app).
 *
 * The expected environment is derived from the Vite MODE, never from
 * VITE_APP_ENV, so a wrong or missing VITE_APP_ENV cannot make a build pass.
 * Error messages name variables only; actual values are never printed.
 */

export type AppEnvName = 'local' | 'development' | 'production'

/** Vite mode -> application environment. */
const MODE_TO_APP_ENV: Record<string, AppEnvName> = {
  localdev: 'local',
  development: 'development',
  production: 'production',
}

/** Application-specific auth paths. Sign-out lands on /login (registered on the Cognito app client). */
const CALLBACK_PATH = '/auth/callback'
const SIGNOUT_PATH = '/login'

const DEPLOYED = {
  development: {
    frontendUrl: 'https://recruiter-dev.copilotnora.com',
    apiUrl: 'https://api-dev.copilotnora.com',
  },
  production: {
    frontendUrl: 'https://recruiter.copilotnora.com',
    apiUrl: 'https://api.copilotnora.com',
  },
} as const

type DeployedEnvName = keyof typeof DEPLOYED

/** Variables that must be present and non-empty in a deployed build. */
const REQUIRED_DEPLOYED = [
  'VITE_APP_ENV',
  'VITE_API_BASE_URL',
  'VITE_COGNITO_USER_POOL_ID',
  'VITE_COGNITO_CLIENT_ID',
  'VITE_COGNITO_DOMAIN',
  'VITE_COGNITO_REDIRECT_URL',
  'VITE_COGNITO_SIGNOUT_URL',
] as const

export type EnvSource = Record<string, string | undefined>

export function isDeployedMode(mode: string): boolean {
  const appEnv = MODE_TO_APP_ENV[mode]
  return appEnv === 'development' || appEnv === 'production'
}

function hostOf(url: string): string {
  return new URL(url).host
}

function hostPattern(host: string): RegExp {
  const escaped = host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![a-z0-9-])${escaped}(?![a-z0-9-])`, 'i')
}

const LOCALHOST_PATTERN =
  /(?<![a-z0-9-])(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?![a-z0-9-])/i

function validateLocal(env: EnvSource): string[] {
  const errors: string[] = []
  if ((env.VITE_APP_ENV ?? '').trim() !== 'local') {
    errors.push(
      "VITE_APP_ENV must be 'local' in the 'localdev' mode. Add VITE_APP_ENV=local to .env.localdev.local."
    )
  }
  return errors
}

function validateDeployed(mode: string, name: DeployedEnvName, env: EnvSource): string[] {
  const errors: string[] = []
  const target = DEPLOYED[name]
  const other = DEPLOYED[name === 'development' ? 'production' : 'development']
  const otherLabel = name === 'development' ? 'PROD' : 'DEV'
  const label = name === 'development' ? 'DEV' : 'PROD'

  for (const key of REQUIRED_DEPLOYED) {
    if (!(env[key] ?? '').trim()) {
      errors.push(`${key} is missing or empty. Set it in Cloudflare Pages (${label}).`)
    }
  }

  const present = (key: string) => Boolean((env[key] ?? '').trim())

  if (present('VITE_APP_ENV') && env.VITE_APP_ENV!.trim() !== name) {
    errors.push(`VITE_APP_ENV must be '${name}' for --mode ${mode}.`)
  }

  const exact: Array<[string, string]> = [
    ['VITE_API_BASE_URL', target.apiUrl],
    ['VITE_COGNITO_REDIRECT_URL', `${target.frontendUrl}${CALLBACK_PATH}`],
    ['VITE_COGNITO_SIGNOUT_URL', `${target.frontendUrl}${SIGNOUT_PATH}`],
  ]
  for (const [key, expected] of exact) {
    if (present(key) && env[key]!.trim() !== expected) {
      errors.push(`${key} must be exactly ${expected} for ${label} builds.`)
    }
  }

  const localOnly: Array<[string, boolean]> = [
    ['VITE_USE_MOCK_API', (env.VITE_USE_MOCK_API ?? '').trim().toLowerCase() === 'true'],
    ['VITE_DEV_RECRUITER_ID', present('VITE_DEV_RECRUITER_ID')],
  ]
  for (const [key, offending] of localOnly) {
    if (offending) {
      errors.push(`${key} is a LOCAL-only setting and must not be set in ${label} builds.`)
    }
  }

  const otherPatterns = [other.frontendUrl, other.apiUrl].map((u) => hostPattern(hostOf(u)))
  for (const key of Object.keys(env).filter((k) => k.startsWith('VITE_')).sort()) {
    const value = env[key] ?? ''
    if (LOCALHOST_PATTERN.test(value)) {
      errors.push(`${key} points at localhost, which is not allowed in ${label} builds.`)
    }
    if (otherPatterns.some((p) => p.test(value))) {
      errors.push(`${key} points at the ${otherLabel} environment, which is not allowed in ${label} builds.`)
    }
  }

  return errors
}

/** Returns a list of problems (empty when valid). */
export function validateEnv(mode: string, env: EnvSource): string[] {
  const appEnv = MODE_TO_APP_ENV[mode]
  if (!appEnv) {
    return [
      `Unsupported Vite mode '${mode}'. Use 'localdev' (npm run dev), 'development' (npm run build:dev) or 'production' (npm run build:prod).`,
    ]
  }
  return appEnv === 'local' ? validateLocal(env) : validateDeployed(mode, appEnv, env)
}

/** Throws one error listing every problem; used to fail the build/dev server. */
export function assertValidEnv(mode: string, env: EnvSource): void {
  const errors = validateEnv(mode, env)
  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration for mode '${mode}':\n` +
        errors.map((e) => `  - ${e}`).join('\n') +
        '\nSee docs/FRONTEND_ENVIRONMENT_AND_DEPLOYMENT.md.'
    )
  }
}
