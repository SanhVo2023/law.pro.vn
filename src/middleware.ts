import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'

export default createMiddleware(routing)

// Keep locale routing in the Edge middleware supported by OpenNext on Workers.
// The adapter's Node proxy runtime is currently experimental.
export const config = {
  matcher: [
    // Match all pathnames except for
    // - … if they start with `/api`, `/admin`, `/_next`
    // - … the ones containing a dot (e.g. `favicon.ico`)
    '/((?!api|admin|_next|.*\\..*).*)',
  ],
}
