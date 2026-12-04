import React, { Fragment } from "react";

export function BudgetCardSkeleton() {
  return (
    <div className="budget-card skeleton-card">
      <div className="budget-card-header">
        <div style={{ flex: 1 }}>
          <div
            className="skeleton skeleton-text"
            style={{ width: "40%" }}
          ></div>
          <div
            className="skeleton skeleton-text"
            style={{ width: "60%", height: "10px" }}
          ></div>
        </div>
        <div className="skeleton skeleton-circle"></div>
      </div>
      <div
        className="skeleton skeleton-text"
        style={{ width: "28%", height: "10px", marginBottom: "8px" }}
      ></div>
      <div
        className="skeleton skeleton-title"
        style={{ width: "70%", height: "36px", marginBottom: "20px" }}
      ></div>
      <div className="budget-card-progress-row" style={{ marginTop: "16px" }}>
        <div
          className="skeleton skeleton-text"
          style={{ width: "30%", marginBottom: 0 }}
        ></div>
        <div
          className="skeleton skeleton-text"
          style={{
            width: "40%",
            height: "20px",
            borderRadius: "10px",
            marginBottom: 0,
          }}
        ></div>
      </div>
      <div
        className="skeleton"
        style={{ height: "6px", width: "100%", borderRadius: "3px" }}
      ></div>
    </div>
  );
}

function HeaderControlFieldSkeleton({ wide = false }) {
  return (
    <div
      className="budget-input-group"
      style={wide ? { flex: 1.4, minWidth: 140 } : { flex: 1, minWidth: 100 }}
    >
      <div
        className="skeleton skeleton-text"
        style={{ width: 72, height: 10, marginBottom: 4 }}
      />
      <div
        className="skeleton"
        style={{ height: 36, width: "100%", borderRadius: "var(--radius-sm, 8px)" }}
      />
    </div>
  );
}

