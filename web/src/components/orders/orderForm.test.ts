import { describe, expect, it } from 'vitest'

import type { CatalogueOption, Order } from '../../lib/types'
import {
  SETUP_FEE,
  bySize,
  formFrom,
  hasUnsavedChanges,
  isBrandNew,
  piecesOf,
  rowsWithoutCollar,
  whatToSave,
  withMultiCollar,
  withoutCollar,
} from './orderForm'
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

  it('takes a collar out, sends its rows back to no collar, and counts them', () => {
    const form = {
      ...formFrom(anOrder()),
      multiCollar: true,
      pickedCollars: [5, 6],
      rows: [row({ neckOptionId: 5 }), row({ neckOptionId: 6 }), row({ neckOptionId: 6 })],
    }

    const after = withoutCollar(form, 6)
    expect(after.pickedCollars).toEqual([5])
    expect(after.rows.map(one => one.neckOptionId)).toEqual([5, null, null])
    expect(rowsWithoutCollar(after)).toBe(2)
    // One collar for the whole order never waits on a row.
    expect(rowsWithoutCollar({ ...after, multiCollar: false })).toBe(0)
  })

  it('puts rows in the size order, keeping rows of one size as they were added', () => {
    const size = (id: number, name: string, sortOrder: number): CatalogueOption =>
      ({ id, kind: 'size', name, standardPriceSen: 0, chargedPer: 'piece', offered: true, sortOrder, version: 0 })
    const sizes = [size(10, 'S', 1), size(11, 'M', 2), size(13, 'XL', 4)]
    const rows = [
      row({ sizeOptionId: 13, note: 'first XL' }),
      row({ sizeOptionId: 10 }),
      row({ sizeOptionId: 13, note: 'second XL' }),
      row({ sizeOptionId: 11 }),
    ]

    expect(bySize(rows, sizes).map(({ at }) => at)).toEqual([1, 3, 0, 2])
  })

  it('knows a quotation New Quote has just made from one being continued', () => {
    expect(isBrandNew(anOrder({ jobTitle: '' }))).toBe(true)
    expect(isBrandNew(anOrder({ jobTitle: 'Baju Sukan' }))).toBe(false)
    expect(isBrandNew(anOrder({ jobTitle: '', state: 'sent' }))).toBe(false)
    // A title is not required for a draft to stop being "brand new": adding items is enough.
    expect(isBrandNew(anOrder({
      jobTitle: '',
      garmentGroups: [{ id: 1, neck: null, sleeve: null, note: null, sizes: [
        { id: 1, catalogueOptionId: 10, name: 'S', priceSen: 0, quantity: 1, note: null },
      ] }],
    }))).toBe(false)
  })

  it('sees unsaved changes only when something typed differs', () => {
    const order = anOrder()
    const form = formFrom(order)
    expect(hasUnsavedChanges(form, order)).toBe(false)
    expect(hasUnsavedChanges({ ...form, jobTitle: 'Baju baru' }, order)).toBe(true)
  })
})
