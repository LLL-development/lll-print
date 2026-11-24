import { describe, expect, it } from 'vitest'

import { NEW_QUOTE_TITLE, isBrandNew } from '../../components/orders/orderForm'
import { sampleData } from './demo'

describe('the sample site', () => {
  it('opens New Quote as an empty form, and refuses only when Save is pressed', async () => {
    const before = (await sampleData.orders()).length

    const opened = await sampleData.startOrder(NEW_QUOTE_TITLE)

    expect(isBrandNew(opened)).toBe(true)
    expect(await sampleData.order(opened.id)).toBe(opened)
    // It is not added to the list: nothing was saved.
    expect(await sampleData.orders()).toHaveLength(before)
    await expect(sampleData.saveOrder()).rejects.toThrow('nothing can be saved')
  })
})
