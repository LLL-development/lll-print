import { senFromTyped, typedFromSen } from '../../lib/money'
import type { ChargedPer, Order, TypedOrder } from '../../lib/types'

/**
 * The New Quotation form: what is being typed, and how it becomes what the
 * server is sent.
 *
 * <p>The board lists items as flat rows (sleeve, size, collar, how many, a
 * note). The server keeps them as garment groups: one neck and one sleeve,
 * with the sizes under it. Rows with the same collar and sleeve go into the
 * same group when saved, so nothing is lost either way.
 *
 * <p>**No price and no total is worked out here.** Only the count of pieces,
 * from the quantities on the screen, is added up in the browser.
 */

/** The name the Setup Fee field is saved under, as a charge on the whole order. */
export const SETUP_FEE = 'Design / Setup Fee'

export interface ItemRow {
  sleeveOptionId: number | null
  sleeveName: string
  sizeOptionId: number | null
  sizeName: string
  /** Only read when the order has more than one collar. */
  neckOptionId: number | null
  quantity: number
  note: string
  /**
   * A note on the whole garment group, which older quotations may carry. The
   * board has no place for it, so it is kept as it is and never shown.
   */
  groupNote: string
}

export interface AddOn {
  name: string
  amountTyped: string
  chargedPer: ChargedPer
}

export interface Form {
  jobTitle: string
  contactId: number | null
  dateWanted: string
  sourceNote: string
  shippingChargeTyped: string
  materialOptionId: number | null
  printingOptionId: number | null
  multiCollar: boolean
  /** The one collar for every item, when the order has only one. */
  collarOptionId: number | null
  /** The collars offered on each row, when the order has more than one. */
  pickedCollars: number[]
  rows: ItemRow[]
  /** Empty means the server uses the material's own price. */
  basePriceTyped: string
  setupFeeTyped: string
  addOns: AddOn[]
}

export function formFrom(order: Order): Form {
  const specification = (kind: string) => order.specifications.find(one => one.kind === kind)

  const rows: ItemRow[] = order.garmentGroups.flatMap(group =>
    group.sizes.map(size => ({
      sleeveOptionId: group.sleeve?.catalogueOptionId ?? null,
      sleeveName: group.sleeve?.name ?? '',
      sizeOptionId: size.catalogueOptionId,
      sizeName: size.name,
      neckOptionId: group.neck?.catalogueOptionId ?? null,
      quantity: size.quantity,
      note: size.note ?? '',
      groupNote: group.note ?? '',
    })))

  const collars: number[] = []
  for (const group of order.garmentGroups) {
    const id = group.neck?.catalogueOptionId
    if (id != null && !collars.includes(id)) {
      collars.push(id)
    }
  }

  const setupFee = order.charges.find(
    charge => charge.name === SETUP_FEE && charge.chargedPer === 'order')

  return {
    jobTitle: order.jobTitle,
    contactId: order.contactId,
    dateWanted: order.dateWanted ?? '',
    sourceNote: order.sourceNote ?? '',
    shippingChargeTyped: typedFromSen(order.shippingChargeSen),
    materialOptionId: specification('material')?.catalogueOptionId ?? null,
    printingOptionId: specification('printing_method')?.catalogueOptionId ?? null,
    multiCollar: collars.length > 1,
    collarOptionId: collars[0] ?? null,
    pickedCollars: collars,
    rows,
    basePriceTyped: basePriceTypedBefore(order),
    setupFeeTyped: setupFee === undefined ? '' : typedFromSen(setupFee.amountSen),
    addOns: order.charges
      .filter(charge => charge !== setupFee)
      .map(charge => ({
        name: charge.name,
        amountTyped: typedFromSen(charge.amountSen),
        chargedPer: charge.chargedPer,
      })),
  }
}

/**
 * Whether a base price was typed over the material's on the last save.
 *
 * <p>The server keeps only the resulting price, not whether it was typed
 * (later work in BUILD_PLAN). The material line keeps the material's own
 * price, so a base price that differs from it can only have been typed.
 */
