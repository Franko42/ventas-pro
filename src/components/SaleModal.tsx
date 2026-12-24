import { Banknote, Clock, CreditCard, Landmark, Plus, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import type { Client, PaymentMethod, Sale } from '../types'
import { formatMoney, toLocalDateTimeInputValue } from '../utils/format'

interface SaleModalProps {
  initialSale?: Sale | null
  defaultClientId?: string
  clients: Client[]
  existingSales: Sale[]
  currencySymbol: string
  onSave: (
    saleInput: Omit<Sale, 'id'>,
    editingId?: string,
    newClient?: { name: string; phone?: string },
  ) => void
  onClose: () => void
}

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'fiado', label: 'Fiado' },
]

export function SaleModal({
  initialSale,
  defaultClientId,
  clients,
  existingSales,
  currencySymbol,
  onSave,
  onClose,
}: SaleModalProps) {
  const [description, setDescription] = useState(initialSale?.description ?? '')
  const [quantity, setQuantity] = useState(initialSale?.quantity ?? 1)
  const [unitPrice, setUnitPrice] = useState(initialSale ? String(initialSale.unitPrice) : '')
  const [unitCost, setUnitCost] = useState(
    initialSale && initialSale.unitCost > 0 ? String(initialSale.unitCost) : '',
  )
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialSale?.paymentMethod ?? 'efectivo',
  )
  const [clientId, setClientId] = useState(initialSale?.clientId ?? defaultClientId ?? '')
  const [creatingClient, setCreatingClient] = useState(false)
  const [newClientName, setNewClientName] = useState('')
  const [newClientPhone, setNewClientPhone] = useState('')
  const [dateInput, setDateInput] = useState(
    initialSale ? toLocalDateTimeInputValue(new Date(initialSale.date)) : toLocalDateTimeInputValue(),
  )
  const [notes, setNotes] = useState(initialSale?.notes ?? '')
  const [error, setError] = useState('')

  // Smart quick suggestions from recent unique items
  const quickItems = useMemo(() => {
    const seen = new Map<string, Sale>()
    const sorted = existingSales
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    for (const s of sorted) {
      const key = s.description.trim().toLowerCase()
      if (!seen.has(key)) seen.set(key, s)
      if (seen.size >= 5) break
    }
    return Array.from(seen.values())
  }, [existingSales])

  const parsedPrice = Math.max(0, Number.parseFloat(unitPrice.replace(',', '.')) || 0)
  const parsedCost = Math.max(0, Number.parseFloat(unitCost.replace(',', '.')) || 0)
  const safeQty = Math.max(1, Number(quantity) || 1)
  const totalRevenue = safeQty * parsedPrice
  const totalCost = safeQty * parsedCost
  const netProfit = totalRevenue - totalCost
  const marginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError('')

    if (!description.trim()) {
      setError('Ingresá un concepto o producto para la venta.')
      return
    }
    if (parsedPrice <= 0) {
      setError('Ingresá un precio de venta mayor a 0.')
      return
    }

    const wantsNewClient = creatingClient && newClientName.trim().length > 0
    if (paymentMethod === 'fiado' && !clientId && !wantsNewClient) {
      setError('Para ventas fiadas elegí un cliente o creá uno nuevo.')
      setCreatingClient(clients.length === 0)
      return
    }

    const selectedClient = clients.find((c) => c.id === clientId)
    const isoDate = dateInput ? new Date(dateInput).toISOString() : new Date().toISOString()

    onSave(
      {
        description: description.trim(),
        quantity: safeQty,
        unitPrice: parsedPrice,
        unitCost: parsedCost,
        paymentMethod,
        clientId: wantsNewClient ? undefined : selectedClient?.id,
        clientName: wantsNewClient ? newClientName.trim() : selectedClient?.name,
        date: isoDate,
        notes: notes.trim() || undefined,
      },
      initialSale?.id,
      wantsNewClient
        ? { name: newClientName.trim(), phone: newClientPhone.trim() || undefined }
        : undefined,
    )
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h2 id="sale-modal-title" className="modal-title">
            {initialSale ? 'Editar venta' : 'Nueva venta rápida'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="sale-desc-input" className="field-label">
              Concepto / Producto *
            </label>
            <input
              id="sale-desc-input"
              type="text"
              className="input"
              placeholder="Ej: Auriculares, Remera, Servicio..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              autoFocus
            />
            {!initialSale && quickItems.length > 0 && (
              <div className="suggestions-wrap">
                {quickItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="suggestion-pill"
                    onClick={() => {
                      setDescription(item.description)
                      setUnitPrice(String(item.unitPrice))
                      setUnitCost(item.unitCost > 0 ? String(item.unitCost) : '')
                    }}
                  >
                    {item.description}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="sale-price-input" className="field-label">
                Precio venta ({currencySymbol}) *
              </label>
              <input
                id="sale-price-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className="input tabular"
                placeholder="0"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="sale-cost-input" className="field-label">
                Costo unit. ({currencySymbol})
              </label>
              <input
                id="sale-cost-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className="input tabular"
                placeholder="Opcional"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <span className="field-label">Cantidad</span>
              <div className="stepper">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Restar cantidad"
                >
                  −
                </button>
                <input
                  id="sale-qty-input"
                  type="number"
                  min="1"
                  className="tabular"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Sumar cantidad"
                >
                  +
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="sale-date-input" className="field-label">
                Fecha y hora
              </label>
              <input
                id="sale-date-input"
                type="datetime-local"
                className="input"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
              />
            </div>
          </div>

          {/* Live Profit Preview */}
          <div className={`profit-preview ${netProfit < 0 ? 'loss' : ''}`}>
            <div>
              <div className="profit-preview-label">Total venta</div>
              <div className="tabular" style={{ fontSize: 16, fontWeight: 800 }}>
                {formatMoney(totalRevenue, currencySymbol)}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="profit-preview-label">
                Ganancia estimada ({marginPct.toFixed(0)}%)
              </div>
              <div className="profit-preview-val tabular">
                {netProfit >= 0 ? '+' : ''}
                {formatMoney(netProfit, currencySymbol)}
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="field">
            <span className="field-label">Método de pago</span>
            <div className="segment-grid">
              {METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`segment-btn ${m.value} ${paymentMethod === m.value ? 'active' : ''}`}
                  onClick={() => setPaymentMethod(m.value)}
                >
                  {m.value === 'efectivo' && <Banknote size={15} />}
                  {m.value === 'transferencia' && <Landmark size={15} />}
                  {m.value === 'tarjeta' && <CreditCard size={15} />}
                  {m.value === 'fiado' && <Clock size={15} />}
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Client Selector */}
          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="sale-client-select" className="field-label">
                Cliente {paymentMethod === 'fiado' ? '(requerido para fiado) *' : '(opcional)'}
              </label>
              <button
                type="button"
                className="card-link"
                style={{ padding: 0 }}
                onClick={() => {
                  setCreatingClient((prev) => !prev)
                  if (!creatingClient) setClientId('')
                }}
              >
                {creatingClient ? 'Elegir existente' : '+ Nuevo cliente'}
              </button>
            </div>

            {creatingClient ? (
              <div className="form-grid-2">
                <input
                  id="new-client-name-inline"
                  type="text"
                  className="input"
                  placeholder="Nombre del cliente *"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
                <input
                  id="new-client-phone-inline"
                  type="tel"
                  className="input"
                  placeholder="WhatsApp (opc.)"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                />
              </div>
            ) : (
              <select
                id="sale-client-select"
                className="select"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              >
                <option value="">Sin cliente asignado</option>
                {clients
                  .slice()
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            )}
          </div>

          <div className="field">
            <label htmlFor="sale-notes-input" className="field-label">
              Notas (opcional)
            </label>
            <input
              id="sale-notes-input"
              type="text"
              className="input"
              placeholder="Detalle adicional, seña, entrega..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error && (
            <p style={{ margin: 0, color: 'var(--rose-600)', fontSize: 13, fontWeight: 600 }}>
              {error}
            </p>
          )}

          <button id="save-sale-btn" type="submit" className="btn btn-primary btn-block">
            <Plus size={18} />
            {initialSale ? 'Guardar cambios' : 'Registrar venta'}
          </button>
        </form>
      </div>
    </div>
  )
}
