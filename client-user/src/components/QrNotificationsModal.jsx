import { useEffect, useMemo, useState } from "react";

const WALLET_LABELS = {
  salary: "💰 Salary",
  general: "🔒 Life Vault",
  needs: "Needs",
  wants: "Wants",
  savings: "Savings",
};

const WALLET_COLORS = {
  salary: "#22c55e",
  needs: "#38bdf8",
  wants: "#a855f7",
  savings: "#ec4899",
  general: "#f59e0b",
};

const WALLET_ORDER = ["salary", "needs", "wants", "savings", "general"];

function formatDateTime(item) {
  const src = item.createdAt || item.date;
  if (!src) return "";
  const d = new Date(src);
  if (Number.isNaN(d.getTime())) return item.date || "";
  return d.toLocaleString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDateGroupKey(item) {
  const src = item.createdAt || item.date;
  if (!src) return "other";
  const d = new Date(src);
  if (Number.isNaN(d.getTime())) return String(item.date || "other");
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatFullDateLabel(item) {
  const src = item.createdAt || item.date;
  if (!src) return "";
  const d = new Date(src);
  if (Number.isNaN(d.getTime())) return item.date || "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMoney(amount, symbol) {
  return `${Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${symbol}`;
}

function formatDateGroupLabel(item) {
  const src = item.createdAt || item.date;
  if (!src) return "Earlier";
  const d = new Date(src);
  if (Number.isNaN(d.getTime())) return item.date || "Earlier";

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
  const itemKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  if (itemKey === todayKey) return "Today";
  if (itemKey === yestKey) return "Yesterday";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function formatTransferDisplay(item, currentUserName) {
  const me = currentUserName || "You";
  const raw = String(item.label || "").trim();
  let title = raw;
  let note = item.note || "";

  if (item.direction === "received") {
    const senderMatch = raw.match(/^QR Received\s*(?:←|<-)+\s*(.+)$/i);
    if (senderMatch) {
      title = `${senderMatch[1].trim()} → ${me}`;
    }
  } else {
    const sentMatch = raw.match(/^QR(?:\s+Transfer)?\s*(?:→|->)+\s*(.+)$/i);
    if (sentMatch) {
      const rest = sentMatch[1].trim();
      const colonIdx = rest.indexOf(": ");
      if (colonIdx !== -1) {
        const recipient = rest.slice(0, colonIdx).trim();
        const extractedNote = rest.slice(colonIdx + 2).trim();
        title = `${me} → ${recipient}`;
        if (!note && extractedNote) note = extractedNote;
      } else {
        title = `${me} → ${rest}`;
      }
    }
  }

  return { title, note };
}

export default function QrNotificationsModal({
  open,
  onClose,
  items = [],
  expenses = [],
  salaryClaims = [],
  symbol = "$",
  currentUserName = "You",
  inline = false,
}) {
  const [filter, setFilter] = useState(inline ? "all" : "received"); // 'all' | 'received' | 'sent'
  const [walletFilter, setWalletFilter] = useState("all"); // 'all' | 'needs' | 'wants' | 'savings' | 'general'

  useEffect(() => {
    if (!open || inline || !onClose) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, inline, onClose]);

  const salaryClaimItems = useMemo(() => {
    return (salaryClaims || []).map((c, idx) => {
      const typeTag =
        c.claimType === "early"
          ? "⚡ Paid Early"
          : c.claimType === "delayed"
            ? "⏳ Paid Late (Delayed)"
            : "✓ On Time";
      const noteParts = [
        typeTag,
        c.actualPayDate || "",
        c.isCustomAmount ? "Custom amount" : "",
        c.note || "",
      ].filter(Boolean);
      return {
        id: `salary-${c.periodKey || idx}-${c.claimedAt || c.actualPayDate || idx}`,
        direction: "received",
        label: `Salary Claimed · ${c.periodLabel || c.periodKey || "Paycheck"}`,
        amount: Number(c.amount || 0),
        itemSymbol: c.symbol || symbol,
        walletCategory: "salary",
        note: noteParts.join(" · "),
        date: c.actualPayDate || c.claimedAt,
        createdAt: c.claimedAt || c.actualPayDate,
        seen: true,
      };
    });
  }, [salaryClaims, symbol]);

  const transferAndSalaryItems = useMemo(
    () => [...items, ...salaryClaimItems],
    [items, salaryClaimItems],
  );

  const allItems = useMemo(() => {
    const spendItems = (expenses || [])
      .filter((e) => e.category !== "qr-transfer")
      .map((e) => ({
        id: `exp-${e.id || e._id || Math.random()}`,
        direction: "spend",
        label: e.desc || e.categoryLabel || "Expense",
        amount: e.amount,
        walletCategory: e.type || "needs",
        note: e.categoryLabel ? `${e.categoryIcon || "🧾"} ${e.categoryLabel}` : "",
        date: e.date,
        createdAt: e.createdAt,
        seen: true,
      }));
    return [...transferAndSalaryItems, ...spendItems].sort(
      (a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date),
    );
  }, [transferAndSalaryItems, expenses]);

  const counts = useMemo(() => {
    let received = 0;
    let sent = 0;
    for (const i of transferAndSalaryItems) {
      if (i.direction === "received") received += 1;
      else sent += 1;
    }
    return { all: allItems.length, received, sent };
  }, [transferAndSalaryItems, allItems]);

  const tabFilteredItems = useMemo(() => {
    if (filter === "all") return allItems;
    return transferAndSalaryItems
      .filter((i) => i.direction === filter)
      .sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
  }, [allItems, transferAndSalaryItems, filter]);

  const filteredItems = useMemo(() => {
    if (walletFilter === "all") return tabFilteredItems;
    return tabFilteredItems.filter((i) => (i.walletCategory || "general") === walletFilter);
  }, [tabFilteredItems, walletFilter]);

  const groupedItems = useMemo(() => {
    const groups = [];
    const byKey = new Map();
    for (const item of filteredItems) {
      const key = getDateGroupKey(item);
      let group = byKey.get(key);
      if (!group) {
        group = {
          key,
          label: formatDateGroupLabel(item),
          fullDate: formatFullDateLabel(item),
          items: [],
          buckets: [],
          totalOut: 0,
          totalIn: 0,
        };
        byKey.set(key, group);
        groups.push(group);
      }
      group.items.push(item);
      if (item.direction === "received") group.totalIn += Number(item.amount || 0);
      else group.totalOut += Number(item.amount || 0);
    }
    for (const group of groups) {
      const bucketMap = new Map();
      for (const item of group.items) {
        const wKey = item.walletCategory || "general";
        let bucket = bucketMap.get(wKey);
        if (!bucket) {
          bucket = {
            key: wKey,
            label: WALLET_LABELS[wKey] || "Life Vault",
            color: WALLET_COLORS[wKey] || "#38bdf8",
            items: [],
            totalOut: 0,
            totalIn: 0,
          };
          bucketMap.set(wKey, bucket);
        }
        bucket.items.push(item);
        if (item.direction === "received") bucket.totalIn += Number(item.amount || 0);
        else bucket.totalOut += Number(item.amount || 0);
      }
      group.buckets = Array.from(bucketMap.values()).sort(
        (a, b) => WALLET_ORDER.indexOf(a.key) - WALLET_ORDER.indexOf(b.key),
      );
    }
    return groups;
  }, [filteredItems]);

  if (!open && !inline) return null;

  const body = (
    <>
      <div className="qrhist-head">
        <div>
          <h3 className="qrhist-title">QR Transfers &amp; Alerts</h3>
          <p className="qrhist-sub">
            Money received into Life Vault &amp; sent via QR
          </p>
        </div>
        {!inline && (
          <button
            type="button"
            className="qrhist-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        )}
      </div>

      <div className="qrhist-tabs" role="tablist">
        {[
          { id: "all", label: `All (${counts.all})` },
          { id: "sent", label: `Sent (${counts.sent})` },
          { id: "received", label: `Received (${counts.received})` },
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

      <div className="qrhist-wallet-pills" role="group" aria-label="Filter by wallet">
        {[
          { id: "all", label: "All Wallets" },
          { id: "salary", label: "Salary" },
          { id: "needs", label: "Needs" },
          { id: "wants", label: "Wants" },
          { id: "savings", label: "Savings" },
          { id: "general", label: "Life Vault" },
        ].map((w) => (
          <button
            key={w.id}
            type="button"
            className={`qrhist-wallet-pill${walletFilter === w.id ? " is-active" : ""}`}
            onClick={() => setWalletFilter(w.id)}
          >
            {w.label}
          </button>
        ))}
      </div>

      <div className="qrhist-list">
        {filteredItems.length === 0 ? (
          <div className="qrhist-empty">
            <span>📲</span>
            <p>No records found</p>
          </div>
        ) : (
          groupedItems.map((group) => (
            <div key={group.key} className="qrhist-date-group">
              <div className="qrhist-date-head">
                <span>{group.label}</span>
                <span className="qrhist-date-count">{group.items.length}</span>
              </div>
              {group.buckets.map((bucket) => (
                <div key={bucket.key} className="qrhist-bucket-group">
                  <div className="qrhist-bucket-head">
                    <span className="qrhist-bucket-head-left">
                      <span className="qrhist-bucket-dot" style={{ background: bucket.color }} />
                      <span className="qrhist-bucket-lbl">{bucket.label}</span>
                      <span className="qrhist-bucket-cnt">{bucket.items.length}</span>
                    </span>
                    {bucket.items.length > 1 && (
                      <span className="qrhist-bucket-sub">
                        {bucket.totalIn > 0 && bucket.totalOut === 0
                          ? `+${formatMoney(bucket.totalIn, symbol)}`
                          : `-${formatMoney(bucket.totalOut, symbol)}`}
                      </span>
                    )}
                  </div>
                  {bucket.items.map((item) => {
                    const isReceived = item.direction === "received";
                    const { title, note } = formatTransferDisplay(item, currentUserName);
                    return (
                      <div
                        key={`${item.direction}-${item.id}`}
                        className={`qrhist-row${!item.seen && isReceived ? " is-unread" : ""}`}
                      >
                        <div className={`qrhist-icon ${isReceived ? "in" : "out"}`}>
                          {isReceived ? "↙" : "↗"}
                        </div>
                        <div className="qrhist-main">
                          <div className="qrhist-row-title">{title}</div>
                          <div className="qrhist-row-meta">
                            <span>{formatDateTime(item)}</span>
                          </div>
                          {note && (
                            <div className="qrhist-row-note">{note}</div>
                          )}
                        </div>
                        <div className={`qrhist-amt ${isReceived ? "in" : "out"}`}>
                          {isReceived ? "+" : "-"}
                          {Number(item.amount || 0).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{" "}
                          {item.itemSymbol || symbol}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
              <div className="qrhist-day-summary">
                <span className="qrhist-day-summary-lbl">
                  {filter === "received"
                    ? "Total Received"
                    : filter === "sent"
                      ? "Total Sent"
                      : "Total Spent"}
                  {group.fullDate ? ` (${group.fullDate})` : ""}
                </span>
                <span className={`qrhist-day-summary-val${filter === "received" ? " is-in" : ""}`}>
                  {filter === "received"
                    ? `+${formatMoney(group.totalIn, symbol)}`
                    : formatMoney(group.totalOut, symbol)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );

  if (inline) {
    return <div className="qrhist-inline-page">{body}</div>;
  }

  return (
    <div
      className="qrhist-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-label="QR Transfer History"
    >
      <div className="qrhist-sheet">
        <div className="qrhist-handle" aria-hidden="true" />
        {body}
      </div>
    </div>
  );
}
