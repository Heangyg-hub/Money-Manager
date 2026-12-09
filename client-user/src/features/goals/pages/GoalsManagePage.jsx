import React, { useState, useEffect, useRef } from 'react';
import { GoalsViewSkeleton } from '../../../components/DataSkeletons';
import { useGoals, useCreateGoal, useDeleteGoal } from '../hooks/useGoal';
import { useCreateDeposit } from '../hooks/useDeposits';

function GoalPushUpSheet({ title, onClose, children }) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartYRef = useRef(null);

  const handlePointerDown = (e) => {
    dragStartYRef.current = e.clientY;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (dragStartYRef.current === null) return;
    setDragY(Math.max(0, e.clientY - dragStartYRef.current));
  };

  const handlePointerEnd = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    setDragging(false);
    if (dragY >= 85) {
      setDragY(0);
      onClose();
      return;
    }
    setDragY(0);
  };

  return (
    <div
      className="appearance-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="appearance-sheet goal-pushup-sheet"
        role="dialog"
        aria-modal="true"
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          className="appearance-handle-zone"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          title="Drag down to close"
        >
          <div className="appearance-handle" aria-hidden="true" />
        </div>
        <div className="salary-modal-header" style={{ marginBottom: 14 }}>
          <h2 className="salary-modal-title">{title}</h2>
        </div>
        {children}
      </div>
    </div>
  );
}

const SOURCE_CARDS = [
  { id: 'savings', icon: '💎', label: 'Savings', tag: '20%', accent: 'pink' },
  { id: 'wants', icon: '🎮', label: 'Wants', tag: '30%', accent: 'orange' },
  { id: 'needs', icon: '🛡️', label: 'Needs', tag: '50%', accent: 'blue' },
  { id: 'external', icon: '🪙', label: 'Other Cash', tag: 'Free', accent: 'gold' },
];

