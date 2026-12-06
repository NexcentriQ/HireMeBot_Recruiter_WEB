/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `local` | `development` | `production`. Validated at build time. */
  readonly VITE_APP_ENV?: string
  readonly VITE_API_BASE_URL?: string
  readonly VITE_USE_MOCK_API?: string
  readonly VITE_DEV_RECRUITER_ID?: string
  readonly VITE_COGNITO_USER_POOL_ID?: string
  readonly VITE_COGNITO_CLIENT_ID?: string
  readonly VITE_COGNITO_DOMAIN?: string
  readonly VITE_COGNITO_REDIRECT_URL?: string
  /** Legacy alias of VITE_COGNITO_REDIRECT_URL (still read by src/lib/env.ts). */
  readonly VITE_COGNITO_REDIRECT_URI?: string
  readonly VITE_COGNITO_SIGNOUT_URL?: string
  /** Legacy alias of VITE_COGNITO_SIGNOUT_URL (still read by src/lib/env.ts). */
  readonly VITE_COGNITO_LOGOUT_URI?: string
  readonly VITE_TERMS_URL?: string
}
