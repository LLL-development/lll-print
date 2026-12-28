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
  internalNote?: string | null
  version?: number
  /** How many quotations the customer has, and the newest one (Customers list). */
  quotations?: number
  latestNumber?: string | null
  latestJobTitle?: string | null
}

/** Settings (canvas-F Settings.html): Shop details, Production stages, Pricing rules. */
export interface ShopDetails {
  name: string
  registrationNumber: string | null
  phone: string | null
  email: string | null
  address: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  terms: string | null
  version: number
}

export interface AddOnRule {
  name: string
  priceSen: number
  chargedPer: 'piece' | 'order'
  keywords: string
  lookIn: 'any' | 'variant' | 'size' | 'notes' | 'material'
}

export interface Settings {
  shop: ShopDetails
  depositPercent: number
  services: string[]
  stages: Record<string, string[]>
  rules: AddOnRule[]
}

/** What Add New Customer and Edit customer send. */
export interface CustomerDetails {
  name: string
  phone: string | null
  email: string | null
  address: string | null
  internalNote: string | null
}

/** Customer history, every figure worked out by the server (canvas-F CustomerHistory.html). */
export interface CustomerHistory {
  customer: Customer
  totalInvoicedSen: number
  invoiceCount: number
  outstandingSen: number
  orderCount: number
  quotations: {
    id: number
    number: string
    state: string
    jobTitle: string
    services: string[]
    sentOn: string | null
    pieces: number
    grandTotalSen: number
  }[]
  invoices: {
    id: number
    number: string
    jobTitle: string
    services: string[]
    stageNow: string
    issuedOn: string
    dueDate: string
    pieces: number
    grandTotalSen: number
    balanceSen: number
    paymentState: 'unpaid' | 'part_paid' | 'paid'
  }[]
  payments: {
    invoiceId: number
    invoiceNumber: string
    method: PaymentMethod
    paidOn: string
    amountSen: number
    deposit: boolean
  }[]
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
  /** How the order is handed over: self collect or a courier. Optional on older answers. */
  handOver?: HandoverPlan | null
  /** Where a courier takes it. A draft may leave it empty. */
  deliveryAddress?: string | null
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
  handOver: HandoverPlan
  deliveryAddress: string | null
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
    /** Settings, Shop details: printed under How to pay and Terms. Optional on older answers. */
    bankName?: string | null
    bankAccountName?: string | null
    bankAccountNumber?: string | null
    terms?: string | null
  }
  number: string
  jobTitle: string
  customerName: string | null
  /** Under Bill to, as on the invoice. Optional on older answers. */
  customerPhone?: string | null
  /** The day it was sent. Optional on older answers. */
  issuedOn?: string | null
  /** A courier's delivery address; null for self collect. Optional on older answers. */
  deliveryAddress?: string | null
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
  /** True for the shop's owner, who may open everything. */
  admin: boolean
  grants: string[]
  /** Staff: the ticked boxes as "page:action", e.g. "print_jobs:edit". */
  permissions?: string[]
  canSeePrices?: boolean
  /** Staff: admin, staff or custom. */
  preset?: string | null
}

/** One person on Settings, Staff. "owner" is the shop's owner. */
export interface Person {
  id: number
  name: string
  username: string
  phone: string | null
  role: 'owner' | 'staff'
  preset: 'admin' | 'staff' | 'custom' | null
  canSeePrices: boolean
  permissions: string[]
  active: boolean
  version: number
}

