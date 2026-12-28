import { useState } from 'react'

import { Button } from '../components/ui/Button'
import { data, runningOnSampleData } from '../lib/api/source'
import type { Account } from '../lib/types'
import { session } from '../lib/session'
import '../styles/sign-in.css'

/**
 * Signing in (FR-10, SEC-1).
 *
 * <p>There is no sign-up and there never will be. The only accounts are the
 * shop's own staff accounts, made by Admin.
 */
export default function SignInScreen({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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

  // The board's "Track your order" link waits until the Track order page exists.
  return (
    <div className="si">
      <div className="reg" aria-hidden="true">
        {['var(--cyan)', 'var(--magenta)', 'var(--yellow)', 'var(--ink-900)'].map(colour => (
          <i key={colour} style={{ background: colour }} />
        ))}
      </div>
      <main>
        <div className="box">
          <div className="mark">
            <div className="word">LLL Print</div>
            <div className="bsub">Order desk</div>
          </div>
          <div>
            <h1>Sign In</h1>
            <p>Enter your username and password to open the order desk.</p>
          </div>

          <form className="form" onSubmit={event => void signIn(event)}>
            <div className="fld">
              <label className="lab" htmlFor="username">Username</label>
              <input
                id="username"
                name="username"
                className="inp"
                autoComplete="username"
                placeholder="e.g. admin"
                value={username}
                onChange={event => setUsername(event.target.value)}
                required
              />
            </div>
            <div className="fld">
              <label className="lab" htmlFor="password">Password</label>
              <div className="pw">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  required
                />
                <Button
                  variant="text"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(shown => !shown)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </Button>
              </div>
            </div>

            {refused !== null && <p className="refused" role="alert">{refused}</p>}

            <Button type="submit" disabled={tryingToSignIn}>
              {tryingToSignIn ? 'Signing In…' : 'Sign In'}
            </Button>
          </form>

          <p className="help">Forgot your password? Ask the shop admin.</p>
          {runningOnSampleData && (
            <p className="help">Sample site: any username and password opens it, and nothing can be saved.</p>
          )}
        </div>
      </main>
      <footer>LLL Print · Order desk</footer>
    </div>
  )
}