function AddFundsDialog({
  goal,
  symbol,
  showKHR,
  khrRate,
  salaryWallets,
  onClose,
  onSubmitted,
  isPending,
}) {
  const defaultSource =
    (salaryWallets?.savings || 0) > 0
      ? 'savings'
      : (salaryWallets?.wants || 0) > 0
        ? 'wants'
        : (salaryWallets?.needs || 0) > 0
          ? 'needs'
          : 'external';

  const [source, setSource] = useState(defaultSource);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const inputRef = useRef(null);

  const safeClose = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    onClose();
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
      setTimeout(() => window.scrollTo(0, 0), 120);
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') safeClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  const saved = Number(goal.savedAmount ?? goal.currentAmount ?? 0);
  const target = Math.max(Number(goal.targetAmount) || 1, 0.01);
  const goalRemaining = Math.max(0, Math.round((target - saved) * 100) / 100);
  const parsedAmount = Number(amount) || 0;
  const isSalarySource = source !== 'external';
  const sourceBalance = isSalarySource ? Number(salaryWallets?.[source] || 0) : Infinity;
  const exceedsSource = isSalarySource && parsedAmount > sourceBalance + 0.0001;
  const afterSourceBalance = isSalarySource
    ? Math.max(0, Math.round((sourceBalance - parsedAmount) * 100) / 100)
    : null;

  const basePct = Math.min(100, (saved / target) * 100);
  const previewPct = Math.min(100, ((saved + Math.max(0, parsedAmount)) / target) * 100);
  const gainPct = Math.max(0, previewPct - basePct);

  const fmtMoney = (val) =>
    `${Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
  const fmtKHR = (val) =>
    showKHR && khrRate > 0 ? ` ≈ ${Math.round(Number(val) * khrRate).toLocaleString()} ៛` : '';

  const addChip = (val) => {
    const rawNext = Math.round(((Number(amount) || 0) + val) * 100) / 100;
    const capped = isSalarySource && sourceBalance > 0 ? Math.min(rawNext, sourceBalance) : rawNext;
    setAmount(String(capped));
  };

  const applyMax = () => {
    if (isSalarySource) {
      const cap = goalRemaining > 0 ? Math.min(sourceBalance, goalRemaining) : sourceBalance;
      if (cap > 0) setAmount(String(Math.round(cap * 100) / 100));
    } else if (goalRemaining > 0) {
      setAmount(String(goalRemaining));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || exceedsSource) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    onSubmitted({
      amount: Math.round(parsedAmount * 100) / 100,
      fundingSource: source,
      note: note.trim(),
    });
  };

  return (
    <div
      className="goals-dialog-overlay"
      onClick={(e) => e.target === e.currentTarget && safeClose()}
    >
      <div
        className="goals-dialog coin-forge-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-funds-dialog-title"
      >
        {/* Game HUD Header */}
        <div className="coin-forge-head">
          <div className="coin-forge-title-wrap">
            <span className="coin-forge-icon-orb" aria-hidden="true">
              {goal.icon || '🎯'}
            </span>
            <div>
              <span className="coin-forge-kicker">⚡ COIN FORGE</span>
              <h2 id="add-funds-dialog-title" className="goals-dialog-title">
                {goal.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={safeClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Live Goal Progress Preview HUD */}
        <div className="coin-forge-hud">
          <div className="coin-forge-hud-row">
            <span>
              <strong>{fmtMoney(saved)}</strong> / {fmtMoney(target)}
            </span>
            <span className="coin-forge-hud-pct">
              {Math.round(basePct)}%
              {gainPct > 0.05 && (
                <span className="coin-forge-hud-gain"> +{gainPct.toFixed(1)}%</span>
              )}
            </span>
          </div>
          <div className="coin-forge-bar-track">
            <div className="coin-forge-bar-base" style={{ width: `${basePct}%` }} />
            {gainPct > 0 && (
              <div
                className="coin-forge-bar-preview"
                style={{ left: `${basePct}%`, width: `${gainPct}%` }}
              />
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Funding Source Game Inventory */}
          <div className="coin-forge-section-lbl">
            <span>CHOOSE MONEY SOURCE</span>
            {salaryWallets && (
              <span className="coin-forge-salary-pill">
                Salary left: {fmtMoney(salaryWallets.totalAvailable)}
              </span>
            )}
          </div>
          <div className="coin-forge-sources" role="radiogroup" aria-label="Funding source">
            {SOURCE_CARDS.map((card) => {
              const isSelected = source === card.id;
              const isSal = card.id !== 'external';
              const bal = isSal ? Number(salaryWallets?.[card.id] || 0) : null;
              const isEmpty = isSal && bal <= 0;
              return (
                <button
                  key={card.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isEmpty}
                  className={`coin-source-card is-${card.accent}${isSelected ? ' is-selected' : ''}${isEmpty ? ' is-empty' : ''}`}
                  onClick={() => setSource(card.id)}
                >
                  <div className="coin-source-top">
                    <span className="coin-source-emoji" aria-hidden="true">{card.icon}</span>
                    <span className="coin-source-name">{card.label}</span>
                    <span className="coin-source-tag">{card.tag}</span>
                  </div>
                  <div className="coin-source-bal">
                    {isSal ? (isEmpty ? 'Empty (0)' : `${fmtMoney(bal)} left`) : 'Outside salary'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Coin Amount Forge Box */}
          <div className="coin-forge-amount-box">
            <div className="coin-forge-amount-top">
              <label className="coin-forge-amount-lbl" htmlFor="add-funds-amount">
                COIN VALUE ({symbol})
              </label>
              {amount && (
                <button
                  type="button"
                  className="coin-forge-clear-btn"
                  onClick={() => setAmount('')}
                >
                  Clear
                </button>
              )}
            </div>
            <div className="coin-forge-input-row">
              <span className="coin-forge-currency">{symbol}</span>
              <input
                id="add-funds-amount"
                ref={inputRef}
                className="coin-forge-input"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="coin-forge-amount-meta">
              {showKHR && khrRate > 0 && parsedAmount > 0 ? (
                <span>{fmtKHR(parsedAmount)}</span>
              ) : (
                <span>
                  {isSalarySource
                    ? parsedAmount > 0 && !exceedsSource
                      ? `After coin: ${fmtMoney(afterSourceBalance)} left`
                      : `Deducts from ${SOURCE_CARDS.find((c) => c.id === source)?.label}`
                    : 'Does not deduct from salary'}
                </span>
              )}
              <span className="coin-forge-xp-pill">🪙 +10 XP</span>
            </div>
          </div>

          {exceedsSource && (
            <div className="coin-forge-warn" role="alert">
              ⚠️ Not enough in {SOURCE_CARDS.find((c) => c.id === source)?.label} ({fmtMoney(sourceBalance)} left). Pick another source or lower the amount.
            </div>
          )}

          {/* Arcade Quick Chips */}
          <div className="coin-forge-chips" role="group" aria-label="Quick amount chips">
            {[1, 5, 10, 25].map((chip) => (
              <button
                key={chip}
                type="button"
                className="coin-forge-chip"
                onClick={() => addChip(chip)}
                disabled={isSalarySource && sourceBalance <= 0}
              >
                +{symbol}{chip}
              </button>
            ))}
            <button
              type="button"
              className="coin-forge-chip coin-forge-chip--max"
              onClick={applyMax}
              disabled={(isSalarySource && sourceBalance <= 0) || (!isSalarySource && goalRemaining <= 0)}
            >
              MAX
            </button>
          </div>

          {/* Optional Note */}
          <input
            type="text"
            maxLength={120}
            className="coin-forge-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. Weekly save, bonus)"
          />

          <div className="coin-forge-tip">
            <span>🐷</span>
            <span>Coin goes to your waiting tray — drop it into the 3D piggy in Play mode to claim +10 XP!</span>
          </div>

          <div className="coin-forge-actions">
            <button type="button" className="goals-btn goals-btn-ghost" onClick={safeClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="coin-forge-submit-btn"
              disabled={isPending || parsedAmount <= 0 || exceedsSource}
              id="btn-mint-goal-coin"
            >
              {isPending
                ? 'Minting…'
                : parsedAmount > 0
                  ? `🪙 Mint Coin (${fmtMoney(parsedAmount)})`
                  : '🪙 Mint Coin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function GoalsManagePage({
  symbol = '$',
  showKHR = false,
  khrRate = 0,
  pushNotification,
  openNewGoalTick = 0,
  onPlayGoal,
  salaryWallets = null,
  onGoalFundedFromSalary,
  onGoalDeleted,
}) {
  const { data: goals = [], isLoading } = useGoals();
  const createGoal = useCreateGoal();
  const deleteGoal = useDeleteGoal();
  const createDeposit = useCreateDeposit();

  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({ name: '', targetAmount: '', icon: '🎯', targetDate: '', image: '' });
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [fundingGoal, setFundingGoal] = useState(null);
  const [coinToast, setCoinToast] = useState(null);
  const prevOpenTickRef = useRef(openNewGoalTick);

  useEffect(() => {
    if (openNewGoalTick > prevOpenTickRef.current) {
      setShowAddModal(true);
    }
    prevOpenTickRef.current = openNewGoalTick;
  }, [openNewGoalTick]);

  useEffect(() => {
    if (!coinToast) return undefined;
    const t = setTimeout(() => setCoinToast(null), 5000);
    return () => clearTimeout(t);
  }, [coinToast]);

  const handleImageUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushNotification?.('Please upload an image file', 'error');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      setForm((f) => ({ ...f, image: data.imageUrl }));
      pushNotification?.('Image uploaded!', 'success');
    } catch {
      pushNotification?.('Failed to upload image', 'error');
    } finally {
      setUploading(false);
    }
  };

  const onDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0]);
    }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    if (!form.name || !form.targetAmount) return;

    try {
      await createGoal.mutateAsync({
        id: Date.now(),
        name: form.name,
        targetAmount: Number(form.targetAmount),
        icon: form.icon,
        currency: 'USD',
        targetDate: form.targetDate,
        image: form.image,
      });
      setForm({ name: '', targetAmount: '', icon: '🎯', targetDate: '', image: '' });
      setShowAddModal(false);
      pushNotification?.('Goal created successfully!', 'success');
    } catch (err) {
      pushNotification?.(err.message, 'error');
    }
  };

  const handleDepositSubmit = async ({ amount, fundingSource = 'external', note = '' }) => {
    if (!fundingGoal) return;
    const goalId = fundingGoal._id || fundingGoal.id;
    try {
      const data = await createDeposit.mutateAsync({
        amount,
        targetGoalId: goalId,
        fundingSource,
        note,
        date: salaryWallets?.date,
        month: salaryWallets?.month,
        year: salaryWallets?.year,
        periodLabel: salaryWallets?.periodLabel,
        currency: salaryWallets?.currency,
      });
      if (data?.expense) {
        onGoalFundedFromSalary?.(data.expense);
      }
      setFundingGoal(null);
      setCoinToast({ goalId, goalName: fundingGoal.name });
      if (fundingSource !== 'external') {
        const srcLabel = SOURCE_CARDS.find((c) => c.id === fundingSource)?.label || fundingSource;
        pushNotification?.(
          `🪙 Minted ${fmtAmount(amount)} coin from ${srcLabel}!`,
          'success',
        );
      }
    } catch (err) {
      pushNotification?.(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    const targetGoal = goals.find((g) => String(g._id || g.id) === String(id));
    const hasMoney =
      targetGoal &&
      ((Number(targetGoal.savedAmount ?? targetGoal.currentAmount ?? 0) || 0) > 0 ||
        (Number(targetGoal.pendingCount) || 0) > 0);
    const confirmMsg = hasMoney
      ? `Are you sure you want to delete "${targetGoal.name}"? All money in this goal will be returned to your Life Vault.`
      : 'Are you sure you want to delete this goal?';
    if (!window.confirm(confirmMsg)) return;
    try {
      const result = await deleteGoal.mutateAsync(id);
      onGoalDeleted?.(result);
      if (result?.refundedAmount > 0) {
        pushNotification?.(
          `Goal deleted · ${fmtAmount(result.refundedAmount)} returned to Life Vault`,
          'success',
        );
      } else {
        pushNotification?.('Goal deleted', 'info');
      }
    } catch (err) {
      pushNotification?.(err.message, 'error');
    }
  };

  const fmtAmount = (val) =>
    `${Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
  const fmtKHR = (val) =>
    showKHR && khrRate > 0 ? ` ≈ ${Math.round(Number(val || 0) * khrRate).toLocaleString()} ៛` : '';

  if (isLoading) return <GoalsViewSkeleton />;

  return (
    <div className="dashboard-view goals-shell">
      <div className="budget-cards-grid">
        {goals.length === 0 ? (
          <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
            <div className="empty-state-icon">🎯</div>
            <div className="empty-state-title">No Goals</div>
            <div className="empty-state-sub">Start saving for your dreams today!</div>
          </div>
        ) : (
          goals.map((goal) => {
            const goalId = goal._id || goal.id;
            const saved = Number(goal.savedAmount ?? goal.currentAmount ?? 0);
            const displaySaved = Number(goal.displaySaved ?? Math.min(saved, goal.targetAmount));
            const pct = Number(goal.progressPct ?? Math.min((saved / goal.targetAmount) * 100, 100));
            const remaining = Number(goal.remaining ?? Math.max(0, goal.targetAmount - saved));
            const isCompleted = pct >= 100 || goal.status === 'completed';
            const pendingCount = Number(goal.pendingCount || 0);

            return (
              <div
                key={goalId}
                className="budget-card savings"
                style={{ position: 'relative', overflow: 'hidden', padding: 0 }}
              >
                {goal.image && (
                  <div style={{ height: 140, width: '100%', overflow: 'hidden', position: 'relative' }}>
                    <img
                      src={goal.image}
                      alt={goal.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        height: '50%',
                        background: 'linear-gradient(to top, rgba(0,0,0,0.6), transparent)',
                      }}
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(goalId)}
                  className="btn-icon delete"
                  aria-label={`Delete ${goal.name}`}
                  style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(0,0,0,0.35)', zIndex: 2 }}
                >
                  ✕
                </button>

                <div style={{ padding: '16px 20px 20px 20px' }}>
                  <div className="budget-card-header">
                    <div>
                      <div className="budget-card-label" style={{ fontSize: 16 }}>
                        {!goal.image && <span style={{ marginRight: 8 }}>{goal.icon}</span>}
                        {goal.name}
                      </div>
                      <div className="budget-card-target" style={{ marginTop: 4 }}>
                        Goal: {fmtAmount(goal.targetAmount)}
                        {fmtKHR(goal.targetAmount)}
                      </div>
                      {goal.targetDate && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                          📅 Target:{' '}
                          {new Date(goal.targetDate).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>
                      )}
                      {pendingCount > 0 && (
                        <div className="goals-waiting-badge">
                          🪙 {pendingCount} {pendingCount === 1 ? 'coin' : 'coins'} waiting
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="budget-card-amount" style={{ marginTop: 12 }}>
                    {fmtAmount(displaySaved)}
                  </div>
                  {showKHR && khrRate > 0 && (
                    <div className="khr-sub" style={{ marginTop: 2 }}>
                      {fmtKHR(displaySaved).replace('≈', '')}
                    </div>
                  )}

                  <div className="budget-card-progress-row" style={{ marginTop: 16 }}>
                    <span className="budget-card-pct">{pct.toFixed(1)}% funded</span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {fmtAmount(remaining)} left
                    </span>
                  </div>
                  <div className="progress-track" style={{ marginBottom: 16 }}>
                    <div
                      className="progress-fill savings"
                      style={{ width: `${pct}%`, background: isCompleted ? '#10b981' : '' }}
                    />
                  </div>

                  {!isCompleted && goal.targetDate && (
                    <div
                      className="daily-save-info"
                      style={{
                        padding: '12px',
                        background: 'rgba(255,255,255,0.05)',
                        borderRadius: 8,
                        marginBottom: 16,
                        border: '1px dashed rgba(255,255,255,0.1)',
                      }}
                    >
                      {goal.daysLeft != null ? (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Required Savings:</span>
                            <span style={{ fontSize: 12, fontWeight: 'bold', color: 'var(--color-savings)' }}>
                              {goal.daysLeft} days left
                            </span>
                          </div>
                          <div style={{ fontSize: 14, fontWeight: '600' }}>
                            {fmtAmount(goal.perDay)}{' '}
                            <span style={{ fontSize: 11, fontWeight: 'normal', color: 'var(--text-muted)' }}>
                              / day
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            or {fmtAmount(goal.perWeek)} / week
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}

                  <div className="goals-card-actions">
                    <button
                      type="button"
                      className="goals-btn goals-btn-secondary"
                      onClick={() => setFundingGoal(goal)}
                      disabled={isCompleted}
                    >
                      {isCompleted ? '🎉 Goal Reached!' : '+ Add Funds'}
                    </button>
                    <button
                      type="button"
                      className="goals-btn goals-btn-primary"
                      onClick={() => onPlayGoal?.(goalId)}
                    >
                      🐷 Play
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create New Goal Sheet */}
      {showAddModal && (
        <GoalPushUpSheet title="Create New Goal" onClose={() => setShowAddModal(false)}>
          <form onSubmit={handleAddGoal}>
            <div className="form-group">
              <label className="form-label">Goal Name (e.g. iPhone 15)</label>
              <input
                className="form-input"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Target Amount ({symbol})</label>
              <input
                className="form-input"
                type="number"
                min="1"
                step="0.01"
                required
                value={form.targetAmount}
                onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Target Date (When do you want to buy?)</label>
              <input
                className="form-input"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                required
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Goal Image</label>
              <div
                className={`upload-drop-zone ${dragActive ? 'active' : ''} ${form.image ? 'has-image' : ''}`}
                onDragEnter={onDrag}
                onDragLeave={onDrag}
                onDragOver={onDrag}
                onDrop={onDrop}
                style={{
                  border: '2px dashed rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  padding: form.image ? '0' : '24px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  background: dragActive ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
                  position: 'relative',
                  minHeight: 120,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
                onClick={() => document.getElementById('file-upload')?.click()}
              >
                <input
                  id="file-upload"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleImageUpload(e.target.files[0])}
                  disabled={uploading}
                />

                {uploading ? (
                  <div style={{ color: 'var(--text-muted)' }}>Uploading...</div>
                ) : form.image ? (
                  <div style={{ width: '100%', height: 180, position: 'relative' }}>
                    <img src={form.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Preview" />
                    <div
                      style={{
                        position: 'absolute',
                        top: 12,
                        right: 12,
                        background: 'rgba(0,0,0,0.5)',
                        borderRadius: '50%',
                        width: 28,
                        height: 28,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setForm({ ...form, image: '' });
                      }}
                    >
                      ✕
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>🖼️</div>
                    <div style={{ fontSize: 14, fontWeight: '500', color: '#fff' }}>Drag & drop image here</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>or click to browse</div>
                  </>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="btn-add-expense"
              style={{
                marginTop: 16,
                opacity:
                  !form.name.trim() || !form.targetAmount || Number(form.targetAmount) <= 0 || !form.targetDate
                    ? 0.45
                    : 1,
                cursor:
                  !form.name.trim() || !form.targetAmount || Number(form.targetAmount) <= 0 || !form.targetDate
                    ? 'not-allowed'
                    : 'pointer',
              }}
              disabled={!form.name.trim() || !form.targetAmount || Number(form.targetAmount) <= 0 || !form.targetDate}
            >
              Create Goal
            </button>
          </form>
        </GoalPushUpSheet>
      )}

      {/* Add Funds Dialog */}
      {fundingGoal && (
        <AddFundsDialog
          goal={fundingGoal}
          symbol={symbol}
          showKHR={showKHR}
          khrRate={khrRate}
          salaryWallets={salaryWallets}
          isPending={createDeposit.isPending}
          onClose={() => setFundingGoal(null)}
          onSubmitted={handleDepositSubmit}
        />
      )}

      {/* Toast with Play link */}
      {coinToast && (
        <div className="goals-toast" role="status" aria-live="polite">
          <span>🪙 Coin added. Drop it in the piggy</span>
          <button
            type="button"
            className="goals-toast-link"
            onClick={() => {
              const id = coinToast.goalId;
              setCoinToast(null);
              onPlayGoal?.(id);
            }}
          >
            Play →
          </button>
        </div>
      )}
    </div>
  );
}
