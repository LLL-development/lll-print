import { session } from '../session'
import type {
  CatalogueOption,
  Confirmed,
  CustomerQuotation,
  Customer,
  CustomerDetails,
  CustomerHistory,
  AddOnRule,
  Person,
  TypedPerson,
  JobFile,
  StaffChoice,
  Settings,
  ShopDetails,
  EditedJob,
  HandOver,
  Invoice,
  Job,
  CustomerInvoice,
  ToPay,
  Tracking,
  Order,
  Refusal,
  SignedIn,
  ToConfirm,
  TypedOrder,
} from '../types'

/**
 * Talking to the real server.
 *
 * <p>Nothing about a price is ever sent from here. The order form sends which
 * options were chosen and how many, and the server resolves every price and
 * works every total out itself. A total worked out in a browser can be changed
 * in that browser, which is exactly why this file does no arithmetic.
 */

/** Where the server is. Set in `web/.env.local`; absent means the sample site. */
export const serverAddress: string = (import.meta.env.VITE_SERVER ?? '').replace(/\/+$/, '')

export class RefusedByTheServer extends Error {
  readonly refusal: string

  readonly fields: Record<string, string>

  constructor(refused: Refusal) {
    super(refused.message)
    this.name = 'RefusedByTheServer'
    this.refusal = refused.refusal
    this.fields = refused.fields ?? {}
  }
}

async function ask<T>(path: string, how: RequestInit = {}): Promise<T> {
  const headers = new Headers(how.headers)
  headers.set('Accept', 'application/json')
  // A file upload sends a form and sets its own type.
  if (typeof how.body === 'string') {
    headers.set('Content-Type', 'application/json')
  }
  const token = session.token()
  if (token !== null) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let answer: Response
  try {
    answer = await fetch(`${serverAddress}/api/v1${path}`, { ...how, headers })
  }
  catch {
    // The server is not running, or the machine is offline. Nothing in this
    // system works without a connection, and saying so plainly is better than
    // a blank screen.
    throw new RefusedByTheServer({
      refusal: 'no_connection',
      message: 'The server did not answer. Check that it is running.',
      fields: {},
    })
  }

  if (answer.status === 204) {
    return undefined as T
  }

  const body = answer.status === 0 ? null : await answer.text()
  const parsed: unknown = body === null || body === '' ? null : JSON.parse(body)

  if (!answer.ok) {
    const refused = parsed as Refusal | null
    throw new RefusedByTheServer(
      refused?.refusal !== undefined
        ? refused
        : { refusal: 'unknown', message: `The server answered ${answer.status}.`, fields: {} },
    )
  }
  return parsed as T
}

