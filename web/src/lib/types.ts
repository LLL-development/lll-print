/**
 * The shapes the server actually replies with.
 *
 * All money is a whole number of sen: RM 1,734.00 is 173400. Nothing
 * fractional ever crosses between the server and the screens, and only the
 * screen puts the dot in for a person to read.
 */

export type ChargedPer = 'piece' | 'order'

export type OrderState = 'draft' | 'sent' | 'agreed' | 'converted' | 'cancelled'

export interface CatalogueOption {
  id: number
  kind: string
  name: string
  standardPriceSen: number
  chargedPer: ChargedPer
  offered: boolean
  sortOrder: number
  version: number
}

export interface Customer {
  id: number
  name: string
  phone: string | null
  email: string | null
  address: string | null
}

/** One line of the server's working out, which is what FR-1.7 asks to be shown. */
export interface Line {
  part: string
  what: string
  howMany: number
  eachSen: number
  amountSen: number
}

export interface Chosen {
  catalogueOptionId: number | null
  name: string
  priceSen: number | null
  chargedPer: ChargedPer | null
}

export interface Specification {
  id: number
  kind: string
  catalogueOptionId: number | null
  name: string
  priceSen: number
  chargedPer: ChargedPer
}

export interface SizeEntry {
  id: number
  catalogueOptionId: number | null
  name: string
  priceSen: number
  quantity: number
  note: string | null
}

export interface GarmentGroup {
  id: number
  neck: Chosen | null
  sleeve: Chosen | null
  note: string | null
  sizes: SizeEntry[]
}

export interface Charge {
  id: number
  name: string
  amountSen: number
  chargedPer: ChargedPer
}

/** An order as the shop's own screens see it. */
export interface Order {
  id: number
  number: string
  state: OrderState
  jobTitle: string
  contactId: number | null
  customerName: string | null
  dateWanted: string | null
  validUntil: string | null
  sourceNote: string | null
  pieces: number
  basePricePerPieceSen: number
  itemSubtotalSen: number
  shippingChargeSen: number
  grandTotalSen: number
  workings: Line[]
  specifications: Specification[]
  garmentGroups: GarmentGroup[]
  charges: Charge[]
  publicToken: string | null
  version: number
}

/** What the order form sends. It carries no price and no total (SEC-7). */
export interface TypedOrder {
  jobTitle: string
  contactId: number | null
  dateWanted: string | null
  sourceNote: string | null
  shippingChargeSen: number
  onePriceOverrideSen: number | null
  specifications: { kind: string; catalogueOptionId: number | null }[]
  garmentGroups: {
    neckOptionId: number | null
    sleeveOptionId: number | null
    note: string | null
    sizes: { catalogueOptionId: number | null; quantity: number; note: string | null }[]
  }[]
  charges: { name: string; amountSen: number; chargedPer: ChargedPer }[]
  version: number
}

/** What the customer sees on the link, which is a narrower reply than the above. */
export interface CustomerQuotation {
  shop: {
    name: string
    registrationNumber: string | null
    address: string | null
    phone: string | null
    email: string | null
    colourDisclaimer: string | null
  }
  number: string
  jobTitle: string
  customerName: string | null
  dateWanted: string | null
  validUntil: string | null
  validityDatePassed: boolean
  pieces: number
  basePricePerPieceSen: number
  itemSubtotalSen: number
  shippingChargeSen: number
  grandTotalSen: number
  workings: Line[]
  specifications: Omit<Specification, 'id' | 'catalogueOptionId'>[]
  garmentGroups: {
    neck: Omit<Chosen, 'catalogueOptionId'> | null
    sleeve: Omit<Chosen, 'catalogueOptionId'> | null
    note: string | null
    sizes: Omit<SizeEntry, 'id' | 'catalogueOptionId'>[]
  }[]
  charges: Omit<Charge, 'id'>[]
}

export interface Account {
  id: number
  name: string
  username: string
  role: string
  admin: boolean
  grants: string[]
}

export interface SignedIn {
  token: string
  expiresAt: string
  account: Account
}

/** Every refusal the server gives has this same shape, so one place can read it. */
export interface Refusal {
  refusal: string
  message: string
  fields: Record<string, string>
}

/** How a deposit or payment came in. The three the Confirm order board offers. */
export type PaymentMethod = 'bank_transfer' | 'duitnow' | 'cash'

export type PaymentState = 'unpaid' | 'part_paid' | 'paid'

/** What the Confirm order popup sends. A deposit of 0 is pay later. */
export interface ToConfirm {
  depositSen: number
  method: PaymentMethod
  dueDate: string
  notes: string | null
}

/** What Confirm order made: the job (same Q number) and the invoice. */
export interface Confirmed {
  jobId: number
  jobNumber: string
  dueDate: string
  stages: string[]
  invoiceId: number
  invoiceNumber: string
  grandTotalSen: number
  paidSen: number
  balanceSen: number
  paymentState: PaymentState
}

/** One invoice as the Documents list shows it. */
export interface Invoice {
  id: number
  number: string
  issuedOn: string
  quotationNumber: string
  customerName: string | null
  customerPhone: string | null
  jobTitle: string
  services: string[]
  grandTotalSen: number
  paidSen: number
  balanceSen: number
  paymentState: PaymentState
}
