import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@shared/context/AuthContext';
import { ExchangeIcon } from '@shared/components/Icons';
import { resolveExchangeRates } from '@shared/utils/exchangeRateCache';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export default function AdminExchangeRatePage() {
  const { token } = useAuth();
  const [setting, setSetting] = useState({
    useCustomRate: false,
    customBuyRate: 0,
    customSellRate: 0,
    banks: [],
    updatedAt: null,
    updatedBy: null,
  });
  const [bankNameInput, setBankNameInput] = useState('');
  const [bankBuyInput, setBankBuyInput] = useState('');
  const [bankSellInput, setBankSellInput] = useState('');
  const [editingBankIdx, setEditingBankIdx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadSetting = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/exchange-rate`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const loadedBuy = Number(data.customBuyRate) || 0;
        const loadedSell = Number(data.customSellRate) || 0;
        setSetting({
          useCustomRate: Boolean(data.useCustomRate),
          customBuyRate: loadedBuy,
          customSellRate: loadedSell,
          banks: Array.isArray(data.banks) ? data.banks : [],
          updatedAt: data.updatedAt || null,
          updatedBy: data.updatedBy || null,
        });
      }
    } catch {
      showToast('Failed to load exchange rate settings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    loadSetting();
  }, [loadSetting]);

  const persistSetting = async (payload, successMsg) => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/exchange-rate`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Save failed');
      const savedBuy = Number(data.customBuyRate) || 0;
      const savedSell = Number(data.customSellRate) || 0;
      setSetting({
        useCustomRate: Boolean(data.useCustomRate),
        customBuyRate: savedBuy,
        customSellRate: savedSell,
        banks: Array.isArray(data.banks) ? data.banks : [],
        updatedAt: data.updatedAt || null,
        updatedBy: data.updatedBy || null,
      });
      showToast(successMsg);
    } catch (err) {
      showToast(err.message || 'Failed to save exchange rate settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBank = async (e) => {
    e.preventDefault();
    const name = bankNameInput.trim();
    const buyRate = parseFloat(bankBuyInput) || 0;
    const sellRate = parseFloat(bankSellInput) || 0;
    if (!name) {
      showToast('Please enter a bank name.', 'error');
      return;
    }
    if (buyRate <= 0 || sellRate <= 0) {
      showToast('Please enter valid Buy and Sell rates (> 0).', 'error');
      return;
    }

    const nextBanks = [...(setting.banks || [])];
    if (editingBankIdx !== null && nextBanks[editingBankIdx]) {
      nextBanks[editingBankIdx] = {
        ...nextBanks[editingBankIdx],
        name,
        buyRate,
        sellRate,
      };
    } else {
      nextBanks.push({
        name,
        buyRate,
        sellRate,
        isActive: true,
        isDefault: nextBanks.length === 0,
      });
    }

    await persistSetting(
      { banks: nextBanks, useCustomRate: true },
      editingBankIdx !== null ? `Updated ${name} rates.` : `Added ${name} bank rates.`,
    );
    setBankNameInput('');
    setBankBuyInput('');
    setBankSellInput('');
    setEditingBankIdx(null);
  };

  const handleSetDefaultBank = async (idx) => {
    const nextBanks = (setting.banks || []).map((b, i) => ({
      ...b,
      isDefault: i === idx,
    }));
    const chosen = nextBanks[idx];
    await persistSetting(
      { banks: nextBanks, useCustomRate: true },
      `${chosen?.name || 'Bank'} set as default rate.`,
    );
  };

  const handleDeleteBank = async (idx) => {
    const removed = setting.banks?.[idx];
    const nextBanks = (setting.banks || []).filter((_, i) => i !== idx);
    await persistSetting(
      { banks: nextBanks },
      `Removed ${removed?.name || 'bank'}.`,
    );
    if (editingBankIdx === idx) {
      setEditingBankIdx(null);
      setBankNameInput('');
      setBankBuyInput('');
      setBankSellInput('');
    }
  };

  const resolved = resolveExchangeRates({ adminSetting: setting, currency: 'USD' });

  return (
    <div className="admin-page">
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 24,
            right: 24,
            zIndex: 1000,
            padding: '12px 18px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            color: '#fff',
            background: toast.type === 'error' ? '#ef4444' : '#10b981',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          }}
        >
          {toast.msg}
        </div>
      )}

      <div className="admin-header">
        <div className="admin-header-left">
          <div className="admin-header-icon">
            <ExchangeIcon size={24} />
          </div>
          <div>
            <h1 className="admin-page-title">Exchange Rate Control</h1>
            <p className="admin-page-sub">
              Manage manual bank Buy &amp; Sell rates used for expense conversions
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading exchange rate settings...
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* LEFT COLUMN — Active Preview + Comparison */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Active Rate Hero */}
            <div
              style={{
                background: 'var(--bg-card)',
                padding: '28px 24px',
                borderRadius: 16,
                border: `1px solid ${resolved.isCustomActive ? 'rgba(245,158,11,0.45)' : 'var(--border-subtle)'}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: resolved.isCustomActive ? '#f59e0b' : '#10b981',
                  }}
                />
                <span
                  style={{
                    color: resolved.isCustomActive ? '#f59e0b' : '#10b981',
                    fontWeight: 700,
                    fontSize: 12,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                  }}
                >
                  {resolved.isCustomActive ? 'Manual Bank Rate (Active)' : 'Default Fallback Rate (4,000 ៛)'}
                </span>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>
                1 USD in KHR (៛)
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%' }}>
                <div
                  style={{
                    background: 'var(--bg-secondary, rgba(15,23,42,0.5))',
                    borderRadius: 12,
                    padding: '16px 12px',
                    border: '1px solid var(--border-subtle)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#10b981' }}>
                    Buy · USD → KHR
                  </div>
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 800,
                      color: resolved.isCustomActive ? '#f59e0b' : 'var(--text-primary)',
                      marginTop: 4,
                    }}
                  >
                    {resolved.buyRate.toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    Pay KHR from USD
                  </div>
                </div>

                <div
                  style={{
                    background: 'var(--bg-secondary, rgba(15,23,42,0.5))',
                    borderRadius: 12,
                    padding: '16px 12px',
                    border: '1px solid var(--border-subtle)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#60a5fa' }}>
                    Sell · KHR → USD
                  </div>
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 800,
                      color: resolved.isCustomActive ? '#f59e0b' : 'var(--text-primary)',
                      marginTop: 4,
                    }}
                  >
                    {resolved.sellRate.toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    Pay USD from KHR
                  </div>
                </div>
              </div>

              {resolved.sellRate !== resolved.buyRate && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Spread:{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {Math.abs(resolved.sellRate - resolved.buyRate).toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN — Admin Control Form */}
          <div
            style={{
              background: 'var(--bg-card)',
              borderRadius: 16,
              border: '1px solid var(--border-subtle)',
              overflow: 'hidden',
            }}
          >
            {/* Banks Buy & Sell Rates Management */}
            <div style={{ padding: '20px 22px' }}>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 }}>
                  Banks Buy &amp; Sell Rates
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                  Add banks (e.g. ABA Bank, ACLEDA, Wing) so users can view or choose a bank rate when adding expenses.
                </div>
              </div>

              <form
                onSubmit={handleSaveBank}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(180px, 1.6fr) minmax(120px, 1fr) minmax(120px, 1fr) auto',
                  gap: 12,
                  alignItems: 'end',
                  marginBottom: 20,
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'rgba(15,23,42,0.35)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Bank Name
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. ABA Bank"
                    value={bankNameInput}
                    onChange={(e) => setBankNameInput(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#10b981', marginBottom: 6 }}>
                    Buy (USD → KHR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    className="form-input"
                    placeholder="4060"
                    value={bankBuyInput}
                    onChange={(e) => setBankBuyInput(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#60a5fa', marginBottom: 6 }}>
                    Sell (KHR → USD)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    className="form-input"
                    placeholder="4088"
                    value={bankSellInput}
                    onChange={(e) => setBankSellInput(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  {editingBankIdx !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBankIdx(null);
                        setBankNameInput('');
                        setBankBuyInput('');
                        setBankSellInput('');
                      }}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                        background: 'transparent',
                        color: 'var(--text-muted)',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="admin-create-btn" disabled={saving}>
                    {editingBankIdx !== null ? 'Update Bank' : '+ Add Bank'}
                  </button>
                </div>
              </form>

              {(setting.banks || []).length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '8px 0' }}>
                  No banks added yet. Add your first bank above.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 14 }}>
                  {setting.banks.map((b, idx) => {
                    const spread = Math.max(0, Number(b.sellRate) - Number(b.buyRate));
                    return (
                      <div
                        key={b._id || `${b.name}-${idx}`}
                        style={{
                          padding: 16,
                          borderRadius: 14,
                          background: b.isDefault
                            ? 'linear-gradient(145deg, rgba(245,158,11,0.12), rgba(15,23,42,0.55))'
                            : 'rgba(15,23,42,0.42)',
                          border: `1px solid ${b.isDefault ? 'rgba(245,158,11,0.48)' : 'var(--border-subtle)'}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                          boxShadow: b.isDefault ? '0 8px 24px rgba(245,158,11,0.08)' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <span
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: 8,
                                background: b.isDefault ? 'rgba(245,158,11,0.18)' : 'rgba(148,163,184,0.12)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 14,
                                flexShrink: 0,
                              }}
                            >
                              🏦
                            </span>
                            <strong
                              style={{
                                color: 'var(--text-primary)',
                                fontSize: 15,
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {b.name}
                            </strong>
                          </div>
                          {b.isDefault ? (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                letterSpacing: 0.4,
                                padding: '3px 9px',
                                borderRadius: 999,
                                background: 'rgba(245,158,11,0.2)',
                                border: '1px solid rgba(245,158,11,0.4)',
                                color: '#fbbf24',
                                flexShrink: 0,
                              }}
                            >
                              Default
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                              Spread {spread.toLocaleString()} ៛
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: 10,
                              background: 'rgba(16,185,129,0.08)',
                              border: '1px solid rgba(16,185,129,0.2)',
                            }}
                          >
                            <div style={{ fontSize: 10, fontWeight: 700, color: '#10b981', textTransform: 'uppercase' }}>
                              Buy (USD→KHR)
                            </div>
                            <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc', marginTop: 2 }}>
                              {Number(b.buyRate).toLocaleString()} ៛
                            </div>
                          </div>
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: 10,
                              background: 'rgba(96,165,250,0.08)',
                              border: '1px solid rgba(96,165,250,0.2)',
                            }}
                          >
                            <div style={{ fontSize: 10, fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase' }}>
                              Sell (KHR→USD)
                            </div>
                            <div style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc', marginTop: 2 }}>
                              {Number(b.sellRate).toLocaleString()} ៛
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                          {!b.isDefault ? (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultBank(idx)}
                              disabled={saving}
                              style={{
                                flex: 1,
                                padding: '7px 10px',
                                borderRadius: 8,
                                border: '1px solid rgba(245,158,11,0.4)',
                                background: 'rgba(245,158,11,0.1)',
                                color: '#fbbf24',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              ★ Set Default
                            </button>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              Spread: <strong style={{ color: '#f8fafc' }}>{spread.toLocaleString()} ៛</strong>
                            </span>
                          )}
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBankIdx(idx);
                                setBankNameInput(b.name);
                                setBankBuyInput(String(b.buyRate));
                                setBankSellInput(String(b.sellRate));
                              }}
                              disabled={saving}
                              style={{
                                padding: '7px 11px',
                                borderRadius: 8,
                                border: '1px solid var(--border-subtle)',
                                background: 'rgba(129,140,248,0.12)',
                                color: '#a5b4fc',
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBank(idx)}
                              disabled={saving}
                              style={{
                                padding: '7px 11px',
                                borderRadius: 8,
                                border: '1px solid rgba(239,68,68,0.35)',
                                background: 'rgba(239,68,68,0.1)',
                                color: '#f87171',
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