function basePriceTypedBefore(order: Order): string {
  const material = order.specifications.find(one => one.kind === 'material')
  const materialPrice = material?.priceSen ?? 0
  if (order.pieces === 0 || order.basePricePerPieceSen === materialPrice) {
    return ''
  }
  return typedFromSen(order.basePricePerPieceSen)
}

/** The collar a row is made in: the order's one collar, or the row's own. */
export function collarOf(form: Form, row: ItemRow): number | null {
  return form.multiCollar ? row.neckOptionId : form.collarOptionId
}

/**
 * Switches between one collar for every item and a collar per item.
 *
 * <p>Switching on keeps every row in the collar it already had. Switching off
 * puts every row in one collar, the one first in use.
 */
export function withMultiCollar(form: Form, on: boolean): Form {
  if (on === form.multiCollar) {
    return form
  }
  if (on) {
    const collar = form.collarOptionId
    return {
      ...form,
      multiCollar: true,
      pickedCollars: collar === null ? form.pickedCollars : [collar],
      rows: form.rows.map(row => ({ ...row, neckOptionId: collar })),
    }
  }
  const firstInUse = form.rows.find(row => row.neckOptionId !== null)?.neckOptionId
  return {
    ...form,
    multiCollar: false,
    collarOptionId: firstInUse ?? form.pickedCollars[0] ?? form.collarOptionId,
  }
}

export function piecesOf(form: Form): number {
  return form.rows.reduce((pieces, row) => pieces + row.quantity, 0)
}

export function whatToSave(form: Form, version: number): TypedOrder {
  const specifications: TypedOrder['specifications'] = []
  if (form.materialOptionId !== null) {
    specifications.push({ kind: 'material', catalogueOptionId: form.materialOptionId })
  }
  if (form.printingOptionId !== null) {
    specifications.push({ kind: 'printing_method', catalogueOptionId: form.printingOptionId })
  }

  // Rows with the same collar, sleeve and group note become one garment
  // group, in the order they first appear.
  const groups = new Map<string, TypedOrder['garmentGroups'][number]>()
  for (const row of form.rows) {
    if (row.sizeOptionId === null || row.quantity <= 0) {
      continue
    }
    const neckOptionId = collarOf(form, row)
    const groupNote = row.groupNote.trim()
    const key = `${neckOptionId}|${row.sleeveOptionId}|${groupNote}`
    let group = groups.get(key)
    if (group === undefined) {
      group = {
        neckOptionId,
        sleeveOptionId: row.sleeveOptionId,
        note: groupNote === '' ? null : groupNote,
        sizes: [],
      }
      groups.set(key, group)
    }
    group.sizes.push({
      catalogueOptionId: row.sizeOptionId,
      quantity: row.quantity,
      note: row.note.trim() === '' ? null : row.note.trim(),
    })
  }

  const charges: TypedOrder['charges'] = []
  const setupFeeSen = senFromTyped(form.setupFeeTyped)
  if (setupFeeSen > 0) {
    charges.push({ name: SETUP_FEE, amountSen: setupFeeSen, chargedPer: 'order' })
  }
  for (const addOn of form.addOns) {
    if (addOn.name.trim() !== '') {
      charges.push({
        name: addOn.name.trim(),
        amountSen: senFromTyped(addOn.amountTyped),
        chargedPer: addOn.chargedPer,
      })
    }
  }

  return {
    jobTitle: form.jobTitle.trim(),
    contactId: form.contactId,
    dateWanted: form.dateWanted === '' ? null : form.dateWanted,
    sourceNote: form.sourceNote.trim() === '' ? null : form.sourceNote.trim(),
    shippingChargeSen: senFromTyped(form.shippingChargeTyped),
    onePriceOverrideSen: form.basePriceTyped.trim() === '' ? null : senFromTyped(form.basePriceTyped),
    specifications,
    garmentGroups: [...groups.values()],
    charges,
    version,
  }
}
