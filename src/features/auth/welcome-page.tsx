import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'

import { FormField } from '@/components/form-field'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { MIN_PASSWORD_LENGTH } from '@/features/auth/schemas'
import { useEmailLink } from '@/features/auth/use-email-link'
import {
  MAX_DISPLAY_NAME_LENGTH,
  welcomeSchema,
  type WelcomeValues,
} from '@/features/profile/schemas'
import { supabase } from '@/lib/supabase'

// Reached from the link in the invite email the operator sends from the
// Supabase dashboard (see supabase/templates/invite.html):
// /welcome?token_hash=…&type=invite. The link signs the new user in; here
// they choose their name and their first password (FR-1).
export function WelcomePage() {
  const link = useEmailLink('invite', { afterReload: true })
  const [done, setDone] = useState(false)

  if (link.state === 'verifying') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Checking your link…</h1>
          </CardTitle>
        </CardHeader>
      </Card>
    )
  }

  if (link.state === 'invalid' || !link.user) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>This link doesn't work</h1>
          </CardTitle>
          <CardDescription>
            Invite links work once and expire after an hour. If you've already
            set up your account, log in. Otherwise, ask the person who invited
            you for a new link.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg" className="w-full">
            <Link to="/login">Go to login</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (done) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>You're all set</h1>
          </CardTitle>
          <CardDescription>
            Your account is ready and you're logged in. Next time, log in with
            your email address and this password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg" className="w-full">
            <Link to="/logbooks">Continue to your logbooks</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return <SetUpAccount user={link.user} onDone={() => setDone(true)} />
}

function SetUpAccount({ user, onDone }: { user: User; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<WelcomeValues>({
    resolver: zodResolver(welcomeSchema),
    defaultValues: {
      displayName:
        (user.user_metadata.display_name as string | undefined) ?? '',
      password: '',
      confirm: '',
    },
  })
  const { errors, isSubmitting } = form.formState

  // The name first: if the password then fails, sending again is harmless.
  const onSubmit = form.handleSubmit(async ({ displayName, password }) => {
    setError(null)
    const profile = await supabase
      .from('profiles')
      .update({ display_name: displayName })
      .eq('id', user.id)
    const { error } = profile.error
      ? profile
      : await supabase.auth.updateUser({ password })
    if (error) {
      setError(
        'code' in error && error.code === 'weak_password'
          ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
          : 'Saving failed. Please try again.',
      )
      return
    }
    await queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
    onDone()
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Welcome to my-metrics</h1>
        </CardTitle>
        <CardDescription>
          Set up your account for{' '}
          <strong className="text-foreground">{user.email}</strong>: the name
          other members see in shared logbooks, and a password of at least{' '}
          {MIN_PASSWORD_LENGTH} characters.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FormField
            id="display-name"
            label="Your name"
            autoComplete="name"
            maxLength={MAX_DISPLAY_NAME_LENGTH}
            error={errors.displayName?.message}
            {...form.register('displayName')}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...form.register('password')}
          />
          <FormField
            id="confirm"
            label="Repeat password"
            type="password"
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...form.register('confirm')}
          />
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Set up account'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
