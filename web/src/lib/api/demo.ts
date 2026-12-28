import type {
  CatalogueOption,
  Confirmed,
  CustomerInvoice,
  CustomerQuotation,
  Customer,
  CustomerHistory,
  Settings,
  Person,
  JobFile,
  StaffChoice,
  GarmentGroup,
  Invoice,
  Job,
  JobRow,
  JobStage,
  Line,
  Order,
  SignedIn,
  Tracking,
} from '../types'
import { RefusedByTheServer } from './server'
import { quoteExpired } from '../reminders'
import { shopDayPlus } from '../deposit'

/**
 * Sample data, for the published site where there is no server.
 *
 * <p>It is a made-up order, already typed and already sent, so the screens can
 * be clicked through and read by anybody with the link. No real customer and
 * no real job appears here.
 *
 * <p>**It never does arithmetic.** Every figure here is a literal copied from
 * what the real server worked out and what the tests check. Working a total out in the browser is the one thing this system's
 * design forbids, so a sample that calculated its own totals could drift away
 * from the truth and nobody would notice. Nothing can be saved here either;
 * saving asks for the real server and says so.
 */

const SENT_LINK = 'sample-link-not-a-real-one'

export const sampleLink = SENT_LINK

const options: CatalogueOption[] = [
  opt(1, 'material', 'EYELAT 170gsm', 2800, 'piece', 1),
  opt(2, 'material', 'EYELAT 150gsm', 2400, 'piece', 2),
  opt(3, 'printing_method', 'Sublimation', 200, 'piece', 1),
  opt(4, 'printing_method', 'Silkscreen', 150, 'piece', 2),
  opt(5, 'neck', 'Roundneck', 0, 'piece', 1),
  opt(6, 'neck', 'Collar Zip', 300, 'piece', 2),
  opt(7, 'neck', 'Polo', 400, 'piece', 3),
  opt(8, 'sleeve', 'Short sleeve', 0, 'piece', 1),
  opt(9, 'sleeve', 'Long sleeve', 400, 'order', 2),
  opt(10, 'size', 'S', 0, 'piece', 1),
  opt(11, 'size', 'M', 0, 'piece', 2),
  opt(12, 'size', 'L', 0, 'piece', 3),
  opt(13, 'size', 'XL', 0, 'piece', 4),
  opt(14, 'size', 'Kids', -200, 'piece', 5),
]

function opt(
  id: number,
  kind: string,
  name: string,
  standardPriceSen: number,
  chargedPer: 'piece' | 'order',
  sortOrder: number,
): CatalogueOption {
  return { id, kind, name, standardPriceSen, chargedPer, offered: true, sortOrder, version: 0 }
}

