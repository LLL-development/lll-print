import type { Account } from './data/types'

/**
 * Who is signed in, for as long as this tab is open.
 *
 * <p>The token is kept in the tab's own storage so that refreshing the page
 * does not sign you out. It is not kept in a cookie: a cookie would be sent by
 * the browser on its own, and this token is sent deliberately by our own code
 * on each request.
 *
 * <p>Closing the tab ends it. Signing out ends it on the server too, which is
 * what makes signing out actually mean something.
 */

const TOKEN = 'lll-print.desk.token'

const ACCOUNT = 'lll-print.desk.account'

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  }
  catch {
    // Private windows and locked-down browsers both throw rather than refuse.
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key)
    }
    else {
      window.sessionStorage.setItem(key, value)
    }
  }
  catch {
    // Not being able to remember across a refresh is a small loss, not a fault.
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
}
