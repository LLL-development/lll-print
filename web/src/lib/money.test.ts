import { describe, expect, it } from 'vitest'

import { ringgit, senFromTyped, typedFromSen } from './money'

/**
 * Money is whole sen everywhere except on the screen, so this is the one place
 * the dot is put in, and the one place it can go wrong.
 */
describe('money on the screen', () => {
  it('writes the real order as RM 1,734.00', () => {
    expect(ringgit(173400)).toBe('RM 1,734.00')
  })

  it('shows a free option at RM 0.00 rather than as nothing', () => {
    expect(ringgit(0)).toBe('RM 0.00')
  })

  it('shows an option worth less as a minus', () => {
    expect(ringgit(-200)).toBe('- RM 2.00')
  })

  it('reads what was typed into whole sen', () => {
    expect(senFromTyped('50')).toBe(5000)
    expect(senFromTyped('17.50')).toBe(1750)
    expect(senFromTyped('RM 28.00')).toBe(2800)
  })

  it('rounds a half sen up, the way it was typed, not the way floating point holds it', () => {
    expect(senFromTyped('1.005')).toBe(101)
    expect(senFromTyped('0.29')).toBe(29)
    expect(senFromTyped('1,000.50')).toBe(100050)
    expect(senFromTyped('.5')).toBe(50)
  })

  it('treats an empty or unreadable box as nothing rather than refusing', () => {
    expect(senFromTyped('')).toBe(0)
    expect(senFromTyped('abc')).toBe(0)
  })

  it('never loses a sen going out and back', () => {
    for (const sen of [0, 1, 99, 173400, 2800, 5000]) {
      expect(senFromTyped(typedFromSen(sen))).toBe(sen)
    }
  })
})
