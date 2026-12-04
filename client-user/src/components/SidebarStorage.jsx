import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@shared/context/AuthContext';
import {
  STORAGE_LIMIT_MB,
  formatStorageBytes,
  formatStoragePercent,
} from '@shared/utils/formatStorage';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const REFRESH_MS = 5 * 60 * 1000;

export default function SidebarStorage({ collapsed }) {
  const { token } = useAuth();
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchUsage = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/storage`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) setUsage(data);
    } catch {
      /* keep last known usage */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUsage();
    const id = setInterval(fetchUsage, REFRESH_MS);
    return () => clearInterval(id);
  }, [fetchUsage]);

  const usedLabel = usage ? formatStorageBytes(usage.usedBytes) : '—';
  const percentLabel = usage ? formatStoragePercent(usage.percentUsed) : '—';
  const percent = usage?.percentUsed ?? 0;

  const title = usage
    ? `Data: ${usedLabel} of ${STORAGE_LIMIT_MB} MB (${percentLabel} used)`
    : 'Storage usage';

  if (collapsed) {
    return (
      <div
        className="sidebar-storage sidebar-storage--collapsed"
        title={title}
        aria-label={title}
      >
        <span className="sidebar-storage-icon" aria-hidden>💾</span>
      </div>
    );
  }

  return (
    <div className="sidebar-storage" title={title}>
      <div className="sidebar-storage-row">
        <span className="sidebar-storage-label">
          Data Size: <strong>{loading && !usage ? '…' : usedLabel}</strong> / {STORAGE_LIMIT_MB} MB
        </span>
        <span
          className={`sidebar-storage-badge${percent >= 90 ? ' sidebar-storage-badge--warn' : ''}${percent >= 100 ? ' sidebar-storage-badge--full' : ''}`}
        >
          {loading && !usage ? '…' : percentLabel}
        </span>
      </div>
      <div className="sidebar-storage-bar" aria-hidden>
        <div
          className="sidebar-storage-bar-fill"
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
    </div>
  );
}
