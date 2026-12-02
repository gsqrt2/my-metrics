import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useEmailLink } from '@/features/auth/use-email-link'

// Reached from the link in the email-change email (see
// supabase/templates/email_change.html): /confirm-email?token_hash=…&type=email_change
export function ConfirmEmailPage() {
  const link = useEmailLink('email_change')
  const email = link.state === 'valid' ? link.user?.email : undefined

  if (link.state === 'verifying') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Confirming your email address…</h1>
          </CardTitle>
        </CardHeader>
      </Card>
    )
  }

  if (!email) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>This link doesn't work</h1>
          </CardTitle>
          <CardDescription>
            Confirmation links work once and expire after an hour. To try again,
            enter the new address on your profile page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="lg" className="w-full">
            <Link to="/profile">Go to your profile</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Email address changed</h1>
        </CardTitle>
        <CardDescription>
          From now on, you log in with{' '}
          <strong className="text-foreground">{email}</strong>.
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
