import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// The screens are tested as the shop's owner, who may open everything, unless
// a test signs in as somebody else.
beforeEach(() => {
  window.localStorage.setItem('lll-print.desk.account', JSON.stringify({
    id: 1, name: 'Muflih', username: 'admin', role: 'admin', admin: true, grants: [],
  }))
})

afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
  window.localStorage.clear()
})
