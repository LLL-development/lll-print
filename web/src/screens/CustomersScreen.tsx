import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, MoreVertical, UserPlus } from 'lucide-react'

import { CustomerForm } from '../components/customers/CustomerForm'
import { CustomerHistory } from '../components/customers/CustomerHistory'
import { NEW_QUOTE_TITLE } from '../components/orders/orderForm'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { SearchField } from '../components/ui/SearchField'
import { Sheet } from '../components/ui/Sheet'
import { data } from '../lib/api/source'
import { whatsAppLink } from '../lib/whatsApp'
import type { Customer, Order } from '../lib/types'
import { may, me, seesPrices } from '../lib/access'
import '../styles/customers.css'

/**
 * Customers, laid out like canvas-F Contacts.html: search, Add Customer, and
 * one row per customer with how many quotations and the newest one. The name
 * opens Customer history; the more menu holds Edit.
 *
 * <p>Left off: Delete in the more menu (the server keeps every customer, so
 * quotations and invoices always point at a real one). The page head is the
 * shared one at the Dashboard's sizes, without the board's icon square.
 */
export default function CustomersScreen() {
  const goTo = useNavigate()
  const held = useQueryClient()
  const [looking, setLooking] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [opened, setOpened] = useState<number | null>(null)
  const [menuFor, setMenuFor] = useState<number | null>(null)
  const [refused, setRefused] = useState<string | null>(null)

  const customers = useQuery({ queryKey: ['customers'], queryFn: () => data.customers() })
  // Only what this person may do (BUILD_PLAN step 7). History is all money.
  const canAdd = may(me(), 'customers', 'add')
  const canEdit = may(me(), 'customers', 'edit')
  const canQuote = may(me(), 'documents', 'add') && seesPrices(me())
  const canHistory = seesPrices(me())

  const startFor = useMutation({
    mutationFn: async (customer: Customer) => ({ customer, started: await data.startOrder(NEW_QUOTE_TITLE) }),
    onSuccess: async ({ customer, started }: { customer: Customer; started: Order }) => {
      await held.invalidateQueries({ queryKey: ['orders'] })
      goTo(`/orders/${started.id}`, { state: { customerId: customer.id } })
    },
    onError: (notStarted: Error) => setRefused(notStarted.message),
  })

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return (customers.data ?? []).filter(customer => wanted === ''
      || [customer.name, customer.phone ?? '', customer.email ?? ''].join(' ').toLowerCase().includes(wanted))
  }, [customers.data, looking])

  return (
    <div className="cus cus-page">
      <PageHead
        title="Customers"
        what="Manage your customer connections"
        actions={(
          <div className="pact">
            <SearchField label="Search customers" value={looking} onChange={setLooking} placeholder="Search customers..." />
            {canAdd && (
              <button type="button" className="primary" onClick={() => setAdding(true)}>
                <UserPlus size={17} strokeWidth={2.2} aria-hidden="true" />
                Add Customer
              </button>
            )}
          </div>
        )}
      />

      {refused !== null && <p className="refused" role="alert">{refused}</p>}

      {customers.isPending && <EmptyState>Reading the customers...</EmptyState>}
      {customers.isError && <EmptyState>{(customers.error as Error).message}</EmptyState>}
      {customers.isSuccess && showing.length === 0 && <EmptyState>No customers found.</EmptyState>}

      {showing.length > 0 && (
        <Sheet>
          <div className="tbl">
            <table aria-label="Customers">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Email</th>
                  <th scope="col" className="r">Quotations</th>
                  <th scope="col">Latest</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {showing.map(customer => (
                  <tr key={customer.id}>
                    <td className="c-nm">
                      {canHistory ? (
                        <button type="button" className="nml" title="Open history" onClick={() => setOpened(customer.id)}>
                          {customer.name}
                        </button>
                      ) : <span className="nm">{customer.name}</span>}
                    </td>
                    <td className="c-ph"><span className="ph">{customer.phone ?? ''}</span></td>
                    <td className="c-em">{customer.email ?? ''}</td>
                    <td className="r c-qt"><span className="mlab">Quotations </span>{customer.quotations ?? 0}</td>
                    <td className="c-lt">
                      {customer.latestNumber != null && (
                        <span className="latest">
                          <span>{customer.latestJobTitle}</span>
                          <span className="q">{customer.latestNumber}</span>
                        </span>
                      )}
                    </td>
                    <td className="c-ac">
                      <div className="acts">
                        {customer.phone !== null && (
                          <a
                            href={whatsAppLink(customer.phone)}
                            className="ibtn"
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`WhatsApp ${customer.name}`}
                          >
                            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
                          </a>
                        )}
                        {canQuote && (
                          <button
                            type="button"
                            className="sbtn"
                            disabled={startFor.isPending}
                            onClick={() => startFor.mutate(customer)}
                          >
                            New Quote
                          </button>
                        )}
                        {canEdit && <span className="more">
                          <button
                            type="button"
                            className="ibtn"
                            aria-label={`More actions for ${customer.name}: edit`}
                            aria-haspopup="menu"
                            aria-expanded={menuFor === customer.id}
                            onClick={() => setMenuFor(menuFor === customer.id ? null : customer.id)}
                          >
                            <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
                          </button>
                          {menuFor === customer.id && (
                            <div
                              className="umenu"
                              role="menu"
                              onKeyDown={event => {
                                if (event.key === 'Escape') {
                                  setMenuFor(null)
                                }
                              }}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuFor(null)
                                  setEditing(customer)
                                }}
                              >
                                Edit
                              </button>
                            </div>
                          )}
                        </span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Sheet>
      )}

      {adding && <CustomerForm onClose={() => setAdding(false)} />}
      {editing !== null && <CustomerForm editing={editing} onClose={() => setEditing(null)} />}
      {opened !== null && editing === null && (
        <CustomerHistory
          customerId={opened}
          onClose={() => setOpened(null)}
          onEdit={customer => setEditing(customer)}
          onNewQuote={customer => startFor.mutate(customer)}
        />
      )}
    </div>
  )
}
