import {
  CheckCircle2,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import type { Client, ClientPayment, PaymentMethod, Sale } from '../types'
import { formatDateShort, formatMoney, getSaleTotal, PAYMENT_LABELS } from '../utils/format'

interface ClientsTabProps {
  clients: Client[]
  sales: Sale[]
  payments: ClientPayment[]
  currencySymbol: string
  businessName: string
  onAddClient: (input: { name: string; phone?: string; notes?: string }) => void
  onDeleteClient: (clientId: string) => void
  onAddPayment: (input: {
    clientId: string
    amount: number
    paymentMethod: Exclude<PaymentMethod, 'fiado'>
    notes?: string
  }) => void
  onDeletePayment: (paymentId: string) => void
  onNewSaleForClient: (clientId: string) => void
}

interface ClientSummary {
  client: Client
  totalPurchased: number
  totalFiado: number
  totalPaid: number
  balance: number
  salesCount: number
}

export function ClientsTab({
  clients,
  sales,
  payments,
  currencySymbol,
  businessName,
  onAddClient,
  onDeleteClient,
  onAddPayment,
  onDeletePayment,
  onNewSaleForClient,
}: ClientsTabProps) {
  const [query, setQuery] = useState('')
  const [filterMode, setFilterMode] = useState<'all' | 'debt'>('all')
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null)
  const [showNewClient, setShowNewClient] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newNotes, setNewNotes] = useState('')

  // Payment form inside client drawer
  const [showPayForm, setShowPayForm] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<Exclude<PaymentMethod, 'fiado'>>('efectivo')
  const [payNotes, setPayNotes] = useState('')

  const summaries = useMemo<ClientSummary[]>(() => {
    return clients.map((client) => {
      const clientSales = sales.filter((s) => s.clientId === client.id)
      const clientPayments = payments.filter((p) => p.clientId === client.id)
      const totalPurchased = clientSales.reduce((acc, s) => acc + getSaleTotal(s), 0)
      const totalFiado = clientSales
        .filter((s) => s.paymentMethod === 'fiado')
        .reduce((acc, s) => acc + getSaleTotal(s), 0)
      const totalPaid = clientPayments.reduce((acc, p) => acc + p.amount, 0)
      const balance = Math.max(0, totalFiado - totalPaid)
      return {
        client,
        totalPurchased,
        totalFiado,
        totalPaid,
        balance,
        salesCount: clientSales.length,
      }
    })
  }, [clients, sales, payments])

  const totalPendingDebt = useMemo(
    () => summaries.reduce((acc, s) => acc + s.balance, 0),
    [summaries],
  )
  const debtorsCount = useMemo(
    () => summaries.filter((s) => s.balance > 0.01).length,
    [summaries],
  )

  const filteredSummaries = useMemo(() => {
    const q = query.trim().toLowerCase()
    return summaries
      .filter((s) => {
        if (filterMode === 'debt' && s.balance <= 0.01) return false
        if (!q) return true
        return (
          s.client.name.toLowerCase().includes(q) ||
          (s.client.phone ?? '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => b.balance - a.balance || a.client.name.localeCompare(b.client.name))
  }, [summaries, query, filterMode])

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.client.id === selectedClientId) ?? null,
    [summaries, selectedClientId],
  )

  const selectedLedger = useMemo(() => {
    if (!selectedClientId) return []
    const fiadoEntries = sales
      .filter((s) => s.clientId === selectedClientId && s.paymentMethod === 'fiado')
      .map((s) => ({
        id: s.id,
        kind: 'charge' as const,
        title: s.description,
        sub: `${s.quantity} u. · ${formatDateShort(s.date)}`,
        amount: getSaleTotal(s),
        date: s.date,
      }))

    const paymentEntries = payments
      .filter((p) => p.clientId === selectedClientId)
      .map((p) => ({
        id: p.id,
        kind: 'payment' as const,
        title: `Abono (${PAYMENT_LABELS[p.paymentMethod]})`,
        sub: `${formatDateShort(p.date)}${p.notes ? ` · ${p.notes}` : ''}`,
        amount: p.amount,
        date: p.date,
      }))

    return [...fiadoEntries, ...paymentEntries].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    )
  }, [selectedClientId, sales, payments])

  const handleCreateClient = (e: FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    onAddClient({
      name: newName.trim(),
      phone: newPhone.trim() || undefined,
      notes: newNotes.trim() || undefined,
    })
    setNewName('')
    setNewPhone('')
    setNewNotes('')
    setShowNewClient(false)
  }

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault()
    if (!selectedSummary) return
    const amount = Number.parseFloat(payAmount.replace(',', '.'))
    if (!Number.isFinite(amount) || amount <= 0) return
    onAddPayment({
      clientId: selectedSummary.client.id,
      amount,
      paymentMethod: payMethod,
      notes: payNotes.trim() || undefined,
    })
    setPayAmount('')
    setPayNotes('')
    setShowPayForm(false)
  }

  const openWhatsAppReminder = (summary: ClientSummary) => {
    const cleanPhone = (summary.client.phone ?? '').replace(/\D/g, '')
    const msg = `Hola ${summary.client.name}! Te comparto el resumen de tu cuenta corriente en ${businessName}: saldo pendiente ${formatMoney(summary.balance, currencySymbol)}. ¡Muchas gracias!`
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <>
      <div className="summary-mini-grid">
        <div className="mini-stat">
          <div className="mini-stat-label">Total por cobrar</div>
          <div className="mini-stat-value debt tabular">
            {formatMoney(totalPendingDebt, currencySymbol)}
          </div>
        </div>
        <div className="mini-stat">
          <div className="mini-stat-label">Clientes con deuda</div>
          <div className="mini-stat-value tabular">
            {debtorsCount} / {clients.length}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <div className="search-box" style={{ flex: 1 }}>
          <Search size={17} />
          <input
            id="clients-search-input"
            type="search"
            className="search-input"
            placeholder="Buscar cliente..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          id="add-client-btn"
          type="button"
          className="btn btn-dark btn-sm"
          style={{ borderRadius: 14, padding: '0 14px', whiteSpace: 'nowrap' }}
          onClick={() => setShowNewClient(true)}
        >
          <UserPlus size={16} />
          Nuevo
        </button>
      </div>

      <div className="chip-row">
        <button
          type="button"
          className={`chip ${filterMode === 'all' ? 'active' : ''}`}
          onClick={() => setFilterMode('all')}
        >
          Todos ({clients.length})
        </button>
        <button
          type="button"
          className={`chip ${filterMode === 'debt' ? 'active' : ''}`}
          onClick={() => setFilterMode('debt')}
        >
          Con saldo pendiente ({debtorsCount})
        </button>
      </div>

      {filteredSummaries.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <Users size={22} />
          </div>
          <h2 className="empty-title">
            {clients.length === 0 ? 'Todavía no tenés clientes' : 'Sin coincidencias'}
          </h2>
          <p className="empty-desc">
            {clients.length === 0
              ? 'Agregá clientes para llevar cuentas corrientes, fiados y registrar pagos parciales.'
              : 'No se encontraron clientes con ese filtro.'}
          </p>
          {clients.length === 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowNewClient(true)}
            >
              Crear primer cliente
            </button>
          )}
        </div>
      ) : (
        <div className="sale-list">
          {filteredSummaries.map((s) => (
            <div
              key={s.client.id}
              className="client-card"
              role="button"
              tabIndex={0}
              onClick={() => {
                setSelectedClientId(s.client.id)
                setShowPayForm(false)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSelectedClientId(s.client.id)
                  setShowPayForm(false)
                }
              }}
            >
              <div className={`client-avatar ${s.balance > 0.01 ? 'has-debt' : ''}`}>
                {s.client.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="client-info">
                <h3 className="client-name">{s.client.name}</h3>
                <p className="client-meta tabular">
                  {s.salesCount} {s.salesCount === 1 ? 'compra' : 'compras'} · Total{' '}
                  {formatMoney(s.totalPurchased, currencySymbol)}
                </p>
              </div>
              <div className="client-balance tabular">
                {s.balance > 0.01 ? (
                  <>
                    <span className="balance-amount">
                      {formatMoney(s.balance, currencySymbol)}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Debe</span>
                  </>
                ) : (
                  <span className="balance-ok">Al día</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Client Modal */}
      {showNewClient && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setShowNewClient(false)}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <h2 className="modal-title">Nuevo cliente</h2>
              <button type="button" className="icon-btn" aria-label="Cerrar" onClick={() => setShowNewClient(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleCreateClient}>
              <div className="field">
                <label htmlFor="client-name-input" className="field-label">
                  Nombre completo *
                </label>
                <input
                  id="client-name-input"
                  type="text"
                  className="input"
                  placeholder="Ej: Juan Pérez"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="client-phone-input" className="field-label">
                  Teléfono / WhatsApp (opcional)
                </label>
                <input
                  id="client-phone-input"
                  type="tel"
                  className="input"
                  placeholder="Ej: 5491155551234"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="client-notes-input" className="field-label">
                  Notas (opcional)
                </label>
                <input
                  id="client-notes-input"
                  type="text"
                  className="input"
                  placeholder="Ej: Paga los viernes"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                Guardar cliente
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Client Account Detail Drawer */}
      {selectedSummary && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setSelectedClientId(null)}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <div>
                <h2 className="modal-title">{selectedSummary.client.name}</h2>
                {selectedSummary.client.phone && (
                  <p className="sale-sub" style={{ margin: 0 }}>
                    Tel: {selectedSummary.client.phone}
                  </p>
                )}
              </div>
              <button type="button" className="icon-btn" aria-label="Cerrar" onClick={() => setSelectedClientId(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div className="summary-mini-grid">
                <div className="mini-stat" style={{ background: 'var(--bg-muted)' }}>
                  <div className="mini-stat-label">Saldo pendiente</div>
                  <div
                    className={`mini-stat-value tabular ${selectedSummary.balance > 0.01 ? 'debt' : 'profit'}`}
                  >
                    {formatMoney(selectedSummary.balance, currencySymbol)}
                  </div>
                </div>
                <div className="mini-stat" style={{ background: 'var(--bg-muted)' }}>
                  <div className="mini-stat-label">Total abonado</div>
                  <div className="mini-stat-value profit tabular">
                    {formatMoney(selectedSummary.totalPaid, currencySymbol)}
                  </div>
                </div>
              </div>

              {selectedSummary.client.notes && (
                <p className="sale-sub" style={{ margin: 0 }}>
                  Nota: {selectedSummary.client.notes}
                </p>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {selectedSummary.balance > 0.01 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setPayAmount(String(selectedSummary.balance))
                      setShowPayForm((prev) => !prev)
                    }}
                  >
                    <CheckCircle2 size={15} />
                    Registrar abono
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    const id = selectedSummary.client.id
                    setSelectedClientId(null)
                    onNewSaleForClient(id)
                  }}
                >
                  <Plus size={15} />
                  Nueva venta
                </button>
                {selectedSummary.balance > 0.01 && (
                  <button
                    type="button"
                    className="btn btn-whatsapp btn-sm btn-block"
                    onClick={() => openWhatsAppReminder(selectedSummary)}
                  >
                    <MessageCircle size={15} />
                    Enviar resumen por WhatsApp
                  </button>
                )}
              </div>

              {showPayForm && (
                <form
                  className="release-box"
                  onSubmit={handleRecordPayment}
                  style={{ borderColor: 'rgba(5, 150, 105, 0.25)' }}
                >
                  <strong style={{ fontSize: 13.5 }}>Registrar pago recibido</strong>
                  <div className="form-grid-2">
                    <div className="field">
                      <label htmlFor="pay-amount-input" className="field-label">
                        Monto ({currencySymbol})
                      </label>
                      <input
                        id="pay-amount-input"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0.01"
                        className="input tabular"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="pay-method-select" className="field-label">
                        Medio
                      </label>
                      <select
                        id="pay-method-select"
                        className="select"
                        value={payMethod}
                        onChange={(e) =>
                          setPayMethod(e.target.value as Exclude<PaymentMethod, 'fiado'>)
                        }
                      >
                        <option value="efectivo">Efectivo</option>
                        <option value="transferencia">Transferencia</option>
                        <option value="tarjeta">Tarjeta</option>
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    className="input"
                    placeholder="Nota del pago (opcional)"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      Confirmar pago
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowPayForm(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              <div>
                <h3 className="card-title" style={{ marginBottom: 8 }}>
                  Movimientos de cuenta corriente ({selectedLedger.length})
                </h3>
                {selectedLedger.length === 0 ? (
                  <p className="sale-sub">Este cliente no tiene ventas fiadas ni pagos registrados.</p>
                ) : (
                  <div>
                    {selectedLedger.map((entry) => (
                      <div key={entry.id} className="ledger-row">
                        <div style={{ minWidth: 0 }}>
                          <p className="ledger-title">{entry.title}</p>
                          <p className="ledger-sub">{entry.sub}</p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={`ledger-amount tabular ${entry.kind}`}>
                            {entry.kind === 'charge' ? '+' : '−'}
                            {formatMoney(entry.amount, currencySymbol)}
                          </span>
                          {entry.kind === 'payment' && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label="Eliminar abono"
                              onClick={() => onDeletePayment(entry.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-danger-outline btn-sm btn-block"
                onClick={() => {
                  onDeleteClient(selectedSummary.client.id)
                  setSelectedClientId(null)
                }}
              >
                <Trash2 size={14} />
                Eliminar cliente
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