export interface TypedPerson {
  name: string
  username: string
  phone: string | null
  password: string
  preset: 'admin' | 'staff' | 'custom'
  canSeePrices: boolean
  permissions: string[]
  version?: number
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
  /** Only when a sent courier quotation has no delivery address yet. */
  deliveryAddress?: string | null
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

/** One payment on an invoice. The deposit is the one Confirm order recorded. */
export interface PaymentLine {
  id: number
  amountSen: number
  method: PaymentMethod
  paidOn: string
  deposit: boolean
}

/** One invoice as the Documents list and Record payment show it. */
export interface Invoice {
  id: number
  number: string
  issuedOn: string
  dueDate: string
  jobId: number
  quotationNumber: string
  customerName: string | null
  customerPhone: string | null
  jobTitle: string
  services: string[]
  grandTotalSen: number
  paidSen: number
  balanceSen: number
  paymentState: PaymentState
  /** The customer's invoice link. */
  publicToken: string
  /** The customer's tracking link, which is the job's. */
  trackingToken: string
  /** The job was cancelled. Amounts and payments stay as they are. Optional on older answers. */
  jobCancelled?: boolean
  payments: PaymentLine[]
}

/** One line of the job history. The stage is named only for a stage finish or re-open. */
export interface JobEvent {
  kind: 'stage_finished' | 'stage_reopened' | 'sent_out' | 'collected' | 'hand_over_reopened' | 'restarted' | 'cancelled'
  stage: string | null
  at: string
  by: string | null
}

/** Where a job is: the chips on Print Jobs. */
export type JobGroup = 'pending' | 'production' | 'ready' | 'completed' | 'cancelled'

/** How the shop plans to hand the order over, chosen in Edit job. */
/** delivery: going out, the courier is chosen at Sent out. The couriers come from Edit job. */
export type HandoverPlan = 'collect' | 'delivery' | 'jt_express' | 'lalamove' | 'bus' | 'other'

/** How the order is sent out, on the Hand over step. */
export type SentWith = 'J&T Express' | 'Lalamove' | 'Bus' | 'Other'

export interface JobStage {
  id: number
  position: number
  label: string
  targetDate: string | null
  startedAt: string | null
  startedBy: string | null
  finishedAt: string | null
  finishedBy: string | null
  /** Assign staff. Optional on older answers. */
  assignedToId?: number | null
  assignedTo?: string | null
}

/** Artwork: a mockup picture or a print file on a job. */
export interface JobFile {
  id: number
  kind: 'mockup' | 'print'
  fileName: string
  contentType: string
  sizeBytes: number
  addedAt: string
}

/** Somebody a stage can be given to, with how many open jobs they have. */
export interface StaffChoice {
  id: number
  name: string
  role: string
  openJobs: number
}

/** One row of the job: variant, size, how many, and a jersey's name and number. */
export interface JobRow {
  variant: string
  size: string
  quantity: number
  name: string | null
  number: string | null
}

/** One job as Print Jobs, the job popup and Edit job show it. No money. */
export interface Job {
  id: number
  number: string
  jobTitle: string
  customerName: string | null
  customerPhone: string | null
  dueDate: string
  notes: string | null
  state: 'active' | 'cancelled'
  group: JobGroup
  stageNow: string
  services: string[]
  pieces: number
  orderPieces: number
  handoverPlan: HandoverPlan | null
  handedOverHow: 'sent_out' | 'collected' | null
  handedOverVia: string | null
  trackingNumber: string | null
  /** Where a courier takes it: from the quotation, Edit job or Sent out. Optional on older answers. */
  deliveryAddress?: string | null
  handedOverAt: string | null
  handedOverBy: string | null
  confirmedAt: string
  publicToken: string
  /** The quotation's material, for the job sheet. Optional on older answers. */
  material?: string | null
  /** The notes typed on the quotation's rows ("L: nama"), for the job sheet. Optional on older answers. */
  rowNotes?: string[]
  /** The job's invoice, for Record payment from the hand over (null without prices). */
  invoiceId?: number | null
  /** Money still due blocks the hand over. */
  moneyDue?: boolean
  /** How much is due; null for people who do not see prices. */
  balanceSen?: number | null
  stages: JobStage[]
  rows: JobRow[]
  rowsTyped: boolean
  /** Finish, Re-open, the hand over, Restart and Cancel, oldest first. Optional on older answers. */
  history?: JobEvent[]
  version: number
}

/** What Edit job sends. Pieces may change; the invoice does not. */
export interface EditedJob {
  jobTitle: string
  dueDate: string
  handoverPlan: HandoverPlan | null
  deliveryAddress: string | null
  notes: string | null
  rows: JobRow[]
  version: number
}

export type HandOver =
  | { how: 'collected' }
  | { how: 'sent_out'; via: SentWith; trackingNumber: string | null; deliveryAddress: string }

/** What Record payment sends. Any amount up to the balance. */
export interface ToPay {
  amountSen: number
  method: PaymentMethod
  paidOn: string
}

/** The customer's invoice link: the invoice, its payments and the quotation behind it. */
export interface CustomerInvoice {
  number: string
  issuedOn: string
  dueDate: string
  orderNumber: string
  customerPhone: string | null
  paymentState: PaymentState
  grandTotalSen: number
  paidSen: number
  balanceSen: number
  payments: { amountSen: number; paidOn: string; deposit: boolean }[]
  /** A courier's delivery address; null for self collect. Optional on older answers. */
  deliveryAddress?: string | null
  /** The job was cancelled. Amounts and payments stay as they are. Optional on older answers. */
  jobCancelled?: boolean
  quotation: CustomerQuotation
}

/** The customer's tracking link. "Delayed" shows when late; "Due soon" is for staff only. */
export interface Tracking {
  shopName: string
  shopPhone: string | null
  number: string
  invoiceNumber: string | null
  jobTitle: string
  services: string[]
  pieces: number
  dueDate: string
  stageNow: string
  delayed: boolean
  steps: { name: string; state: 'done' | 'now' | 'wait'; on: string | null }[]
  payment: { grandTotalSen: number; paidSen: number; balanceSen: number; depositPaid: boolean } | null
  rows: { variant: string; size: string; quantity: number }[]
  /** Where a Sent out order went. Optional on older answers. */
  deliveryAddress?: string | null
  /** The courier's tracking number. Optional on older answers. */
  trackingNumber?: string | null
  /** The job was cancelled: the page shows a short note in place of the steps. Optional on older answers. */
  cancelled?: boolean
}
