import type { Account } from './types'

/**
 * Who is signed in, shared by every tab of this browser.
 *
 * <p>The token is kept in the browser's own storage for this site
 * (localStorage), so a new tab or a refresh is already signed in. Closing the
 * browser does not sign out: the sign in lasts until Sign out, or until the
 * server's 12-hour limit ends it. It is not kept in a cookie: a cookie would be
 * sent by the browser on its own, and this token is sent deliberately by our
 * own code on each request.
 *
 * <p>Signing out ends it on the server too, which is what makes signing out
 * actually mean something, and removes it here, which every other open tab
 * hears about ({@link session.onChange}) and signs out as well.
 */

const TOKEN = 'lll-print.desk.token'

const ACCOUNT = 'lll-print.desk.account'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  }
  catch {
    // Private windows and locked-down browsers both throw rather than refuse.
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    }
    else {
      window.localStorage.setItem(key, value)
    }
  }
  catch {
    // Not being able to remember across tabs is a small loss, not a fault.
  }
}

export const session = {
  token(): string | null {
    return read(TOKEN)
  },

  account(): Account | null {
    const stored = read(ACCOUNT)
    if (stored === null) {
      return null
    }
    try {
      return JSON.parse(stored) as Account
    }
    catch {
      return null
    }
  },

  began(token: string, account: Account): void {
    write(TOKEN, token)
    write(ACCOUNT, JSON.stringify(account))
  },

  ended(): void {
    write(TOKEN, null)
    write(ACCOUNT, null)
  },

  /**
   * Tells this tab when another tab signs in or out. The browser sends the
   * "storage" event only to the other tabs, never to the one that changed it.
   * Answers the unsubscribe.
   */
  onChange(heard: () => void): () => void {
    const listener = (event: StorageEvent) => {
      // A null key means the whole storage was cleared.
      if (event.key === null || event.key === TOKEN || event.key === ACCOUNT) {
        heard()
      }
    }
    window.addEventListener('storage', listener)
    return () => window.removeEventListener('storage', listener)
  },
}
