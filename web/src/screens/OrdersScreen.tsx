import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { FileText, Inbox, Plus, Search } from 'lucide-react'

import { PageHead } from '../components/layout/Frame'
import { ringgit } from '../lib/money'
import { data } from '../lib/api/source'
import type { Order, OrderState } from '../lib/types'

/**
 * The orders, newest first (FR-1.2, FR-14).
 *
 * <p>This is a list of quotation documents, so it is built as a table: the
 * number, who it is for, what it comes to and where it has got to, one row per
 * order. Cards with a big job name belong on the jobs screen, where a row is a
 * thing being made rather than a document being read.
 *
 * <p>Above it sits one search box and one narrowing box. Counters and filter
 * chips belong on the jobs screen too; on a list of documents they were noise
 * between the reader and the list.
 */

/**
 * The name a brand new order carries until it is given a real one.
 *
 * <p>Pressing Start an order opens the form straight away, as the reference
 * does, rather than stopping first to ask what the order is called. The job
 * title is the first field inside the form, which is where it is renamed. The
 * server will not accept a blank one, so the order starts with this.
 */
const untitled = 'New order'

const inPlainWords: Record<string, string> = {
  draft: 'Draft',
  sent: 'Pending',
  agreed: 'Accepted',
  converted: 'Converted',
  cancelled: 'Cancelled',
}

const states: { key: OrderState | 'all'; label: string }[] = [
  { key: 'all', label: 'Any status' },
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Pending' },
  { key: 'agreed', label: 'Accepted' },
  { key: 'converted', label: 'Converted' },
  { key: 'cancelled', label: 'Cancelled' },
]

export default function OrdersScreen() {
  const goTo = useNavigate()
  const held = useQueryClient()
  const [refused, setRefused] = useState<string | null>(null)
  const [looking, setLooking] = useState('')
  const [narrowedTo, setNarrowedTo] = useState<OrderState | 'all'>('all')

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })

  const startOrder = useMutation({
    mutationFn: (title: string) => data.startOrder(title),
    onSuccess: async (started: Order) => {
      await held.invalidateQueries({ queryKey: ['orders'] })
      goTo(`/orders/${started.id}`)
    },
    onError: (notStarted: Error) => setRefused(notStarted.message),
  })

  const all = useMemo(() => orders.data ?? [], [orders.data])

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return all.filter(order => {
      if (narrowedTo !== 'all' && order.state !== narrowedTo) {
        return false
      }
      if (wanted === '') {
        return true
      }
      return [order.number, order.jobTitle, order.customerName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(wanted)
    })
  }, [all, looking, narrowedTo])

  return (
    <>
      <PageHead
        icon={FileText}
        title="Orders"
        what="Every order the shop has typed, newest first."
        actions={
          <button
            type="button"
            className="primary"
            disabled={startOrder.isPending}
            onClick={() => {
              setRefused(null)
              startOrder.mutate(untitled)
            }}
          >
            <Plus size={16} />
            Start an order
          </button>
        }
      />

      {refused !== null && <p className="notice notice-refused">{refused}</p>}

      {orders.isPending && <p className="quiet">Reading the orders…</p>}

      {orders.isError && (
        <p className="notice notice-refused">{(orders.error as Error).message}</p>
      )}

      {all.length > 0 && (
        <div className="sifter">
          <div className="looking-box">
            <Search size={16} />
            <input
              type="search"
              className="looking"
              value={looking}
              placeholder="Find by number, job name or customer"
              aria-label="Find an order"
              onChange={event => setLooking(event.target.value)}
            />
          </div>
          <select
            className="narrowing"
            value={narrowedTo}
            aria-label="Show only one status"
            onChange={event => setNarrowedTo(event.target.value as OrderState | 'all')}
          >
            {states.map(({ key, label }) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
      )}

      {orders.data !== undefined && all.length === 0 && (
        <div className="nothing-here">
          <Inbox size={28} />
          <p>No orders yet. Press <strong>Start an order</strong> to begin one.</p>
        </div>
      )}

      {all.length > 0 && showing.length === 0 && (
        <div className="nothing-here">
          <Search size={28} />
          <p>
            Nothing matches. Clear the box, or set the status back to{' '}
            <strong>Any status</strong>.
          </p>
        </div>
      )}

      {showing.length > 0 && (
        <div className="card table-card">
          <div className="grid-scrolls">
            <table className="orders-table">
              <thead>
                <tr>
                  {/* The reference's own order: the document number, a date,
                      who it is for, what kind of work it is, the money, then
                      where it has got to. Ours holds the job name in the slot
                      theirs gives to the kind of printing, because that is
                      what our row knows and the shop recognises an order by
                      its name. */}
                  <th scope="col">Number</th>
                  <th scope="col">Date</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Job</th>
                  <th scope="col" className="money">Amount</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {showing.map(order => (
                  <tr
                    key={order.id}
                    className="order-line"
                    onClick={() => goTo(`/orders/${order.id}`)}
                  >
                    <td>
                      {/* The whole row opens the order. This is the part a
                          keyboard reaches, so it carries the real action. */}
                      <button
                        type="button"
                        className="as-link"
                        onClick={event => {
                          event.stopPropagation()
                          goTo(`/orders/${order.id}`)
                        }}
                      >
                        {order.number}
                      </button>
                    </td>
                    <td>{order.dateWanted ?? <span className="quiet">&mdash;</span>}</td>
                    <td>
                      {order.customerName ?? <span className="quiet">Not chosen yet</span>}
                    </td>
                    <td className="order-job">{order.jobTitle}</td>
                    <td className="money">{ringgit(order.grandTotalSen)}</td>
                    <td><State state={order.state} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}

export function State({ state }: { state: string }) {
  return <span className={`state state-${state}`}>{inPlainWords[state] ?? state}</span>
}
