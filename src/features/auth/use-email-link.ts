import type { EmailOtpType, User } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import { useAuth } from '@/features/auth/use-auth'
import { supabase } from '@/lib/supabase'

export type EmailLink =
  | { state: 'verifying' }
  | { state: 'valid'; user: User | null }
  | { state: 'invalid' }

// Verifies the token in a link from one of the app's emails
// (supabase/templates): /page?token_hash=…&type=…, then removes it from the
// address. The token works once, so it's verified only once (Strict Mode runs
// effects twice). Verifying signs the user in.
//
// `afterReload`: without a token, the link counts as valid when there's a
// session, i.e. it was verified before the page was reloaded.
export function useEmailLink(
  type: EmailOtpType,
  { afterReload = false } = {},
): EmailLink {
  const { status, session } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const tokenHash = searchParams.get('token_hash')
  const [link, setLink] = useState<EmailLink>({ state: 'verifying' })
  const verifyStarted = useRef(false)

  useEffect(() => {
    if (status === 'loading' || verifyStarted.current) return
    verifyStarted.current = true

    if (!tokenHash) {
      setLink(
        afterReload && session
          ? { state: 'valid', user: session.user }
          : { state: 'invalid' },
      )
      return
    }

    supabase.auth
      .verifyOtp({ token_hash: tokenHash, type })
      .then(({ data, error }) => {
        setLink(
          error ? { state: 'invalid' } : { state: 'valid', user: data.user },
        )
        setSearchParams({}, { replace: true })
      })
  }, [status, session, tokenHash, type, afterReload, setSearchParams])

  return link
}
