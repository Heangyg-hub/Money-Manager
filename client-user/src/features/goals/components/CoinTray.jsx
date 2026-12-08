import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

export default function CoinTray({
  pendingCoins = [],
  symbol = '$',
  slotScreenPos,
  stageRef,
  onAcceptCoin,
  onDragStateChange,
}) {
  const [dragging, setDragging] = useState(null); // { coin, x, y, nearSlot }
  const [snapping, setSnapping] = useState(null); // { x, y, originX, originY, amount }
  const dragOriginRef = useRef({ x: 0, y: 0 });

  const checkNearSlot = (clientX, clientY) => {
    if (!slotScreenPos || !stageRef?.current) return false;
    const rect = stageRef.current.getBoundingClientRect();
    const slotPageX = rect.left + slotScreenPos.x;
    const slotPageY = rect.top + slotScreenPos.y;
    const dist = Math.hypot(clientX - slotPageX, clientY - slotPageY);
    return dist <= 80;
  };

  const handlePointerDown = (e, coin) => {
    e.stopPropagation();
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);
    const rect = target.getBoundingClientRect();
    dragOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const nearSlot = checkNearSlot(e.clientX, e.clientY);
    setDragging({ coin, x: e.clientX, y: e.clientY, nearSlot });
    onDragStateChange?.(true, nearSlot);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    e.stopPropagation();
    const nearSlot = checkNearSlot(e.clientX, e.clientY);
    setDragging((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY, nearSlot } : null));
    onDragStateChange?.(true, nearSlot);
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    e.stopPropagation();
    const { coin } = dragging;
    const accepted = checkNearSlot(e.clientX, e.clientY);
    setDragging(null);
    onDragStateChange?.(false, false);

    if (accepted) {
      onAcceptCoin?.(coin);
    } else {
      setSnapping({
        amount: coin.amount,
        fromX: e.clientX,
        fromY: e.clientY,
        toX: dragOriginRef.current.x,
        toY: dragOriginRef.current.y,
      });
    }
  };

  return (
    <>
      {pendingCoins.length > 0 && (
        <div className="play-tray" onPointerDown={(e) => e.stopPropagation()}>
          <div className="play-tray-coins" role="list" aria-label="Pending coins tray">
            {pendingCoins.map((coin) => {
              const isHidden = dragging?.coin?._id === coin._id;
              return (
                <button
                  key={coin._id}
                  type="button"
                  role="listitem"
                  className="play-tray-coin"
                  style={{ opacity: isHidden ? 0.25 : 1 }}
                  aria-label={`Drag ${symbol}${coin.amount} coin to piggy slot`}
                  onPointerDown={(e) => handlePointerDown(e, coin)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  {symbol}
                  {coin.amount}
                </button>
              );
            })}
          </div>
          <div className="play-tray-hint">Drag a coin up to the slot</div>
        </div>
      )}

      {dragging &&
        createPortal(
          <div
            className="play-floating-coin"
            style={{
              left: dragging.x,
              top: dragging.y,
              transform: dragging.nearSlot ? 'scale(1.15)' : 'scale(1.05)',
              borderColor: dragging.nearSlot ? '#ec4899' : '#fef08a',
            }}
          >
            {symbol}
            {dragging.coin.amount}
          </div>,
          document.body
        )}

      {snapping &&
        createPortal(
          <motion.div
            className="play-floating-coin"
            initial={{ left: snapping.fromX, top: snapping.fromY, scale: 1.05, opacity: 1 }}
            animate={{ left: snapping.toX, top: snapping.toY, scale: 0.9, opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onAnimationComplete={() => setSnapping(null)}
          >
            {symbol}
            {snapping.amount}
          </motion.div>,
          document.body
        )}
    </>
  );
}