export const theServer = {
  readOnly: false,

  async signIn(username: string, password: string): Promise<SignedIn> {
    return ask<SignedIn>('/sessions', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
  },

  async signOut(): Promise<void> {
    await ask<void>('/sessions/current', { method: 'DELETE' })
  },

  async catalogue(): Promise<CatalogueOption[]> {
    return ask<CatalogueOption[]>('/catalogue-options')
  },

  async customers(): Promise<Customer[]> {
    return ask<Customer[]>('/contacts')
  },

  async addCustomer(details: CustomerDetails): Promise<Customer> {
    return ask<Customer>('/contacts', { method: 'POST', body: JSON.stringify(details) })
  },

  async changeCustomer(id: number, details: CustomerDetails, version: number): Promise<Customer> {
    return ask<Customer>(`/contacts/${id}`, { method: 'PUT', body: JSON.stringify({ ...details, version }) })
  },

  async customerHistory(id: number): Promise<CustomerHistory> {
    return ask<CustomerHistory>(`/contacts/${id}/history`)
  },

  async settings(): Promise<Settings> {
    return ask<Settings>('/settings')
  },

  async saveShop(details: ShopDetails): Promise<Settings> {
    return ask<Settings>('/settings/shop', { method: 'PUT', body: JSON.stringify(details) })
  },

  async saveStages(service: string, labels: string[]): Promise<Settings> {
    return ask<Settings>('/settings/stages', { method: 'PUT', body: JSON.stringify({ service, labels }) })
  },

  async savePricing(depositPercent: number, rules: AddOnRule[]): Promise<Settings> {
    return ask<Settings>('/settings/pricing', { method: 'PUT', body: JSON.stringify({ depositPercent, rules }) })
  },

  async staff(): Promise<Person[]> {
    return ask<Person[]>('/staff')
  },

  async addStaff(typed: TypedPerson): Promise<Person> {
    return ask<Person>('/staff', { method: 'POST', body: JSON.stringify(typed) })
  },

  async changeStaff(id: number, typed: TypedPerson): Promise<Person> {
    return ask<Person>(`/staff/${id}`, { method: 'PUT', body: JSON.stringify(typed) })
  },

  async depositPercent(): Promise<number> {
    return (await ask<{ depositPercent: number }>('/settings/deposit-percent')).depositPercent
  },

  async orders(): Promise<Order[]> {
    return ask<Order[]>('/quotations')
  },

  async order(id: number): Promise<Order> {
    return ask<Order>(`/quotations/${id}`)
  },

  async startOrder(jobTitle: string): Promise<Order> {
    return ask<Order>('/quotations', { method: 'POST', body: JSON.stringify({ jobTitle }) })
  },

  async saveOrder(id: number, typed: TypedOrder): Promise<Order> {
    return ask<Order>(`/quotations/${id}`, { method: 'PUT', body: JSON.stringify(typed) })
  },

  /** Delete draft. The server refuses a quotation that has been sent. */
  async deleteOrder(id: number): Promise<void> {
    await ask<void>(`/quotations/${id}`, { method: 'DELETE' })
  },

  async sendOrder(id: number, validUntil: string): Promise<Order> {
    return ask<Order>(`/quotations/${id}/send`, {
      method: 'POST',
      body: JSON.stringify({ validUntil }),
    })
  },

  /** Confirm order. The server takes the total from the quotation itself; none is sent. */
  async confirmOrder(id: number, asked: ToConfirm): Promise<Confirmed> {
    return ask<Confirmed>(`/quotations/${id}/confirm`, { method: 'POST', body: JSON.stringify(asked) })
  },

  async invoices(): Promise<Invoice[]> {
    return ask<Invoice[]>('/invoices')
  },

  async invoice(id: number): Promise<Invoice> {
    return ask<Invoice>(`/invoices/${id}`)
  },

  /** Record payment. The server checks it against the balance and works the new one out. */
  async recordPayment(id: number, paid: ToPay): Promise<Invoice> {
    return ask<Invoice>(`/invoices/${id}/payments`, { method: 'POST', body: JSON.stringify(paid) })
  },

  async customerInvoice(token: string): Promise<CustomerInvoice> {
    return ask<CustomerInvoice>(`/public/invoices/${encodeURIComponent(token)}`)
  },

  async tracking(token: string): Promise<Tracking> {
    return ask<Tracking>(`/public/track/${encodeURIComponent(token)}`)
  },

  async jobs(): Promise<Job[]> {
    return ask<Job[]>('/jobs')
  },

  async job(id: number): Promise<Job> {
    return ask<Job>(`/jobs/${id}`)
  },

  async editJob(id: number, edited: EditedJob): Promise<Job> {
    return ask<Job>(`/jobs/${id}`, { method: 'PUT', body: JSON.stringify(edited) })
  },

  /** Start, finish or re-open one stage. The server checks it is allowed. */
  async moveStage(id: number, stageId: number, move: 'start' | 'finish' | 'reopen'): Promise<Job> {
    return ask<Job>(`/jobs/${id}/stages/${stageId}/${move}`, { method: 'POST' })
  },

  async targetStage(id: number, stageId: number, targetDate: string | null): Promise<Job> {
    return ask<Job>(`/jobs/${id}/stages/${stageId}/target`, {
      method: 'PUT',
      body: JSON.stringify({ targetDate }),
    })
  },

  async handOver(id: number, handOver: HandOver): Promise<Job> {
    return ask<Job>(`/jobs/${id}/hand-over`, { method: 'POST', body: JSON.stringify(handOver) })
  },

  async reopenHandOver(id: number): Promise<Job> {
    return ask<Job>(`/jobs/${id}/hand-over/reopen`, { method: 'POST' })
  },

  async restartJob(id: number): Promise<Job> {
    return ask<Job>(`/jobs/${id}/restart`, { method: 'POST' })
  },

  async cancelJob(id: number): Promise<Job> {
    return ask<Job>(`/jobs/${id}/cancel`, { method: 'POST' })
  },

  async jobFiles(id: number): Promise<JobFile[]> {
    return ask<JobFile[]>(`/jobs/${id}/files`)
  },

  async addJobFile(id: number, kind: JobFile['kind'], file: File): Promise<JobFile> {
    const form = new FormData()
    form.append('kind', kind)
    form.append('file', file)
    return ask<JobFile>(`/jobs/${id}/files`, { method: 'POST', body: form })
  },

  async removeJobFile(id: number, fileId: number): Promise<void> {
    await ask<void>(`/jobs/${id}/files/${fileId}`, { method: 'DELETE' })
  },

  /** The file itself, read with the session, for showing or opening in this browser. */
  async jobFileContent(id: number, fileId: number): Promise<Blob> {
    const token = session.token()
    const answer = await fetch(`${serverAddress}/api/v1/jobs/${id}/files/${fileId}`, {
      headers: token === null ? {} : { Authorization: `Bearer ${token}` },
    })
    if (!answer.ok) {
      throw new RefusedByTheServer({ refusal: 'not_found', message: 'That file could not be opened.', fields: {} })
    }
    return answer.blob()
  },

  async staffChoices(): Promise<StaffChoice[]> {
    return ask<StaffChoice[]>('/jobs/staff-choices')
  },

  async assignStaff(id: number, stageId: number | null, staffAccountId: number | null): Promise<Job> {
    return ask<Job>(`/jobs/${id}/assign`, { method: 'PUT', body: JSON.stringify({ stageId, staffAccountId }) })
  },

  async customerQuotation(token: string): Promise<CustomerQuotation> {
    return ask<CustomerQuotation>(`/public/quotations/${encodeURIComponent(token)}`)
  },
}

export type DataSource = typeof theServer
