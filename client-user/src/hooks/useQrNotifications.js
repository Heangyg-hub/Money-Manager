import { useState, useEffect, useCallback, useRef } from "react";

export function useQrNotifications({
  user,
  symbol,
  push,
  speakPaymentAlert,
  setBankEntries,
}) {
  const [qrHistoryOpen, setQrHistoryOpen] = useState(false);
  const [qrNotifData, setQrNotifData] = useState({ unreadCount: 0, items: [] });
  const [receivedQueue, setReceivedQueue] = useState([]);
  const [qrResponding, setQrResponding] = useState(false);

  const qrAnnouncedKey = `mm_announced_qr_ids:${user?.id || user?._id || user?.username || "anon"}`;
  const announcedQrIdsRef = useRef(null);

  const getAnnouncedQrIds = useCallback(() => {
    if (announcedQrIdsRef.current === null) {
      try {
        const saved = JSON.parse(localStorage.getItem(qrAnnouncedKey) || "[]");
        announcedQrIdsRef.current = new Set(Array.isArray(saved) ? saved : []);
      } catch {
        announcedQrIdsRef.current = new Set();
      }
    }
    return announcedQrIdsRef.current;
  }, [qrAnnouncedKey]);

  const fetchQrNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/bank/qr-notifications");
      if (!res.ok) return;
      const data = await res.json();
      setQrNotifData({
        unreadCount: Number(data.unreadCount) || 0,
        items: Array.isArray(data.items) ? data.items : [],
      });

      const announcedIds = getAnnouncedQrIds();
      const unread = Array.isArray(data.unreadItems) ? data.unreadItems : [];
      const fresh = unread.filter((item) => !announcedIds.has(item.id));
      if (fresh.length > 0) {
        fresh.forEach((item) => {
          announcedIds.add(item.id);
        });
        setReceivedQueue((prev) => [...prev, ...fresh]);
        try {
          const recentIds = Array.from(announcedIds).slice(-100);
          localStorage.setItem(qrAnnouncedKey, JSON.stringify(recentIds));
        } catch {
          // Ignore storage quota errors
        }
        const latestQr = fresh[0];
        if (latestQr) {
          speakPaymentAlert({
            amount: latestQr.amount,
            symbol,
            label: latestQr.label,
            isQr: true,
          });
        }
        const bankRes = await fetch("/api/bank");
        if (bankRes.ok) {
          const bankData = await bankRes.json();
          if (Array.isArray(bankData)) setBankEntries(bankData);
        }
      }
    } catch {
      // Ignore background poll errors
    }
  }, [getAnnouncedQrIds, qrAnnouncedKey, setBankEntries, speakPaymentAlert, symbol]);

  useEffect(() => {
    fetchQrNotifications();
    const timer = setInterval(fetchQrNotifications, 15000);
    const onFocus = () => fetchQrNotifications();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchQrNotifications]);

  const handleRespondReceivedQr = useCallback(
    async (action) => {
      const current = receivedQueue[0];
      if (!current || qrResponding) return;
      setQrResponding(true);
      try {
        const res = await fetch(`/api/bank/qr-notifications/${current.id}/respond`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          push(data.error || "Failed to process transfer response.", "error");
          return;
        }

        setReceivedQueue((prev) => prev.slice(1));
        setQrNotifData((prev) => ({
          unreadCount: Math.max(0, (prev.unreadCount || 1) - 1),
          items:
            action === "reject"
              ? prev.items.filter((i) => i.id !== current.id)
              : prev.items.map((i) =>
                  i.id === current.id
                    ? { ...i, seen: true, transferStatus: "accepted" }
                    : i,
                ),
        }));

        if (action === "reject") {
          const bankRes = await fetch("/api/bank");
          if (bankRes.ok) {
            const bankData = await bankRes.json();
            if (Array.isArray(bankData)) setBankEntries(bankData);
          }
          push("Transfer rejected. Money returned to sender's bank.", "info");
        } else {
          push("Transfer confirmed in your Life Vault.", "success");
        }
      } catch {
        push("Network error while responding to transfer.", "error");
      } finally {
        setQrResponding(false);
      }
    },
    [push, qrResponding, receivedQueue, setBankEntries],
  );

  const handleOpenQrHistory = useCallback(async () => {
    setQrHistoryOpen(true);
    await fetchQrNotifications();
    if (qrNotifData.unreadCount > 0) {
      try {
        await fetch("/api/bank/qr-notifications/mark-seen", { method: "POST" });
        setQrNotifData((prev) => ({
          unreadCount: 0,
          items: prev.items.map((i) => ({ ...i, seen: true })),
        }));
      } catch {
        // Ignore mark-seen errors
      }
    }
  }, [fetchQrNotifications, qrNotifData.unreadCount]);

  return {
    qrHistoryOpen,
    setQrHistoryOpen,
    qrNotifData,
    receivedQueue,
    qrResponding,
    fetchQrNotifications,
    handleRespondReceivedQr,
    handleOpenQrHistory,
  };
}