const customers: Customer[] = [
  { id: 1, name: 'Kelab Sukan Seri Indah', phone: '0123456789', email: null, address: null, quotations: 1, latestNumber: 'Q-0001', latestJobTitle: 'Baju Sukan Tahunan' },
  { id: 2, name: 'Sekolah Kebangsaan Losong', phone: '0987654321', email: null, address: null, quotations: 1, latestNumber: 'Q-0002', latestJobTitle: 'Baju sukan SK Losong' },
  // The rest of canvas-F Contacts.html, behind the sample jobs and invoices.
  { id: 3, name: 'Mei Ling', phone: '016-228 4410', email: null, address: null, quotations: 1, latestNumber: 'Q-0015', latestJobTitle: 'TOTE BAG KEDAI KOPI 88' },
  { id: 4, name: 'Pn. Rosnah', phone: '013-902 1176', email: null, address: null, quotations: 1, latestNumber: 'Q-0016', latestJobTitle: 'BAJU MAJLIS TAHUNAN KOPERASI' },
  { id: 5, name: 'Coach Hafiz', phone: '019-355 7802', email: null, address: null, quotations: 1, latestNumber: 'Q-0012', latestJobTitle: 'JERSI FUTSAL MUSIM 2026' },
  { id: 6, name: 'En. Faizal', phone: '017-640 2219', email: 'faizal@alamjaya.com.my', address: null, quotations: 1, latestNumber: 'Q-0009', latestJobTitle: 'BAJU KORPORAT ALAM JAYA' },
  { id: 7, name: 'Pn. Aminah', phone: '011-2345 0098', email: null, address: null, quotations: 1, latestNumber: 'Q-0007', latestJobTitle: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' },
]

/**
 * Each sample customer's history totals, as literals from the boards
 * (CustomerHistory.html for Pn. Aminah, Orders.html for the rest).
 */
const historyTotals: Record<number, { invoiced: number; invoices: number; outstanding: number; orders: number; invoiceId: number | null }> = {
  1: { invoiced: 0, invoices: 0, outstanding: 0, orders: 0, invoiceId: null },
  2: { invoiced: 0, invoices: 0, outstanding: 0, orders: 0, invoiceId: null },
  3: { invoiced: 0, invoices: 0, outstanding: 0, orders: 0, invoiceId: null },
  4: { invoiced: 96000, invoices: 1, outstanding: 0, orders: 1, invoiceId: 4 },
  5: { invoiced: 112000, invoices: 1, outstanding: 0, orders: 1, invoiceId: 3 },
  6: { invoiced: 189000, invoices: 1, outstanding: 189000, orders: 1, invoiceId: 2 },
  7: { invoiced: 245000, invoices: 1, outstanding: 122500, orders: 1, invoiceId: 1 },
}

/** The five garment groups and twenty size entries of the real order. */
const groupsOnTheOrder: { neck: string; sleeve: string; counts: number[] }[] = [
  { neck: 'Collar Zip', sleeve: 'Long sleeve', counts: [3, 4, 2, 1] },
  { neck: 'Roundneck', sleeve: 'Long sleeve', counts: [2, 5, 3, 1] },
  { neck: 'Roundneck', sleeve: 'Short sleeve', counts: [3, 4, 3, 1] },
  { neck: 'Roundneck', sleeve: 'Short sleeve', counts: [2, 5, 3, 1] },
  { neck: 'Roundneck', sleeve: 'Short sleeve', counts: [3, 5, 3, 1] },
]

const SIZE_NAMES = ['S', 'M', 'L', 'XL']

/** Which catalogue option each name is, so the order form shows what was chosen. */
const NECK_IDS: Record<string, number> = { Roundneck: 5, 'Collar Zip': 6, Polo: 7 }
const SLEEVE_IDS: Record<string, number> = { 'Short sleeve': 8, 'Long sleeve': 9 }
const SIZE_IDS: Record<string, number> = { S: 10, M: 11, L: 12, XL: 13, Kids: 14 }

function garmentGroups(): GarmentGroup[] {
  return groupsOnTheOrder.map((group, index) => ({
    id: index + 1,
    neck: { catalogueOptionId: NECK_IDS[group.neck] ?? null, name: group.neck, priceSen: group.neck === 'Collar Zip' ? 300 : 0, chargedPer: 'piece' },
    sleeve: { catalogueOptionId: SLEEVE_IDS[group.sleeve] ?? null, name: group.sleeve, priceSen: group.sleeve === 'Long sleeve' ? 400 : 0, chargedPer: group.sleeve === 'Long sleeve' ? 'order' : 'piece' },
    note: null,
    sizes: group.counts.map((quantity, at) => ({
      id: index * 10 + at + 1,
      catalogueOptionId: SIZE_IDS[SIZE_NAMES[at]] ?? null,
      name: SIZE_NAMES[at],
      priceSen: 0,
      quantity,
      note: null,
    })),
  }))
}

/**
 * The working out, exactly as the server produced it.
 *
 * <p>The size lines are every size entry at RM 0.00. A free option is shown at
 * RM 0.00 rather than hidden, which is a rule of this system, so they are all
 * here rather than tidied away.
 */
function workings(): Line[] {
  const lines: Line[] = [
    { part: 'price_per_piece', what: 'EYELAT 170gsm', howMany: 55, eachSen: 2800, amountSen: 154000 },
    { part: 'specification', what: 'Sublimation', howMany: 55, eachSen: 200, amountSen: 11000 },
    { part: 'garment_group_option', what: 'Collar Zip', howMany: 10, eachSen: 300, amountSen: 3000 },
    { part: 'garment_group_option', what: 'Long sleeve', howMany: 1, eachSen: 400, amountSen: 400 },
  ]
  for (const group of groupsOnTheOrder) {
    group.counts.forEach((quantity, at) => {
      lines.push({
        part: 'size_option',
        what: SIZE_NAMES[at],
        howMany: quantity,
        eachSen: 0,
        amountSen: 0,
      })
    })
  }
  lines.push({ part: 'order_charge', what: 'Artwork setup', howMany: 1, eachSen: 5000, amountSen: 5000 })
  return lines
}

const theRealOrder: Order = {
  id: 1,
  number: 'Q-0001',
  state: 'sent',
  jobTitle: 'Baju Sukan Tahunan',
  contactId: 1,
  customerName: 'Kelab Sukan Seri Indah',
  dateWanted: '2026-10-05',
  validUntil: '2026-11-15',
  sourceNote: null,
  pieces: 55,
  basePricePerPieceSen: 2800,
  itemSubtotalSen: 173400,
  shippingChargeSen: 0,
  grandTotalSen: 173400,
  workings: workings(),
  specifications: [
    { id: 1, kind: 'material', catalogueOptionId: 1, name: 'EYELAT 170gsm', priceSen: 2800, chargedPer: 'piece' },
    { id: 2, kind: 'printing_method', catalogueOptionId: 3, name: 'Sublimation', priceSen: 200, chargedPer: 'piece' },
  ],
  garmentGroups: garmentGroups(),
  charges: [{ id: 1, name: 'Artwork setup', amountSen: 5000, chargedPer: 'order' }],
  publicToken: SENT_LINK,
  version: 2,
}

const aDraft: Order = {
  id: 2,
  number: 'Q-0002',
  state: 'draft',
  jobTitle: 'Baju sukan SK Losong',
  contactId: 2,
  customerName: 'Sekolah Kebangsaan Losong',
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
  version: 0,
}

const orders = [theRealOrder, aDraft]

/**
 * A quotation New Quote has just opened on the sample site. It is kept only in
 * this page, never in the list, so the form can open empty; pressing Save then
 * says that nothing can be saved here.
 */
const openedHere: Order[] = []

function anEmptyDraft(jobTitle: string): Order {
  return {
    ...aDraft,
    id: 1000 + openedHere.length,
    number: 'New',
    jobTitle,
    contactId: null,
    customerName: null,
    version: 0,
  }
}

/**
 * The four jobs on canvas-F Jobs.html and JobJourney.html (Q-0007, Q-0009,
 * Q-0016, Q-0012), behind the four sample invoices. The board's "today" is
 * 23 Nov 2026; here the dates are counted from the real today, so Q-0007 is
 * always 2 days late, Q-0009 due today and Q-0016 due tomorrow.
 */
function dayFromToday(days: number): string {
  return shopDayPlus(new Date(), days)
}

/** A moment in the shop's day: `days` from today at the given time. */
function momentFromToday(days: number, time: string): string {
  return new Date(`${dayFromToday(days)}T${time}:00+08:00`).toISOString()
}

function stage(
  id: number,
  position: number,
  label: string,
  target: number,
  started: [number, string] | null,
  finished: [number, string] | null,
): JobStage {
  return {
    id,
    position,
    label,
    targetDate: dayFromToday(target),
    startedAt: started === null ? null : momentFromToday(...started),
    startedBy: started === null ? null : 'Muflih',
    finishedAt: finished === null ? null : momentFromToday(...finished),
    finishedBy: finished === null ? null : 'Muflih',
  }
}

function row(variant: string, size: string, quantity: number, name: string | null = null, number: string | null = null): JobRow {
  return { variant, size, quantity, name, number }
}

const jobs: Job[] = [
  {
    id: 7, number: 'Q-0007', jobTitle: 'JERSI HARI SUKAN SK BUKIT TUNGGAL', customerName: 'Pn. Aminah',
    customerPhone: '0123000007', dueDate: dayFromToday(-2), notes: 'Name on back, 8 cm high', state: 'active',
    group: 'production', stageNow: 'Sewing', services: ['Sublimation'], pieces: 60, orderPieces: 60,
    handoverPlan: 'collect', handedOverHow: null, handedOverVia: null, trackingNumber: null, handedOverAt: null,
    handedOverBy: null, confirmedAt: momentFromToday(-27, '10:00'), publicToken: 'sample-track-q0007',
    // The balance on INV-0001, as the board has it: hand over waits while money is due.
    invoiceId: 1, moneyDue: true, balanceSen: 122500,
    material: 'Microfibre Eyelet',
    stages: [
      stage(71, 1, 'Printing', -3, [-3, '09:10'], [-3, '16:30']),
      stage(72, 2, 'Sewing', -2, [-2, '10:00'], null),
      stage(73, 3, 'Packing', -2, null, null),
    ],
    rows: [
      row('Roundneck Short Sleeve', 'S', 1, 'AIMAN', '7'),
      row('Roundneck Short Sleeve', 'S', 1, 'HAZIQ', '11'),
      row('Roundneck Short Sleeve', 'M', 1, 'DANIAL', '3'),
      row('Roundneck Short Sleeve', 'XL', 1, 'CIKGU ROSLI', '1'),
      row('Roundneck Short Sleeve', 'M', 56),
    ],
    history: [
      { kind: 'stage_finished', stage: 'Printing', at: momentFromToday(-3, '16:30'), by: 'Muflih' },
    ],
    rowsTyped: true, version: 3,
  },
  {
    id: 9, number: 'Q-0009', jobTitle: 'BAJU KORPORAT ALAM JAYA', customerName: 'En. Faizal',
    customerPhone: '0123000009', dueDate: dayFromToday(0), notes: null, state: 'active',
    group: 'ready', stageNow: 'Ready for collection', services: ['Embroidery', 'Sublimation'], pieces: 35,
    orderPieces: 35, handoverPlan: 'collect', handedOverHow: null, handedOverVia: null, trackingNumber: null,
    handedOverAt: null, handedOverBy: null, confirmedAt: momentFromToday(-20, '11:30'),
    publicToken: 'sample-track-q0009',
    // The balance on INV-0002, as the board has it: hand over waits while money is due.
    invoiceId: 2, moneyDue: true, balanceSen: 189000,
    material: 'Honeycomb Dry-Fit',
    stages: [
      stage(91, 1, 'Embroidery', -4, [-5, '09:00'], [-4, '17:00']),
      stage(92, 2, 'Printing', -2, [-3, '09:30'], [-2, '15:00']),
      stage(93, 3, 'Packing', -1, [-1, '10:00'], [-1, '11:15']),
    ],
    rows: [row('Polo Short Sleeve', 'M', 15), row('Polo Short Sleeve', 'L', 20)],
    rowsTyped: false, version: 6,
  },
  {
    id: 16, number: 'Q-0016', jobTitle: 'BAJU MAJLIS TAHUNAN KOPERASI', customerName: 'Pn. Rosnah',
    customerPhone: '0123000016', dueDate: dayFromToday(1), notes: null, state: 'active',
    group: 'ready', stageNow: 'Ready to go out', services: ['DTF'], pieces: 80, orderPieces: 80,
    handoverPlan: 'jt_express', handedOverHow: null, handedOverVia: null, trackingNumber: null,
    handedOverAt: null, handedOverBy: null, confirmedAt: momentFromToday(-7, '14:00'),
    publicToken: 'sample-track-q0016',
    // The balance on INV-0004, as the board has it: hand over waits while money is due.
    invoiceId: 4, moneyDue: false, balanceSen: 0,
    material: 'CVC / TC Poly-Cotton',
    stages: [
      stage(161, 1, 'Printing', -2, [-3, '09:00'], [-2, '12:40']),
      stage(162, 2, 'Pressing', -1, [-2, '14:00'], [-1, '10:20']),
      stage(163, 3, 'Packing', 0, [0, '09:00'], [0, '10:05']),
    ],
    rows: [row('Roundneck Short Sleeve', 'M', 30), row('Roundneck Short Sleeve', 'L', 30), row('Roundneck Short Sleeve', 'XL', 20)],
    rowsTyped: false, version: 6,
  },
  {
    id: 12, number: 'Q-0012', jobTitle: 'JERSI FUTSAL MUSIM 2026', customerName: 'Coach Hafiz',
    customerPhone: '0123000012', dueDate: dayFromToday(-13), notes: null, state: 'active',
    group: 'completed', stageNow: 'Collected', services: ['Sublimation'], pieces: 18, orderPieces: 18,
    handoverPlan: 'collect', handedOverHow: 'collected', handedOverVia: null, trackingNumber: null,
    handedOverAt: momentFromToday(0, '11:00'), handedOverBy: 'Muflih', confirmedAt: momentFromToday(-20, '09:00'),
    publicToken: 'sample-track-q0012',
    // The balance on INV-0003, as the board has it: hand over waits while money is due.
    invoiceId: 3, moneyDue: false, balanceSen: 0,
    material: 'Interlock Microfibre',
    stages: [
      stage(121, 1, 'Printing', -16, [-17, '09:00'], [-16, '16:00']),
      stage(122, 2, 'Sewing', -14, [-15, '09:00'], [-14, '17:00']),
      stage(123, 3, 'Packing', -13, [-13, '09:00'], [-13, '10:00']),
    ],
    rows: [row('Roundneck Short Sleeve', 'M', 9), row('Roundneck Short Sleeve', 'L', 9)],
    rowsTyped: false, version: 8,
  },
]

/**
 * The four invoices on canvas-F Orders.html, copied as they are. Paid and
 * balance are literals from the board, not worked out here. Each one's due
 * date is its job's, so it is counted from the real today like the jobs.
 */
const invoices: Invoice[] = [
  { id: 4, number: 'INV-0004', issuedOn: '2026-11-16', dueDate: dayFromToday(1), jobId: 16, quotationNumber: 'Q-0016', customerName: 'Pn. Rosnah', customerPhone: '0123000016', jobTitle: 'BAJU MAJLIS TAHUNAN KOPERASI', services: ['DTF'], grandTotalSen: 96000, paidSen: 96000, balanceSen: 0, paymentState: 'paid', publicToken: 'sample-invoice-inv0004', trackingToken: 'sample-track-q0016',
    payments: [
      { id: 41, amountSen: 48000, method: 'duitnow', paidOn: '2026-11-16', deposit: true },
      { id: 42, amountSen: 48000, method: 'bank_transfer', paidOn: '2026-11-20', deposit: false },
    ] },
  { id: 3, number: 'INV-0003', issuedOn: '2026-11-04', dueDate: dayFromToday(-13), jobId: 12, quotationNumber: 'Q-0012', customerName: 'Coach Hafiz', customerPhone: '0123000012', jobTitle: 'JERSI FUTSAL MUSIM 2026', services: ['Sublimation'], grandTotalSen: 112000, paidSen: 112000, balanceSen: 0, paymentState: 'paid', publicToken: 'sample-invoice-inv0003', trackingToken: 'sample-track-q0012',
    payments: [
      { id: 31, amountSen: 56000, method: 'cash', paidOn: '2026-11-04', deposit: true },
      { id: 32, amountSen: 56000, method: 'cash', paidOn: '2026-11-10', deposit: false },
    ] },
  { id: 2, number: 'INV-0002', issuedOn: '2026-11-03', dueDate: dayFromToday(0), jobId: 9, quotationNumber: 'Q-0009', customerName: 'En. Faizal', customerPhone: '0123000009', jobTitle: 'BAJU KORPORAT ALAM JAYA', services: ['Embroidery', 'Sublimation'], grandTotalSen: 189000, paidSen: 0, balanceSen: 189000, paymentState: 'unpaid', publicToken: 'sample-invoice-inv0002', trackingToken: 'sample-track-q0009',
    payments: [] },
  { id: 1, number: 'INV-0001', issuedOn: '2026-10-27', dueDate: dayFromToday(-2), jobId: 7, quotationNumber: 'Q-0007', customerName: 'Pn. Aminah', customerPhone: '0123000007', jobTitle: 'JERSI HARI SUKAN SK BUKIT TUNGGAL', services: ['Sublimation'], grandTotalSen: 245000, paidSen: 122500, balanceSen: 122500, paymentState: 'part_paid', publicToken: 'sample-invoice-inv0001', trackingToken: 'sample-track-q0007',
    payments: [
      { id: 11, amountSen: 122500, method: 'bank_transfer', paidOn: '2026-10-27', deposit: true },
    ] },
]

/**
 * The priced lines behind each sample invoice, as literals that add up to the
 * board's totals. INV-0001 is the board's own: 60 x RM 37.00 Microfibre
 * Eyelet, Add Name and Add Number, and the RM 50.00 setup fee.
 */
const invoiceLines: Record<number, { material: string; lines: Line[] }> = {
  1: { material: 'Microfibre Eyelet', lines: [
    { part: 'price_per_piece', what: 'Microfibre Eyelet', howMany: 60, eachSen: 3700, amountSen: 222000 },
    { part: 'specification', what: 'Add Name', howMany: 60, eachSen: 100, amountSen: 6000 },
    { part: 'specification', what: 'Add Number', howMany: 60, eachSen: 200, amountSen: 12000 },
    { part: 'order_charge', what: 'Design / setup fee', howMany: 1, eachSen: 5000, amountSen: 5000 },
  ] },
  2: { material: 'Honeycomb Dry-Fit', lines: [
    { part: 'price_per_piece', what: 'Honeycomb Dry-Fit', howMany: 35, eachSen: 5400, amountSen: 189000 },
  ] },
  3: { material: 'Interlock Microfibre', lines: [
    { part: 'price_per_piece', what: 'Interlock Microfibre', howMany: 18, eachSen: 6000, amountSen: 108000 },
    { part: 'order_charge', what: 'Design / setup fee', howMany: 1, eachSen: 4000, amountSen: 4000 },
  ] },
  4: { material: 'CVC / TC Poly-Cotton', lines: [
    { part: 'price_per_piece', what: 'CVC / TC Poly-Cotton', howMany: 80, eachSen: 1200, amountSen: 96000 },
  ] },
}

const SAMPLE_TERMS = [
  'Custom printed items cannot be returned once production starts.',
  'Please check all sizes, artwork and quantities before paying.',
  'Quotations are valid for 30 days from the issue date.',
].join('\n')

const sampleShop = {
  name: 'LLL Print',
  registrationNumber: 'SSM sample number',
  address: 'Kuala Terengganu, Terengganu',
  phone: '0123456789',
  email: null,
  colourDisclaimer: 'Colours may differ slightly from what a screen shows.',
  bankName: null,
  bankAccountName: null,
  bankAccountNumber: null,
  terms: SAMPLE_TERMS,
}

/** canvas-F Settings.html, as it is. */
const sampleSettings: Settings = {
  shop: { ...sampleShop, version: 0 },
  depositPercent: 50,
  services: ['Sublimation', 'DTF', 'Embroidery', 'Silkscreen', 'Heat Press', 'Custom'],
  stages: {
    Sublimation: ['Printing', 'Sewing', 'Packing'],
    DTF: ['Printing', 'Pressing', 'Packing'],
    Embroidery: ['Digitizing', 'Embroidery', 'Packing'],
    Silkscreen: ['Screen prep', 'Printing', 'Curing', 'Packing'],
    'Heat Press': ['Cutting', 'Pressing', 'Packing'],
    Custom: ['Production', 'Packing'],
  },
  rules: [
    { name: 'Long Sleeve', priceSen: 400, chargedPer: 'piece', keywords: 'long sleeve, lengan panjang', lookIn: 'any' },
    { name: 'Mandarin Collar', priceSen: 300, chargedPer: 'piece', keywords: 'koler mandarin, mandarin collar', lookIn: 'any' },
    { name: 'Collar', priceSen: 300, chargedPer: 'piece', keywords: 'koler, collar', lookIn: 'any' },
    { name: 'V-Neck', priceSen: 400, chargedPer: 'piece', keywords: 'kolar v, v-neck, v neck', lookIn: 'any' },
    { name: 'Muslimah', priceSen: 700, chargedPer: 'piece', keywords: 'muslimah', lookIn: 'any' },
    { name: 'Sleeveless/Singlet', priceSen: -200, chargedPer: 'piece', keywords: 'tiada lengan, singlet, sleeveless', lookIn: 'any' },
    { name: 'Extra Size (4XL-5XL)', priceSen: 300, chargedPer: 'piece', keywords: '4xl, 5xl', lookIn: 'size' },
    { name: 'Add Name', priceSen: 100, chargedPer: 'piece', keywords: 'nama, name', lookIn: 'notes' },
    { name: 'Add Number', priceSen: 200, chargedPer: 'piece', keywords: 'nombor, number', lookIn: 'notes' },
  ],
}

/** The customer's invoice for one sample invoice, built from its job's rows and its literal lines. */
function sampleCustomerInvoice(invoice: Invoice): CustomerInvoice {
  const job = jobs.find(one => one.id === invoice.jobId)
  const priced = invoiceLines[invoice.id]
  const byVariant = new Map<string, { name: string; quantity: number }[]>()
  for (const one of job?.rows ?? []) {
    const sizes = byVariant.get(one.variant) ?? []
    sizes.push({ name: one.size, quantity: one.quantity })
    byVariant.set(one.variant, sizes)
  }
  return {
    number: invoice.number,
    issuedOn: invoice.issuedOn,
    dueDate: invoice.dueDate,
    orderNumber: invoice.quotationNumber,
    customerPhone: invoice.customerPhone,
    paymentState: invoice.paymentState,
    grandTotalSen: invoice.grandTotalSen,
    paidSen: invoice.paidSen,
    balanceSen: invoice.balanceSen,
    payments: invoice.payments.map(({ amountSen, paidOn, deposit }) => ({ amountSen, paidOn, deposit })),
    quotation: {
      shop: sampleShop,
      number: invoice.quotationNumber,
      jobTitle: invoice.jobTitle,
      customerName: invoice.customerName,
      dateWanted: invoice.dueDate,
      validUntil: null,
      validityDatePassed: false,
      pieces: job?.orderPieces ?? 0,
      basePricePerPieceSen: priced.lines[0].eachSen,
      itemSubtotalSen: invoice.grandTotalSen,
      shippingChargeSen: 0,
      grandTotalSen: invoice.grandTotalSen,
      workings: priced.lines,
      specifications: [
        { kind: 'material', name: priced.material, priceSen: priced.lines[0].eachSen, chargedPer: 'piece' },
        ...invoice.services.map(name => ({ kind: 'printing_method', name, priceSen: 0, chargedPer: 'piece' as const })),
      ],
      garmentGroups: [...byVariant.entries()].map(([variant, sizes]) => ({
        neck: { name: variant, priceSen: 0, chargedPer: 'piece' as const },
        sleeve: null,
        note: null,
        sizes: sizes.map(size => ({ ...size, priceSen: 0, note: null })),
      })),
      charges: [],
    },
  }
}

/** The customer's tracking page for one sample job. The steps are its stages as they stand. */
function sampleTracking(job: Job): Tracking {
  const invoice = invoices.find(one => one.jobId === job.id)
  const day = (iso: string | null) => (iso === null ? null : shopDayPlus(new Date(iso), 0))
  let nowGiven = false
  const stages = job.stages.map(one => {
    if (one.finishedAt !== null) {
      return { name: one.label, state: 'done' as const, on: day(one.finishedAt) }
    }
    if (one.startedAt !== null && !nowGiven) {
      nowGiven = true
      return { name: one.label, state: 'now' as const, on: null }
    }
    return { name: one.label, state: 'wait' as const, on: null }
  })
  return {
    shopName: sampleShop.name,
    shopPhone: sampleShop.phone,
    number: job.number,
    invoiceNumber: invoice?.number ?? null,
    jobTitle: job.jobTitle,
    services: job.services,
    pieces: job.pieces,
    dueDate: job.dueDate,
    stageNow: job.stageNow,
    // The server works this out from the real today; Q-0007 is the sample's late one.
    delayed: job.number === 'Q-0007',
    steps: [
      { name: 'Order received', state: 'done', on: day(job.confirmedAt) },
      ...stages,
      job.handedOverAt === null
        ? { name: 'Sent out or ready for collection', state: job.group === 'ready' ? 'now' : 'wait', on: null }
        : { name: job.stageNow, state: 'done', on: day(job.handedOverAt) },
    ],
    payment: invoice === undefined ? null : {
      grandTotalSen: invoice.grandTotalSen,
      paidSen: invoice.paidSen,
      balanceSen: invoice.balanceSen,
      // "Deposit" means still only partly paid; once settled in full it is just "Paid".
      depositPaid: invoice.balanceSen > 0 && invoice.payments.some(one => one.deposit),
    },
    rows: job.rows.map(({ variant, size, quantity }) => ({ variant, size, quantity })),
    trackingNumber: job.trackingNumber,
  }
}

function notALink(what: string): never {
  throw new RefusedByTheServer({ refusal: 'not_found', message: `This link does not open ${what}.`, fields: {} })
}

function onlyTheRealServerCanDoThis(): never {
  throw new RefusedByTheServer({
    refusal: 'sample_only',
    message: 'This is the sample site, so nothing can be saved. The real order desk runs against the server.',
    fields: {},
  })
}

export const sampleData = {
  readOnly: true,

  async signIn(): Promise<SignedIn> {
    return {
      token: 'sample',
      expiresAt: '2026-11-15T00:00:00Z',
      account: { id: 1, name: 'Muflih', username: 'admin', role: 'admin', admin: true, grants: [] },
    }
  },

  async signOut(): Promise<void> {
    // Nothing to end: no session was ever started anywhere.
  },

  async catalogue(): Promise<CatalogueOption[]> {
    return options
  },

  async customers(): Promise<Customer[]> {
    return customers
  },

  async addCustomer(): Promise<Customer> {
    return onlyTheRealServerCanDoThis()
  },

  async changeCustomer(): Promise<Customer> {
    return onlyTheRealServerCanDoThis()
  },

  async customerHistory(id: number): Promise<CustomerHistory> {
    const customer = customers.find(one => one.id === id)
    const totals = historyTotals[id]
    if (customer === undefined || totals === undefined) {
      return notALink('a customer')
    }
    const invoice = invoices.find(one => one.id === totals.invoiceId)
    const job = invoice === undefined ? undefined : jobs.find(one => one.id === invoice.jobId)
    const order = orders.find(one => one.contactId === id)
    return {
      customer,
      totalInvoicedSen: totals.invoiced,
      invoiceCount: totals.invoices,
      outstandingSen: totals.outstanding,
      orderCount: totals.orders,
      quotations: order !== undefined
        ? [{ id: order.id, number: order.number, state: order.state, jobTitle: order.jobTitle, services: ['Sublimation'], sentOn: order.state === 'sent' ? '2026-10-05' : null, pieces: order.pieces, grandTotalSen: order.grandTotalSen }]
        : invoice !== undefined && job !== undefined
          ? [{ id: job.id, number: job.number, state: 'converted', jobTitle: job.jobTitle, services: job.services, sentOn: null, pieces: job.pieces, grandTotalSen: invoice.grandTotalSen }]
          : [],
      invoices: invoice === undefined || job === undefined ? [] : [{
        id: invoice.id, number: invoice.number, jobTitle: invoice.jobTitle, services: invoice.services,
        stageNow: job.stageNow, issuedOn: invoice.issuedOn, dueDate: invoice.dueDate, pieces: job.pieces,
        grandTotalSen: invoice.grandTotalSen, balanceSen: invoice.balanceSen, paymentState: invoice.paymentState,
      }],
      payments: (invoice?.payments ?? []).map(payment => ({
        invoiceId: invoice?.id ?? 0, invoiceNumber: invoice?.number ?? '', method: payment.method,
        paidOn: payment.paidOn, amountSen: payment.amountSen, deposit: payment.deposit,
      })),
    }
  },

  async settings(): Promise<Settings> {
    return sampleSettings
  },

  async saveShop(): Promise<Settings> {
    return onlyTheRealServerCanDoThis()
  },

  async saveStages(): Promise<Settings> {
    return onlyTheRealServerCanDoThis()
  },

  async savePricing(): Promise<Settings> {
    return onlyTheRealServerCanDoThis()
  },

  /** canvas-F Settings.html Staff tab: Muflih the owner, Ina (Admin preset), Hakim (Staff preset). */
  async staff(): Promise<Person[]> {
    return [
      { id: 1, name: 'Muflih', username: 'muflih', phone: null, role: 'owner', preset: null, canSeePrices: true, permissions: [], active: true, version: 0 },
      { id: 2, name: 'Ina', username: 'ina', phone: null, role: 'staff', preset: 'admin', canSeePrices: true, active: true, version: 0,
        permissions: ['reminders:view', 'reminders:add', 'reminders:edit', 'reminders:delete', 'print_jobs:view', 'print_jobs:add', 'print_jobs:edit', 'print_jobs:delete', 'documents:view', 'documents:add', 'documents:edit', 'customers:view', 'customers:add', 'customers:edit'] },
      { id: 3, name: 'Hakim', username: 'hakim', phone: null, role: 'staff', preset: 'staff', canSeePrices: false, active: true, version: 0,
        permissions: ['reminders:view', 'print_jobs:view', 'print_jobs:edit'] },
    ]
  },

  async addStaff(): Promise<Person> {
    return onlyTheRealServerCanDoThis()
  },

  async changeStaff(): Promise<Person> {
    return onlyTheRealServerCanDoThis()
  },

  async depositPercent(): Promise<number> {
    return sampleSettings.depositPercent
  },

  async orders(): Promise<Order[]> {
    return orders
  },

  async order(id: number): Promise<Order> {
    const found = [...orders, ...openedHere].find(order => order.id === id)
    if (found === undefined) {
      throw new RefusedByTheServer({ refusal: 'not_found', message: 'No such order.', fields: {} })
    }
    return found
  },

  async startOrder(jobTitle: string): Promise<Order> {
    const opened = anEmptyDraft(jobTitle)
    openedHere.push(opened)
    return opened
  },

  async saveOrder(): Promise<Order> {
    return onlyTheRealServerCanDoThis()
  },

  async deleteOrder(): Promise<void> {
    return onlyTheRealServerCanDoThis()
  },

  async sendOrder(): Promise<Order> {
    return onlyTheRealServerCanDoThis()
  },

  async confirmOrder(): Promise<Confirmed> {
    return onlyTheRealServerCanDoThis()
  },

  async invoices(): Promise<Invoice[]> {
    return invoices
  },

  async invoice(id: number): Promise<Invoice> {
    return invoices.find(one => one.id === id) ?? notALink('an invoice')
  },

  async recordPayment(): Promise<Invoice> {
    return onlyTheRealServerCanDoThis()
  },

  async customerInvoice(token: string): Promise<CustomerInvoice> {
    const found = invoices.find(one => one.publicToken === token)
    return found === undefined ? notALink('an invoice') : sampleCustomerInvoice(found)
  },

  async tracking(token: string): Promise<Tracking> {
    const found = jobs.find(one => one.publicToken === token)
    return found === undefined ? notALink('an order') : sampleTracking(found)
  },

  async jobs(): Promise<Job[]> {
    return jobs
  },

  async job(id: number): Promise<Job> {
    const found = jobs.find(job => job.id === id)
    if (found === undefined) {
      throw new RefusedByTheServer({ refusal: 'not_found', message: 'No such job.', fields: {} })
    }
    return found
  },

  async editJob(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async moveStage(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async targetStage(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async handOver(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async reopenHandOver(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async restartJob(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async cancelJob(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async jobFiles(): Promise<JobFile[]> {
    return []
  },

  async addJobFile(): Promise<JobFile> {
    return onlyTheRealServerCanDoThis()
  },

  async removeJobFile(): Promise<void> {
    return onlyTheRealServerCanDoThis()
  },

  async jobFileContent(): Promise<Blob> {
    return notALink('a file')
  },

  /** The boards' people: Muflih the owner, Ina and Hakim. */
  async staffChoices(): Promise<StaffChoice[]> {
    return [
      { id: 2, name: 'Ina', role: 'staff', openJobs: 2 },
      { id: 3, name: 'Hakim', role: 'staff', openJobs: 1 },
      { id: 1, name: 'Muflih', role: 'admin', openJobs: 0 },
    ]
  },

  async assignStaff(): Promise<Job> {
    return onlyTheRealServerCanDoThis()
  },

  async customerQuotation(token: string): Promise<CustomerQuotation> {
    if (token !== SENT_LINK) {
      throw new RefusedByTheServer({
        refusal: 'not_found',
        message: 'This link does not open a quotation.',
        fields: {},
      })
    }
    return {
      shop: {
        name: 'LLL Print',
        registrationNumber: 'SSM sample number',
        address: 'Kuala Terengganu, Terengganu',
        phone: '0123456789',
        email: null,
        colourDisclaimer: 'Colours may differ slightly from what a screen shows.',
        terms: SAMPLE_TERMS,
      },
      number: theRealOrder.number,
      jobTitle: theRealOrder.jobTitle,
      customerName: theRealOrder.customerName,
      customerPhone: customers[0].phone,
      issuedOn: '2026-10-01',
      deliveryAddress: null,
      dateWanted: theRealOrder.dateWanted,
      validUntil: theRealOrder.validUntil,
      // The server works this out; the sample does the same test the Documents list uses.
      validityDatePassed: quoteExpired(theRealOrder, new Date()),
      pieces: theRealOrder.pieces,
      basePricePerPieceSen: theRealOrder.basePricePerPieceSen,
      itemSubtotalSen: theRealOrder.itemSubtotalSen,
      shippingChargeSen: theRealOrder.shippingChargeSen,
      grandTotalSen: theRealOrder.grandTotalSen,
      workings: theRealOrder.workings,
      specifications: theRealOrder.specifications.map(({ kind, name, priceSen, chargedPer }) => ({
        kind,
        name,
        priceSen,
        chargedPer,
      })),
      garmentGroups: theRealOrder.garmentGroups.map(group => ({
        neck: group.neck === null ? null : { name: group.neck.name, priceSen: group.neck.priceSen, chargedPer: group.neck.chargedPer },
        sleeve: group.sleeve === null ? null : { name: group.sleeve.name, priceSen: group.sleeve.priceSen, chargedPer: group.sleeve.chargedPer },
        note: group.note,
        sizes: group.sizes.map(({ name, priceSen, quantity, note }) => ({ name, priceSen, quantity, note })),
      })),
      charges: theRealOrder.charges.map(({ name, amountSen, chargedPer }) => ({ name, amountSen, chargedPer })),
    }
  },
}
