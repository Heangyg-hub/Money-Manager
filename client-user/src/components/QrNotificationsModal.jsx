import { useEffect, useMemo, useState } from "react";

const WALLET_LABELS = {
  general: "🔒 Life Vault",
  needs: "Needs",
  wants: "Wants",
  savings: "Savings",
};

function formatDateTime(item) {
  const src = item.createdAt || item.date;
  if (!src) return "";
  const d = new Date(src);
  if (Number.isNaN(d.getTime())) return item.date || "";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function QrNotificationsModal({
  open,
  onClose,
  items = [],
  symbol = "$",
}) {
  const [filter, setFilter] = useState("all"); // 'all' | 'received' | 'sent'

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((i) => i.direction === filter);
  }, [items, filter]);

  if (!open) return null;

  return (
    <div
      className="qrhist-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="QR Transfer History"
    >
      <div className="qrhist-sheet">
        <div className="qrhist-handle" aria-hidden="true" />
        <div className="qrhist-head">
          <div>
            <h3 className="qrhist-title">QR Transfers &amp; Alerts</h3>
            <p className="qrhist-sub">
              Money received into Life Vault &amp; sent via QR
            </p>
          </div>
          <button
            type="button"
            className="qrhist-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="qrhist-tabs" role="tablist">
          {[
            { id: "all", label: "All" },
            { id: "received", label: "Received" },
            { id: "sent", label: "Sent" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filter === t.id}
              className={`qrhist-tab${filter === t.id ? " active" : ""}`}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="qrhist-list">
          {filteredItems.length === 0 ? (
            <div className="qrhist-empty">
              <span>📲</span>
              <p>No QR transfers yet</p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const isReceived = item.direction === "received";
              return (
                <div
                  key={`${item.direction}-${item.id}`}
                  className={`qrhist-row${!item.seen && isReceived ? " is-unread" : ""}`}
                >
                  <div className={`qrhist-icon ${isReceived ? "in" : "out"}`}>
                    {isReceived ? "↙" : "↗"}
                  </div>
                  <div className="qrhist-main">
                    <div className="qrhist-row-title">{item.label}</div>
                    <div className="qrhist-row-meta">
                      <span>{WALLET_LABELS[item.walletCategory] || "Life Vault"}</span>
                      <span>·</span>
                      <span>{formatDateTime(item)}</span>
                    </div>
                    {item.note && (
                      <div className="qrhist-row-note">{item.note}</div>
                    )}
                  </div>
                  <div className={`qrhist-amt ${isReceived ? "in" : "out"}`}>
                    {isReceived ? "+" : "-"}
                    {Number(item.amount || 0).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    {symbol}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
