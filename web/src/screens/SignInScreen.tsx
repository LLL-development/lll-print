import { useState } from 'react'
import { Building2 } from 'lucide-react'

import { data, runningOnSampleData } from '../lib/api/source'
import type { Account } from '../lib/types'
import { session } from '../lib/session'

/**
 * Signing in (FR-10, SEC-1).
 *
 * <p>There is no sign-up and there never will be. The only accounts are the
 * shop's own staff accounts, made by Admin.
 */
export default function SignInScreen({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [refused, setRefused] = useState<string | null>(null)
  const [tryingToSignIn, setTryingToSignIn] = useState(false)

  async function signIn(event: React.FormEvent) {
    event.preventDefault()
    setRefused(null)
    setTryingToSignIn(true)
    try {
      const signedIn = await data.signIn(username.trim(), password)
      session.began(signedIn.token, signedIn.account)
      onSignedIn(signedIn.account)
    }
    catch (notSignedIn) {
      setRefused(
        notSignedIn instanceof Error
          ? notSignedIn.message
          : 'That did not work. Try again.',
      )
    }
    finally {
      setTryingToSignIn(false)
    }
  }

  return (
    <div className="sign-in-page">
      <form className="sign-in card" onSubmit={event => void signIn(event)}>
        <span className="sign-in-mark" aria-hidden="true"><Building2 size={24} /></span>
        <h1>LLL Print</h1>
        <p className="quiet">Sign in to the order desk.</p>

        <label htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={event => setUsername(event.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          required
        />

        {refused !== null && <p className="notice notice-refused">{refused}</p>}

        <button type="submit" className="primary" disabled={tryingToSignIn}>
          {tryingToSignIn ? 'Signing in…' : 'Sign in'}
        </button>

        {runningOnSampleData && (
          <p className="quiet">
            This is the sample site. Any username and password opens it, and nothing
            can be saved.
          </p>
        )}
      </form>
    </div>
  )
}
