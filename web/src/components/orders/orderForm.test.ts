import { describe, expect, it } from 'vitest'

import type { Order } from '../../lib/types'
import { SETUP_FEE, formFrom, piecesOf, whatToSave, withMultiCollar } from './orderForm'
import type { ItemRow } from './orderForm'

function anOrder(over: Partial<Order> = {}): Order {
  return {
    id: 1,
    number: 'Q-0001',
    state: 'draft',
    jobTitle: 'Baju Sukan',
    contactId: 1,
    customerName: 'Kelab',
    dateWanted: null,
    validUntil: null,
    sourceNote: null,
    pieces: 0,
    basePricePerPieceSen: 0,
    itemSubtotalSen: 0,
    shippingChargeSen: 0,
    grandTotalSen: 0,
    workings: [],
    specifications: [],
    garmentGroups: [],
    charges: [],
    publicToken: null,
    version: 3,
    ...over,
  }
}

function row(over: Partial<ItemRow>): ItemRow {
  return {
    sleeveOptionId: 8,
    sleeveName: 'Short sleeve',
    sizeOptionId: 11,
    sizeName: 'M',
    neckOptionId: 5,
    quantity: 1,
    note: '',
    groupNote: '',
    ...over,
  }
}

const chosen = (id: number, name: string) => ({ catalogueOptionId: id, name, priceSen: 0, chargedPer: 'piece' as const })

describe('the New Quotation form', () => {
  it('flattens garment groups into rows and puts them back the same', () => {
    const order = anOrder({
      garmentGroups: [
        { id: 1, neck: chosen(6, 'Collar Zip'), sleeve: chosen(9, 'Long sleeve'), note: 'readymade', sizes: [
          { id: 1, catalogueOptionId: 10, name: 'S', priceSen: 0, quantity: 3, note: null },
          { id: 2, catalogueOptionId: 11, name: 'M', priceSen: 0, quantity: 4, note: 'Ali 10' },
        ] },
        { id: 2, neck: chosen(5, 'Roundneck'), sleeve: chosen(8, 'Short sleeve'), note: null, sizes: [
          { id: 3, catalogueOptionId: 12, name: 'L', priceSen: 0, quantity: 2, note: null },
        ] },
      ],
    })

    const form = formFrom(order)
    expect(form.rows).toHaveLength(3)
    expect(form.multiCollar).toBe(true)
    expect(form.pickedCollars).toEqual([6, 5])
    expect(piecesOf(form)).toBe(9)

    expect(whatToSave(form, order.version).garmentGroups).toEqual([
      { neckOptionId: 6, sleeveOptionId: 9, note: 'readymade', sizes: [
        { catalogueOptionId: 10, quantity: 3, note: null },
        { catalogueOptionId: 11, quantity: 4, note: 'Ali 10' },
      ] },
      { neckOptionId: 5, sleeveOptionId: 8, note: null, sizes: [
        { catalogueOptionId: 12, quantity: 2, note: null },
      ] },
    ])
  })

  it('groups rows with the same collar and sleeve, in the order they first appear', () => {
    const form = {
      ...formFrom(anOrder()),
      multiCollar: true,
      rows: [
        row({ neckOptionId: 5, sizeOptionId: 10 }),
        row({ neckOptionId: 7, sizeOptionId: 10 }),
        row({ neckOptionId: 5, sizeOptionId: 12, quantity: 2 }),
      ],
    }

    const groups = whatToSave(form, 0).garmentGroups
    expect(groups.map(group => group.neckOptionId)).toEqual([5, 7])
    expect(groups[0].sizes.map(size => size.catalogueOptionId)).toEqual([10, 12])
  })

  it('makes every row the one collar when the order has only one', () => {
    const form = {
      ...formFrom(anOrder()),
      multiCollar: false,
      collarOptionId: 7,
      rows: [row({ neckOptionId: 5 }), row({ neckOptionId: 6, sizeOptionId: 12 })],
    }

    const groups = whatToSave(form, 0).garmentGroups
    expect(groups).toHaveLength(1)
    expect(groups[0].neckOptionId).toBe(7)
  })

  it('keeps each row in its collar when Multi-Collar is switched on, and uses the first when it is switched off', () => {
    const single = { ...formFrom(anOrder()), multiCollar: false, collarOptionId: 7, rows: [row({ neckOptionId: null })] }

    const multi = withMultiCollar(single, true)
    expect(multi.pickedCollars).toEqual([7])
    expect(multi.rows[0].neckOptionId).toBe(7)

    const changed = { ...multi, rows: [row({ neckOptionId: 6 }), row({ neckOptionId: 7 })] }
    expect(withMultiCollar(changed, false).collarOptionId).toBe(6)
  })

  it('sends the base unit price only when one is typed', () => {
    const form = formFrom(anOrder())
    expect(whatToSave(form, 0).onePriceOverrideSen).toBeNull()
    expect(whatToSave({ ...form, basePriceTyped: '25.00' }, 0).onePriceOverrideSen).toBe(2500)
  })

  it('shows a base price typed on the last save, and leaves the material price empty', () => {
    const material = { id: 1, kind: 'material', catalogueOptionId: 1, name: 'EYELAT', priceSen: 2800, chargedPer: 'piece' as const }
    expect(formFrom(anOrder({ pieces: 5, basePricePerPieceSen: 2800, specifications: [material] })).basePriceTyped).toBe('')
    expect(formFrom(anOrder({ pieces: 5, basePricePerPieceSen: 2500, specifications: [material] })).basePriceTyped).toBe('25.00')
  })

  it('saves the setup fee as a charge on the whole order, and add-ons per piece', () => {
    const form = {
      ...formFrom(anOrder()),
      setupFeeTyped: '50',
      addOns: [{ name: 'Long Sleeve', amountTyped: '4.00', chargedPer: 'piece' as const }],
    }

    expect(whatToSave(form, 0).charges).toEqual([
      { name: SETUP_FEE, amountSen: 5000, chargedPer: 'order' },
      { name: 'Long Sleeve', amountSen: 400, chargedPer: 'piece' },
    ])
  })

  it('reads the setup fee back into its own field, and other charges as add-ons', () => {
    const form = formFrom(anOrder({
      charges: [
        { id: 1, name: SETUP_FEE, amountSen: 5000, chargedPer: 'order' },
        { id: 2, name: 'Artwork setup', amountSen: 3000, chargedPer: 'order' },
      ],
    }))

    expect(form.setupFeeTyped).toBe('50.00')
    expect(form.addOns).toEqual([{ name: 'Artwork setup', amountTyped: '30.00', chargedPer: 'order' }])
  })
})
