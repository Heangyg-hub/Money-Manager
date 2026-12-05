import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@shared/context/AuthContext';
import { ExchangeIcon } from '@shared/components/Icons';
import {
  fetchLiveKhrRate,
  formatRateAge,
  getCachedLiveRate,
  getOfflineKhrRate,
  resolveExchangeRates,
} from '@shared/utils/exchangeRateCache';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export default function AdminExchangeRatePage() {
  const { token } = useAuth();
  const [setting, setSetting] = useState({
    useCustomRate: false,
    customBuyRate: 0,
    customSellRate: 0,
    updatedAt: null,
    updatedBy: null,
  });
  const [buyInput, setBuyInput] = useState('');
  const [sellInput, setSellInput] = useState('');
  const [liveRates, setLiveRates] = useState({ rate: 0, buyRate: 0, sellRate: 0 });
  const [liveRateFetchedAt, setLiveRateFetchedAt] = useState(null);
  const [liveRateValidDate, setLiveRateValidDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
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
          updatedAt: data.updatedAt || null,
          updatedBy: data.updatedBy || null,
        });
        setBuyInput(loadedBuy > 0 ? String(loadedBuy) : '');
        setSellInput(loadedSell > 0 ? String(loadedSell) : '');
        setIsEditing(loadedBuy === 0 && loadedSell === 0);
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

  // Hydrate and fetch Cambodia MEF official USD -> KHR live rate
  useEffect(() => {
    const cached = getCachedLiveRate('USD');
    if (cached?.rate) {
      setLiveRates({
        rate: cached.rate,
        buyRate: cached.buyRate ?? cached.rate,
        sellRate: cached.sellRate ?? cached.rate,
      });
      setLiveRateFetchedAt(cached.fetchedAt);
      setLiveRateValidDate(cached.validDate ?? null);
    } else {
      const offline = getOfflineKhrRate('USD');
      setLiveRates({ rate: offline, buyRate: offline, sellRate: offline });
    }

    let cancelled = false;
    (async () => {
      try {
        const { rate, buyRate, sellRate, fetchedAt, validDate } = await fetchLiveKhrRate('USD');
        if (!cancelled && rate) {
          setLiveRates({ rate, buyRate: buyRate ?? rate, sellRate: sellRate ?? rate });
          setLiveRateFetchedAt(fetchedAt);
          setLiveRateValidDate(validDate ?? null);
        }
      } catch {
        // Keep cached/offline fallback
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefreshLive = async () => {
    setRefreshing(true);
    try {
      const { rate, buyRate, sellRate, fetchedAt, validDate, fromCache } = await fetchLiveKhrRate('USD', { force: true });
      if (rate && !fromCache) {
        setLiveRates({ rate, buyRate: buyRate ?? rate, sellRate: sellRate ?? rate });
        setLiveRateFetchedAt(fetchedAt);
        setLiveRateValidDate(validDate ?? null);
        showToast('Live MEF rate refreshed.');
      } else {
        showToast('Could not refresh live rate.', 'error');
      }
    } catch {
      showToast('Could not refresh live rate.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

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
        updatedAt: data.updatedAt || null,
        updatedBy: data.updatedBy || null,
      });
      setBuyInput(savedBuy > 0 ? String(savedBuy) : '');
      setSellInput(savedSell > 0 ? String(savedSell) : '');
      if (payload.customBuyRate !== undefined || payload.customSellRate !== undefined) {
        setIsEditing(false);
      }
      showToast(successMsg);
    } catch (err) {
      showToast(err.message || 'Failed to save exchange rate settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCustom = async () => {
    const next = !setting.useCustomRate;
    await persistSetting(
      { useCustomRate: next },
      `All users now use ${next ? 'Custom Bank' : 'Live MEF API'} rates.`,
    );
  };

  const handleSaveRates = async (e) => {
    e.preventDefault();
    const buy = parseFloat(buyInput);
    const sell = parseFloat(sellInput);
    if ((!buy || buy <= 0) && (!sell || sell <= 0)) {
      showToast('Please enter at least one valid Buy or Sell rate.', 'error');
      return;
    }
    await persistSetting(
      {
        customBuyRate: Number.isFinite(buy) && buy > 0 ? buy : 0,
        customSellRate: Number.isFinite(sell) && sell > 0 ? sell : 0,
      },
      'Custom Buy & Sell rates saved for all users.',
    );
  };

  const resolved = resolveExchangeRates({ adminSetting: setting, liveRates, currency: 'USD' });
  const buyNum = parseFloat(buyInput) || 0;
  const sellNum = parseFloat(sellInput) || 0;
  const hasSavedCustom = setting.customBuyRate > 0 || setting.customSellRate > 0;
  const hasChanges = buyNum !== setting.customBuyRate || sellNum !== setting.customSellRate;

  const handleStartEdit = () => {
    setBuyInput(setting.customBuyRate > 0 ? String(setting.customBuyRate) : '');
    setSellInput(setting.customSellRate > 0 ? String(setting.customSellRate) : '');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setBuyInput(setting.customBuyRate > 0 ? String(setting.customBuyRate) : '');
    setSellInput(setting.customSellRate > 0 ? String(setting.customSellRate) : '');
    setIsEditing(false);
  };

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
              Manage global Buy &amp; Sell rates used across all user expense conversions
            </p>
          </div>
        </div>

        <button
          type="button"
          className="admin-create-btn"
          onClick={handleRefreshLive}
          disabled={refreshing}
        >
          {refreshing ? 'Refreshing...' : '↻ Refresh Live MEF Rate'}
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading exchange rate settings...
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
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
                  {resolved.isCustomActive ? 'Custom Bank Rate (Active)' : 'Live MEF Rate (Active)'}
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

            {/* Live vs Custom Comparison */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  border: `2px solid ${!resolved.isCustomActive ? '#10b981' : 'var(--border-subtle)'}`,
                  background: !resolved.isCustomActive ? 'rgba(16,185,129,0.07)' : 'var(--bg-card)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
                  <span style={{ fontSize: 12, color: '#10b981', fontWeight: 700, textTransform: 'uppercase' }}>
                    Live API
                  </span>
                  {!resolved.isCustomActive && (
                    <span
                      style={{
                        marginLeft: 'auto',
                        fontSize: 10,
                        background: '#10b981',
                        color: '#fff',
                        borderRadius: 6,
                        padding: '2px 7px',
                        fontWeight: 700,
                      }}
                    >
                      ACTIVE
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Buy</span>
                    <strong>{resolved.liveBuy.toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Sell</span>
                    <strong>{resolved.liveSell.toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛</strong>
                  </div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 10 }}>
                  Cambodia MEF official rate
                  {liveRateFetchedAt && (
                    <span style={{ display: 'block', marginTop: 2 }}>
                      Updated {formatRateAge(liveRateFetchedAt)}
                      {liveRateValidDate ? ` · ${liveRateValidDate}` : ''}
                    </span>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  border: `2px solid ${resolved.isCustomActive ? '#f59e0b' : 'var(--border-subtle)'}`,
                  background: resolved.isCustomActive ? 'rgba(245,158,11,0.07)' : 'var(--bg-card)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#f59e0b' }} />
                  <span style={{ fontSize: 12, color: '#f59e0b', fontWeight: 700, textTransform: 'uppercase' }}>
                    Custom
                  </span>
                  {resolved.isCustomActive && (
                    <span
                      style={{
                        marginLeft: 'auto',
                        fontSize: 10,
                        background: '#f59e0b',
                        color: '#fff',
                        borderRadius: 6,
                        padding: '2px 7px',
                        fontWeight: 700,
                      }}
                    >
                      ACTIVE
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Buy</span>
                    <strong>{resolved.customBuy > 0 ? `${resolved.customBuy.toLocaleString()} ៛` : '—'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Sell</span>
                    <strong>{resolved.customSell > 0 ? `${resolved.customSell.toLocaleString()} ៛` : '—'}</strong>
                  </div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 10 }}>
                  Admin custom bank rates
                </div>
              </div>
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
            {/* Mode Toggle */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 16,
                padding: '20px 22px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 }}>
                  Use Custom Bank Rates
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                  Override live MEF rate with your custom Buy &amp; Sell rates for all users
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={setting.useCustomRate}
                disabled={saving}
                onClick={handleToggleCustom}
                style={{
                  width: 48,
                  height: 26,
                  borderRadius: 999,
                  border: 'none',
                  cursor: saving ? 'not-allowed' : 'pointer',
                  background: setting.useCustomRate ? '#f59e0b' : 'rgba(148,163,184,0.3)',
                  position: 'relative',
                  transition: 'background 0.2s ease',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: 3,
                    left: setting.useCustomRate ? 25 : 3,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: '#fff',
                    transition: 'left 0.2s ease',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                  }}
                />
              </button>
            </div>

            {/* Buy & Sell Form */}
            <form onSubmit={handleSaveRates} style={{ padding: '20px 22px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 }}>
                  Custom Buy &amp; Sell Rates
                </div>
                {hasSavedCustom && !isEditing && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: 0.5,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: 'rgba(16,185,129,0.14)',
                      color: '#10b981',
                    }}
                  >
                    ✓ Saved
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label
                    htmlFor="admin-custom-buy-rate"
                    style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#10b981', marginBottom: 6 }}
                  >
                    BUY (USD → KHR)
                  </label>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      background: isEditing
                        ? 'var(--bg-secondary, rgba(15,23,42,0.55))'
                        : 'rgba(15,23,42,0.28)',
                      border: `1px solid ${isEditing ? 'rgba(129,140,248,0.45)' : 'var(--border-subtle)'}`,
                      borderRadius: 10,
                      padding: '0 12px',
                      gap: 6,
                      transition: 'border-color 0.2s ease, background 0.2s ease',
                    }}
                  >
                    <input
                      id="admin-custom-buy-rate"
                      type="number"
                      min="0"
                      step="1"
                      disabled={!isEditing || saving}
                      placeholder={resolved.liveBuy > 0 ? String(Math.round(resolved.liveBuy)) : '4050'}
                      value={buyInput}
                      onChange={(e) => setBuyInput(e.target.value)}
                      style={{
                        width: '100%',
                        flex: 1,
                        minWidth: 0,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: isEditing ? 'var(--text-primary)' : 'var(--text-secondary, #cbd5e1)',
                        fontSize: 15,
                        fontWeight: isEditing ? 500 : 700,
                        padding: '11px 0',
                        cursor: isEditing ? 'text' : 'default',
                      }}
                    />
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>៛</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 5 }}>
                    Used when users pay KHR from USD
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-custom-sell-rate"
                    style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#60a5fa', marginBottom: 6 }}
                  >
                    SELL (KHR → USD)
                  </label>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      background: isEditing
                        ? 'var(--bg-secondary, rgba(15,23,42,0.55))'
                        : 'rgba(15,23,42,0.28)',
                      border: `1px solid ${isEditing ? 'rgba(129,140,248,0.45)' : 'var(--border-subtle)'}`,
                      borderRadius: 10,
                      padding: '0 12px',
                      gap: 6,
                      transition: 'border-color 0.2s ease, background 0.2s ease',
                    }}
                  >
                    <input
                      id="admin-custom-sell-rate"
                      type="number"
                      min="0"
                      step="1"
                      disabled={!isEditing || saving}
                      placeholder={resolved.liveSell > 0 ? String(Math.round(resolved.liveSell)) : '4100'}
                      value={sellInput}
                      onChange={(e) => setSellInput(e.target.value)}
                      style={{
                        width: '100%',
                        flex: 1,
                        minWidth: 0,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: isEditing ? 'var(--text-primary)' : 'var(--text-secondary, #cbd5e1)',
                        fontSize: 15,
                        fontWeight: isEditing ? 500 : 700,
                        padding: '11px 0',
                        cursor: isEditing ? 'text' : 'default',
                      }}
                    />
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>៛</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 5 }}>
                    Used when users pay USD from KHR
                  </div>
                </div>
              </div>

              {isEditing && buyNum > 0 && sellNum > 0 && buyNum > sellNum && (
                <div style={{ marginTop: 12, fontSize: 12, color: '#f59e0b' }}>
                  Note: Usually Bank Buy is lower than Bank Sell (e.g. Buy 4,050 ៛ / Sell 4,100 ៛).
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginTop: 18,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {setting.updatedAt
                    ? `Last saved ${new Date(setting.updatedAt).toLocaleString()}`
                    : 'No custom rates saved yet'}
                </div>

                {!isEditing && hasSavedCustom ? (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '10px 18px',
                      borderRadius: 10,
                      border: '1px solid rgba(129,140,248,0.4)',
                      background: 'rgba(99,102,241,0.12)',
                      color: '#a5b4fc',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ✎ Edit Rates
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {hasSavedCustom && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        disabled={saving}
                        style={{
                          padding: '10px 16px',
                          borderRadius: 10,
                          border: '1px solid var(--border-subtle)',
                          background: 'transparent',
                          color: 'var(--text-muted)',
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: saving ? 'not-allowed' : 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="admin-create-btn"
                      disabled={saving || (hasSavedCustom && !hasChanges)}
                      style={{
                        opacity: saving || (hasSavedCustom && !hasChanges) ? 0.55 : 1,
                        cursor: saving || (hasSavedCustom && !hasChanges) ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {saving
                        ? 'Saving...'
                        : hasSavedCustom
                          ? 'Update Rates'
                          : 'Save Custom Rates'}
                    </button>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
