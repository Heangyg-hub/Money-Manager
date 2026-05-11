import { useState, useEffect, useCallback } from 'react'

/* ── helpers ── */
function fmtAmount(v, symbol = '$') {
  return `${symbol}${Number(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}
function fmtKHR(v, rate) {
  if (!rate || rate <= 0) return null
  return `${Math.round(Number(v) * rate).toLocaleString('en-US')}៛`
}
function fmtDate(str) {
  const d = new Date(str + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* ── Notification hook ── */
let _nid = 0
function useNotifications() {
  const [notifs, setNotifs] = useState([])
  const push = useCallback((msg, kind = 'success') => {
    const id = ++_nid
    setNotifs(n => [...n, { id, msg, kind }])
    setTimeout(() => setNotifs(n => n.filter(x => x.id !== id)), 3200)
  }, [])
  return { notifs, push }
}

/* ── Confirm Dialog ── */
function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div className="confirm-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
      <div className="confirm-dialog">
        <div className="confirm-dialog-icon">🏦</div>
        <div className="confirm-dialog-title">Withdraw from Bank?</div>
        <div className="confirm-dialog-message">{message}</div>
        <div className="confirm-dialog-actions">
          <button className="btn-cancel" onClick={onCancel}>Cancel</button>
          <button className="btn-confirm-delete" onClick={onConfirm}>Yes, Withdraw</button>
        </div>
      </div>
    </div>
  )
}

/* ── Leftover Summary Panel ── */
function LeftoverPanel({
  allocated,
  spent,
  remaining,
  salary,
  symbol,
  showKHR,
  khrRate,
  periodInfo,
  isBimonthly,
  periodDepositedTotal = 0,
  periodDepositedByCategory = {},
  onQuickDeposit
}) {
  if (!salary || salary <= 0) return null

  const categories = [
    {
      id: 'needs',
      label: 'Needs',
      icon: '🏠',
      color: 'var(--color-needs)',
      bg: 'var(--color-needs-bg)',
      allocated: allocated?.needs || 0,
      spent: spent?.needs || 0,
    },
    {
      id: 'wants',
      label: 'Wants',
      icon: '🎉',
      color: 'var(--color-wants)',
      bg: 'var(--color-wants-bg)',
      allocated: allocated?.wants || 0,
      spent: spent?.wants || 0,
    },
    {
      id: 'savings',
      label: 'Savings & Debt',
      icon: '🏦',
      color: 'var(--color-savings)',
      bg: 'var(--color-savings-bg)',
      allocated: allocated?.savings || 0,
      spent: spent?.savings || 0,
    },
  ]

  const totalLeftover = Math.max(0, remaining - periodDepositedTotal)

  return (
    <div className="bank-leftover-panel">
      <div className="bank-leftover-header">
        <div className="bank-leftover-title">
          💡 Current Period Leftover
          {isBimonthly && periodInfo && (
            <span className="bank-leftover-period-tag">{periodInfo.label}</span>
          )}
        </div>
        <div className="bank-leftover-sub">
          Money not yet spent — you can deposit any leftover into your bank
        </div>
      </div>

      {/* Per-category breakdown */}
      <div className="bank-leftover-grid">
        {categories.map(cat => {
          const leftoverRaw = Math.max(0, cat.allocated - cat.spent)
          const depositedForCategory = Number(periodDepositedByCategory?.[cat.id] || 0)
          const leftover = Math.max(0, leftoverRaw - depositedForCategory)
          const usedPct = cat.allocated > 0 ? Math.min(100, (cat.spent / cat.allocated) * 100) : 0
          const isOver = cat.spent > cat.allocated

          return (
            <div key={cat.id} className="bank-leftover-card">
              <div className="bank-leftover-card-top">
                <span className="bank-leftover-card-icon">{cat.icon}</span>
                <span className="bank-leftover-card-label" style={{ color: cat.color }}>{cat.label}</span>
              </div>

              {/* mini progress bar */}
              <div className="bank-leftover-progress-track">
                <div
                  className="bank-leftover-progress-fill"
                  style={{
                    width: `${usedPct}%`,
                    background: isOver ? 'var(--color-danger)' : cat.color,
                  }}
                />
              </div>

              <div className="bank-leftover-row">
                <div>
                  <div className="bank-leftover-card-sublabel">Allocated</div>
                  <div className="bank-leftover-card-val">{fmtAmount(cat.allocated, symbol)}</div>
                </div>
                <div>
                  <div className="bank-leftover-card-sublabel">Spent</div>
                  <div className="bank-leftover-card-val" style={{ color: cat.color }}>{fmtAmount(cat.spent, symbol)}</div>
                </div>
                <div>
                  <div className="bank-leftover-card-sublabel">Leftover</div>
                  <div className="bank-leftover-card-val bank-leftover-highlight">
                    {fmtAmount(leftover, symbol)}
                  </div>
                  {depositedForCategory > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Deposited this period: {fmtAmount(depositedForCategory, symbol)}
                    </div>
                  )}
                  {showKHR && khrRate > 0 && (
                    <div style={{ fontSize: 11, color: '#d4a843' }}>{fmtKHR(leftover, khrRate)}</div>
                  )}
                </div>
              </div>

              {leftover > 0 && (
                <button
                  className="bank-quick-deposit-btn"
                  onClick={() => onQuickDeposit(cat, leftover)}
                  id={`btn-quick-deposit-${cat.id}`}
                >
                  ➕ Deposit {fmtAmount(leftover, symbol)} leftover
                </button>
              )}
              {isOver && (
                <div className="bank-over-badge">⚠ Over budget by {fmtAmount(cat.spent - cat.allocated, symbol)}</div>
              )}
            </div>
          )
        })}
      </div>

      {/* Total leftover footer */}
      <div className="bank-leftover-total">
        <div className="bank-leftover-total-left">
          <span className="bank-leftover-total-label">Total Unspent Budget</span>
          {periodDepositedTotal > 0 && (
            <span className="bank-leftover-total-khr" style={{ color: 'var(--text-muted)' }}>
              Deposited this period: {fmtAmount(periodDepositedTotal, symbol)}
            </span>
          )}
          {showKHR && khrRate > 0 && (
            <span className="bank-leftover-total-khr">{fmtKHR(totalLeftover, khrRate)}</span>
          )}
        </div>
        <div className="bank-leftover-total-right">
          <span className="bank-leftover-total-amount">{fmtAmount(totalLeftover, symbol)}</span>
          {totalLeftover > 0 && (
            <button
              className="bank-deposit-all-btn"
              id="btn-deposit-all-leftover"
              onClick={() => onQuickDeposit({ id: 'all', label: 'All categories', icon: '💰' }, totalLeftover)}
            >
              🏦 Deposit All
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════
   CURRENCY BANK PAGE
══════════════════════════════════════ */
export default function CurrencyBankPage({
  salaryInfo,
  salary = 0,
  allocated = {},
  spent = {},
  remaining = 0,
  periodInfo = null,
  isBimonthly = false,
  totalPeriodDays = 0,
  daysLeft = 0,
}) {
  const symbol   = salaryInfo?.symbol  || '$'
  const khrRate  = salaryInfo?.khrRate || 0
  const showKHR  = salaryInfo?.showKHR || false
  const currency = salaryInfo?.currency || 'USD'

  const [entries, setEntries]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [tab, setTab]               = useState('overview')
  const [saving, setSaving]         = useState(false)
  const [confirmDel, setConfirmDel] = useState(null)
  const [editingId, setEditingId]   = useState(null)
  const [editVals, setEditVals]     = useState({})
  const { notifs, push }            = useNotifications()

  const blankForm = {
    label: '', amount: '', inputCurrency: currency,
    note: '', date: todayISO(), periodLabel: '',
  }
  const [form, setForm] = useState(blankForm)

  /* fetch entries */
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/bank')
        if (res.ok) setEntries(await res.json())
      } catch (err) { console.error(err) }
      finally { setLoading(false) }
    }
    load()
  }, [])

  const totalDeposited = entries.reduce((s, e) => s + e.amount, 0)
  const currentPeriodLabel = isBimonthly && periodInfo?.label ? periodInfo.label : ''

  const detectDepositCategory = useCallback((entry) => {
    const text = `${entry?.label || ''} ${entry?.note || ''}`.toLowerCase()
    if (text.includes('all categories')) return 'all'
    if (text.includes('needs')) return 'needs'
    if (text.includes('wants')) return 'wants'
    if (text.includes('savings') || text.includes('debt')) return 'savings'
    return null
  }, [])

  const periodEntries = currentPeriodLabel
    ? entries.filter(e => (e?.periodLabel || '').trim() === currentPeriodLabel)
    : []
  const periodDepositedTotal = periodEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const periodDepositedByCategory = periodEntries.reduce((acc, e) => {
    const category = detectDepositCategory(e)
    if (!category || category === 'all') return acc
    acc[category] = (acc[category] || 0) + (Number(e.amount) || 0)
    return acc
  }, { needs: 0, wants: 0, savings: 0 })

  /* quick-deposit pre-fill from leftover panel */
  function handleQuickDeposit(cat, leftover) {
    const periodTag = isBimonthly && periodInfo ? periodInfo.label : ''
    setForm({
      label: `${cat.label} leftover${periodTag ? ' — ' + periodTag : ''}`,
      amount: String(Number(leftover).toFixed(2)),
      inputCurrency: currency,
      note: `Unspent ${cat.label} budget`,
      date: todayISO(),
      periodLabel: periodTag,
    })
    setTab('deposit')
  }

  /* deposit */
  async function handleDeposit(ev) {
    ev.preventDefault()
    if (!form.label.trim() || !form.amount || Number(form.amount) <= 0) {
      push('Please fill all required fields.', 'error'); return
    }
    setSaving(true)
    let finalAmount = Number(form.amount)
    const rate = khrRate > 0 ? khrRate : 4000
    if (form.inputCurrency === 'KHR' && currency === 'USD') finalAmount /= rate
    else if (form.inputCurrency === 'USD' && currency === 'KHR') finalAmount *= rate

    const payload = {
      id: Date.now(),
      label: form.label.trim(),
      amount: finalAmount,
      originalAmount: Number(form.amount),
      originalCurrency: form.inputCurrency,
      note: form.note.trim(),
      date: form.date,
      periodLabel: form.periodLabel.trim(),
    }
    try {
      const res = await fetch('/api/bank', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error('Failed to deposit')
      const saved = await res.json()
      setEntries(prev => [saved, ...prev])
      setForm({ ...blankForm, inputCurrency: currency })
      setTab('overview')
      push(`✅ Deposited ${fmtAmount(saved.amount, symbol)} into your Currency Bank!`, 'success')
    } catch (err) { push(err.message, 'error') }
    finally { setSaving(false) }
  }

  /* withdraw */
  async function doWithdraw() {
    try {
      const res = await fetch(`/api/bank/${confirmDel.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to withdraw')
      setEntries(prev => prev.filter(e => e.id !== confirmDel.id))
      push(`Withdrew "${confirmDel.label}" from your bank.`, 'info')
      setConfirmDel(null)
    } catch (err) { push(err.message, 'error') }
  }

  /* edit */
  function startEdit(entry) {
    setEditingId(entry.id)
    setEditVals({
      label: entry.label, amount: entry.originalAmount || entry.amount,
      inputCurrency: entry.originalCurrency || currency,
      note: entry.note || '', date: entry.date, periodLabel: entry.periodLabel || '',
    })
  }
  async function saveEdit(id) {
    let finalAmount = Number(editVals.amount)
    const rate = khrRate > 0 ? khrRate : 4000
    if (editVals.inputCurrency === 'KHR' && currency === 'USD') finalAmount /= rate
    else if (editVals.inputCurrency === 'USD' && currency === 'KHR') finalAmount *= rate
    const payload = {
      label: editVals.label, amount: finalAmount,
      originalAmount: Number(editVals.amount), originalCurrency: editVals.inputCurrency,
      note: editVals.note, date: editVals.date, periodLabel: editVals.periodLabel,
    }
    try {
      const res = await fetch(`/api/bank/${id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error('Failed to update')
      const updated = await res.json()
      setEntries(prev => prev.map(e => e.id === id ? { ...e, ...updated } : e))
      setEditingId(null)
      push('Bank entry updated!', 'success')
    } catch (err) { push(err.message, 'error') }
  }

  /* sparkline */
  const last6 = [...entries].slice(0, 6).reverse()
  const maxAmt = Math.max(...last6.map(e => e.amount), 1)

  return (
    <div className="bank-page">

      {/* NOTIFICATIONS */}
      <div className="notification-container">
        {notifs.map(n => (
          <div key={n.id} className={`notification ${n.kind}`}>
            {n.kind === 'success' ? '✅' : n.kind === 'error' ? '❌' : 'ℹ️'} {n.msg}
          </div>
        ))}
      </div>

      {/* CONFIRM DIALOG */}
      {confirmDel && (
        <ConfirmDialog
          message={`"${confirmDel.label}" — ${fmtAmount(confirmDel.amount, symbol)}`}
          onConfirm={doWithdraw}
          onCancel={() => setConfirmDel(null)}
        />
      )}

      {/* PAGE HEADER */}
      <div className="bank-page-header">
        <div className="bank-page-header-left">
          <div className="bank-page-icon">🏦</div>
          <div>
            <h2 className="bank-page-title">Currency Bank</h2>
            <p className="bank-page-subtitle">
              Save leftover money from each Needs · Wants · Savings period
            </p>
          </div>
        </div>
        <div className="bank-total-card">
          <div className="bank-total-label">Total Saved</div>
          <div className="bank-total-amount">{fmtAmount(totalDeposited, symbol)}</div>
          {showKHR && khrRate > 0 && (
            <div className="bank-total-khr">{fmtKHR(totalDeposited, khrRate)}</div>
          )}
          <div className="bank-total-count">{entries.length} deposit{entries.length !== 1 ? 's' : ''}</div>
        </div>
      </div>

      {/* LEFTOVER SUMMARY PANEL */}
      <LeftoverPanel
        allocated={allocated}
        spent={spent}
        remaining={remaining}
        salary={salary}
        symbol={symbol}
        showKHR={showKHR}
        khrRate={khrRate}
        periodInfo={periodInfo}
        isBimonthly={isBimonthly}
        periodDepositedTotal={periodDepositedTotal}
        periodDepositedByCategory={periodDepositedByCategory}
        onQuickDeposit={handleQuickDeposit}
      />

      {/* SPARKLINE */}
      {last6.length > 0 && (
        <div className="bank-sparkline-card">
          <div className="bank-sparkline-title">Recent Deposits</div>
          <div className="bank-sparkline-bars">
            {last6.map((e, i) => (
              <div key={i} className="bank-sparkline-col">
                <div
                  className="bank-sparkline-bar"
                  style={{ height: `${Math.max(8, (e.amount / maxAmt) * 72)}px` }}
                  title={`${e.label}: ${fmtAmount(e.amount, symbol)}`}
                />
                <div className="bank-sparkline-label">{fmtAmount(e.amount, symbol)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="bank-tab-row">
        <button
          className={`bank-tab-btn ${tab === 'overview' ? 'active' : ''}`}
          onClick={() => setTab('overview')}
          id="bank-tab-overview"
        >
          📋 Savings History
        </button>
        <button
          className={`bank-tab-btn ${tab === 'deposit' ? 'active' : ''}`}
          onClick={() => setTab('deposit')}
          id="bank-tab-deposit"
        >
          ➕ New Deposit
        </button>
      </div>

      {/* DEPOSIT FORM */}
      {tab === 'deposit' && (
        <div className="bank-form-card">
          <div className="bank-form-title">💰 Deposit Leftover Money</div>
          <form onSubmit={handleDeposit} id="form-bank-deposit">
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-label">Label / Description *</label>
              <input id="bank-input-label" className="form-input" type="text"
                placeholder="e.g. Needs leftover — Period A May 2026"
                value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-period">Period (optional)</label>
              <input id="bank-input-period" className="form-input" type="text"
                placeholder="e.g. Period A (10th–24th)"
                value={form.periodLabel} onChange={e => setForm(f => ({ ...f, periodLabel: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-amount">Amount *</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <select className="form-select" style={{ width: 80, padding: '10px 8px', backgroundImage: 'none' }}
                  value={form.inputCurrency}
                  onChange={e => setForm(f => ({ ...f, inputCurrency: e.target.value }))}>
                  <option value="USD">USD</option>
                  <option value="KHR">KHR</option>
                </select>
                <input id="bank-input-amount" className="form-input" type="number"
                  placeholder="0.00" min="0.01" step="0.01"
                  value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required />
              </div>
              {form.amount && (
                <div className="bank-calc-hint">
                  Depositing: <strong>{fmtAmount(
                    form.inputCurrency === 'KHR' && currency === 'USD'
                      ? Number(form.amount) / (khrRate > 0 ? khrRate : 4000)
                      : Number(form.amount), symbol
                  )}</strong>
                  {showKHR && khrRate > 0 && (
                    <span style={{ marginLeft: 8, color: 'var(--text-muted)', fontSize: 12 }}>
                      ({fmtKHR(
                        form.inputCurrency === 'KHR' && currency === 'USD'
                          ? Number(form.amount) / (khrRate > 0 ? khrRate : 4000)
                          : Number(form.amount), khrRate
                      )})
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-date">Date *</label>
              <input id="bank-input-date" className="form-input" type="date"
                value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-note">Note (optional)</label>
              <input id="bank-input-note" className="form-input" type="text"
                placeholder="e.g. Cooked at home more often"
                value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} />
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn-cancel" style={{ flex: '0 0 auto' }}
                onClick={() => { setForm({ ...blankForm, inputCurrency: currency }); setTab('overview') }}>
                Cancel
              </button>
              <button type="submit" id="btn-bank-deposit"
                className={`btn-add-expense ${saving ? 'loading' : ''}`}
                style={{ flex: 1, background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                {saving ? '⏳ Saving…' : '🏦 Deposit to Bank'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SAVINGS HISTORY */}
      {tab === 'overview' && (
        <div className="bank-history-card">
          <div className="bank-history-header">
            <div className="bank-history-title">Savings History</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {entries.length} total deposit{entries.length !== 1 ? 's' : ''}
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <div className="empty-state-icon">⏳</div>
              <div className="empty-state-title">Loading your bank…</div>
            </div>
          ) : entries.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🏦</div>
              <div className="empty-state-title">Your Currency Bank is empty</div>
              <div className="empty-state-sub">
                Use the leftover amounts above to make your first deposit!
              </div>
              <button className="btn-add-expense"
                style={{ marginTop: 16, background: 'linear-gradient(135deg, #10b981, #059669)', fontSize: 14 }}
                onClick={() => setTab('deposit')}>
                ➕ Make First Deposit
              </button>
            </div>
          ) : (
            <div className="expense-table-wrap">
              <table className="expense-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Label</th>
                    <th>Period</th>
                    <th>Amount</th>
                    <th>Note</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map(entry => (
                    <tr key={entry.id}>
                      <td className="expense-date">
                        {editingId === entry.id
                          ? <input className="edit-input" type="date" value={editVals.date}
                              onChange={e => setEditVals(v => ({ ...v, date: e.target.value }))} />
                          : fmtDate(entry.date)}
                      </td>
                      <td className="expense-desc">
                        {editingId === entry.id
                          ? <input className="edit-input" style={{ maxWidth: 160 }} value={editVals.label}
                              onChange={e => setEditVals(v => ({ ...v, label: e.target.value }))} />
                          : <><span style={{ marginRight: 6 }}>💰</span>{entry.label}</>}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {editingId === entry.id
                          ? <input className="edit-input" style={{ maxWidth: 120 }} value={editVals.periodLabel}
                              onChange={e => setEditVals(v => ({ ...v, periodLabel: e.target.value }))} />
                          : entry.periodLabel || '—'}
                      </td>
                      <td className="expense-amount" style={{ color: 'var(--color-savings)' }}>
                        {editingId === entry.id
                          ? <div style={{ display: 'flex', gap: 4 }}>
                              <select className="edit-input" style={{ width: 60, padding: '5px' }}
                                value={editVals.inputCurrency}
                                onChange={e => setEditVals(v => ({ ...v, inputCurrency: e.target.value }))}>
                                <option value="USD">USD</option>
                                <option value="KHR">KHR</option>
                              </select>
                              <input className="edit-input" type="number" style={{ maxWidth: 100 }}
                                value={editVals.amount}
                                onChange={e => setEditVals(v => ({ ...v, amount: e.target.value }))} />
                            </div>
                          : <>
                              {fmtAmount(entry.amount, symbol)}
                              {showKHR && khrRate > 0 && (
                                <div className="khr-sub-table">{fmtKHR(entry.amount, khrRate)}</div>
                              )}
                            </>}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 140 }}>
                        {editingId === entry.id
                          ? <input className="edit-input" style={{ maxWidth: 140 }} value={editVals.note}
                              onChange={e => setEditVals(v => ({ ...v, note: e.target.value }))} />
                          : entry.note || '—'}
                      </td>
                      <td>
                        <div className="expense-actions">
                          {editingId === entry.id ? (
                            <>
                              <button className="btn-icon edit" title="Save"
                                onClick={() => saveEdit(entry.id)} id={`btn-bank-save-${entry.id}`}>✓</button>
                              <button className="btn-icon" title="Cancel"
                                onClick={() => setEditingId(null)} id={`btn-bank-cancel-${entry.id}`}>✕</button>
                            </>
                          ) : (
                            <>
                              <button className="btn-icon edit" title="Edit"
                                onClick={() => startEdit(entry)} id={`btn-bank-edit-${entry.id}`}>✏️</button>
                              <button className="btn-icon delete" title="Withdraw"
                                onClick={() => setConfirmDel(entry)} id={`btn-bank-del-${entry.id}`}>🏧</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