/** Skeleton for Period Date / Period (Auto) / Salary header row on reload. */
export function HeaderControlsSkeleton({ showPeriodAuto = true }) {
  return (
    <div className="header-controls header-controls-skeleton" aria-hidden>
      <div className="header-period-row">
        <HeaderControlFieldSkeleton />
        {showPeriodAuto && <HeaderControlFieldSkeleton />}
      </div>
      <div className="budget-input-group" style={{ flex: 1.6, minWidth: 160 }}>
        <div
          className="skeleton skeleton-text"
          style={{ width: 48, height: 10, marginBottom: 4 }}
        />
        <div className="salary-control-row">
          <div
            className="skeleton"
            style={{
              flex: 1,
              height: 36,
              minWidth: 0,
              borderRadius: "var(--radius-sm, 8px)",
            }}
          />
          <div
            className="skeleton"
            style={{
              width: 36,
              height: 36,
              flexShrink: 0,
              borderRadius: "var(--radius-sm, 8px)",
            }}
          />
          <div
            className="skeleton"
            style={{
              width: 36,
              height: 36,
              flexShrink: 0,
              borderRadius: "var(--radius-sm, 8px)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function SummaryBarSkeleton() {
  return (
    <div className="summary-bar" style={{ opacity: 0.7 }}>
      {[1, 2, 3, 4].map((i) => (
        <Fragment key={i}>
          <div className="summary-item" style={{ flex: 1 }}>
            <div
              className="skeleton skeleton-text"
              style={{ width: "60%", height: "10px" }}
            ></div>
            <div
              className="skeleton skeleton-text"
              style={{ width: "80%", height: "18px" }}
            ></div>
          </div>
          {i < 4 && <div className="summary-divider" />}
        </Fragment>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="chart-card skeleton-card">
      <div className="skeleton skeleton-title" style={{ width: "40%" }}></div>
      <div
        className="skeleton skeleton-text"
        style={{ width: "60%", marginBottom: "24px" }}
      ></div>
      <div
        className="skeleton"
        style={{ width: "100%", height: "180px", borderRadius: "12px" }}
      ></div>
    </div>
  );
}

function PaycheckBucketSkeleton({ type }) {
  return (
    <div className={`paycheck-bucket ${type}`}>
      <div className="paycheck-bucket-top">
        <div
          className="skeleton skeleton-circle"
          style={{ width: 24, height: 24 }}
        ></div>
        <div
          className="skeleton skeleton-text"
          style={{ width: "55%", height: 12, marginBottom: 0 }}
        ></div>
      </div>
      <div
        className="skeleton skeleton-title"
        style={{ width: "75%", height: 28, marginTop: 12, marginBottom: 8 }}
      ></div>
      <div
        className="skeleton skeleton-text"
        style={{ width: "50%", height: 10, marginBottom: 0 }}
      ></div>
    </div>
  );
}

export function BankTotalCardSkeleton() {
  return (
    <>
      <div
        className="skeleton skeleton-text"
        style={{ width: "45%", height: 12, marginBottom: 10 }}
      ></div>
      <div
        className="skeleton skeleton-title"
        style={{ width: "70%", height: 32, marginBottom: 8 }}
      ></div>
      <div
        className="skeleton skeleton-text"
        style={{ width: "55%", height: 10, marginBottom: 0 }}
      ></div>
    </>
  );
}

export function BankWalletGridSkeleton() {
  return (
    <div className="paycheck-plan-grid" style={{ marginBottom: 16 }}>
      <PaycheckBucketSkeleton type="needs" />
      <PaycheckBucketSkeleton type="wants" />
      <PaycheckBucketSkeleton type="savings" />
    </div>
  );
}

export function FormulaPlanSkeleton() {
  return (
    <div className="paycheck-plan-panel skeleton-card" style={{ opacity: 0.85 }}>
      <div className="paycheck-plan-header">
        <div
          className="skeleton skeleton-text"
          style={{ width: "55%", height: 16, marginBottom: 0 }}
        ></div>
      </div>
      <div className="paycheck-plan-grid">
        <PaycheckBucketSkeleton type="needs" />
        <PaycheckBucketSkeleton type="wants" />
        <PaycheckBucketSkeleton type="savings" />
      </div>
      <div
        className="skeleton skeleton-text"
        style={{ width: "85%", height: 14, marginTop: 8 }}
      ></div>
    </div>
  );
}

function HistoryCardSkeleton() {
  return (
    <div className="history-card skeleton-card" style={{ opacity: 0.85 }}>
      <div
        className="history-card-header"
        style={{ marginBottom: 16, alignItems: "flex-start" }}
      >
        <div style={{ flex: 1 }}>
          <div
            className="skeleton skeleton-text"
            style={{ width: "50%", height: 14, marginBottom: 8 }}
          ></div>
          <div
            className="skeleton skeleton-text"
            style={{ width: "75%", height: 10, marginBottom: 0 }}
          ></div>
        </div>
        <div
          className="skeleton skeleton-text"
          style={{ width: 100, height: 24, borderRadius: 12, marginBottom: 0 }}
        ></div>
      </div>
      <div className="history-main-stats">
        {[1, 2, 3].map((i) => (
          <div key={i} className="history-stat">
            <div
              className="skeleton skeleton-text"
              style={{ width: "60%", height: 10, marginBottom: 8 }}
            ></div>
            <div
              className="skeleton skeleton-title"
              style={{ width: "85%", height: 22, marginBottom: 0 }}
            ></div>
          </div>
        ))}
      </div>
      {[1, 2, 3].map((i) => (
        <div key={i} className="history-progress-item" style={{ marginTop: 12 }}>
          <div
            className="skeleton skeleton-text"
            style={{ width: "40%", height: 10, marginBottom: 8 }}
          ></div>
          <div
            className="skeleton"
            style={{ height: 8, width: "100%", borderRadius: 4 }}
          ></div>
        </div>
      ))}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 16,
          gap: 12,
        }}
      >
        <div
          className="skeleton skeleton-text"
          style={{ width: "35%", height: 10, marginBottom: 0 }}
        ></div>
        <div
          className="skeleton skeleton-text"
          style={{ width: "40%", height: 10, marginBottom: 0 }}
        ></div>
      </div>
    </div>
  );
}

export function ReportsHistorySkeleton() {
  return (
    <div
      className="dashboard-view"
      style={{ animation: "fadeIn 0.5s ease-out" }}
    >
      <div className="header">
        <div className="header-inner">
          <div className="header-brand">
            <h1 className="header-title">📜 Financial History</h1>
            <p className="header-subtitle">
              Review your past budget performance and savings trends
            </p>
          </div>
        </div>
      </div>
      <div className="reports-content-wrap">
        <div className="history-grid">
          <HistoryCardSkeleton />
          <HistoryCardSkeleton />
          <HistoryCardSkeleton />
        </div>
      </div>
    </div>
  );
}

export function GoalsViewSkeleton() {
  return (
    <div className="dashboard-view" style={{ padding: "0 24px" }}>
      <div
        className="section-header-row"
        style={{ marginTop: 24, alignItems: "flex-start" }}
      >
        <div style={{ flex: 1 }}>
          <div
            className="skeleton skeleton-title"
            style={{ width: "45%", height: 26, marginBottom: 10 }}
          ></div>
          <div
            className="skeleton skeleton-text"
            style={{ width: "90%", maxWidth: 480, height: 12, marginBottom: 4 }}
          ></div>
          <div
            className="skeleton skeleton-text"
            style={{ width: "70%", maxWidth: 360, height: 12, marginBottom: 0 }}
          ></div>
        </div>
        <div
          className="skeleton skeleton-text"
          style={{
            width: 120,
            height: 40,
            borderRadius: 10,
            marginBottom: 0,
            flexShrink: 0,
          }}
        ></div>
      </div>
      <div className="budget-cards-grid" style={{ marginTop: 24 }}>
        <BudgetCardSkeleton />
        <BudgetCardSkeleton />
        <BudgetCardSkeleton />
      </div>
    </div>
  );
}

export function ExpenseListSkeleton() {
  const rows = [1, 2, 3, 4, 5, 6];
  return (
    <div className="expense-table-wrap">
      <table className="expense-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Amount</th>
            <th>Category</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i}>
              <td>
                <div
                  className="skeleton skeleton-text"
                  style={{ width: 72, height: 12, marginBottom: 0 }}
                ></div>
              </td>
              <td>
                <div
                  className="skeleton skeleton-text"
                  style={{
                    width: `${50 + (i % 3) * 12}%`,
                    maxWidth: 220,
                    height: 12,
                    marginBottom: 0,
                  }}
                ></div>
              </td>
              <td>
                <div
                  className="skeleton skeleton-text"
                  style={{ width: 72, height: 12, marginBottom: 0 }}
                ></div>
              </td>
              <td>
                <div
                  className="skeleton skeleton-text"
                  style={{ width: 88, height: 22, borderRadius: 8, marginBottom: 0 }}
                ></div>
              </td>
              <td>
                <div style={{ display: "flex", gap: 8 }}>
                  <div
                    className="skeleton skeleton-circle"
                    style={{ width: 28, height: 28 }}
                  ></div>
                  <div
                    className="skeleton skeleton-circle"
                    style={{ width: 28, height: 28 }}
                  ></div>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BankHistoryTableSkeleton() {
  const rows = [1, 2, 3, 4, 5, 6];
  return (
    <div className="expense-table-wrap">
      <table className="expense-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Label</th>
            <th>Type</th>
            <th>Wallet</th>
            <th>Period</th>
            <th>Amount</th>
            <th>Note</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i}>
              {[14, 22, 12, 12, 18, 14, 20, 10].map((w, j) => (
                <td key={j}>
                  <div
                    className="skeleton skeleton-text"
                    style={{
                      width: `${w + (i + j) % 3 * 8}px`,
                      height: 12,
                      marginBottom: 0,
                    }}
                  ></div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
