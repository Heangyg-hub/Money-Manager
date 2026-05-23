import { useState } from 'react'

/* ---- SVG Donut Chart ---- */
export function DonutChart({ needs, wants, savings, total, symbol, hideSalary, allocated }) {
  const size = 180
  const r = 70
  const cx = size / 2
  const cy = size / 2
  const circumference = 2 * Math.PI * r

  function getStroke(value) {
    if (!total) return 0
    return (value / total) * circumference
  }

  const needsStroke = getStroke(needs)
  const wantsStroke = getStroke(wants)
  const savingsStroke = getStroke(savings)

  const needsOffset = 0
  const wantsOffset = -(needsStroke)
  const savingsOffset = -(needsStroke + wantsStroke)

  const fmt = v => `${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`
  const pct = v => total ? ((v / total) * 100).toFixed(1) : '0.0'

  const isOver = (key, value) => {
    const budget = allocated?.[key] ?? 0
    return budget > 0 && value > budget
  }

  const segmentColor = (key, value, defaultColor) =>
    isOver(key, value) ? '#ef4444' : defaultColor

  return (
    <div className="donut-wrapper">
      <div className="donut-svg-container" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="donut-svg">
          {/* Background track */}
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="22" />
          {total > 0 ? (
            <>
              {/* Needs */}
              <circle cx={cx} cy={cy} r={r} fill="none" stroke={segmentColor('needs', needs, '#3b82f6')} strokeWidth="22"
                strokeDasharray={`${needsStroke} ${circumference - needsStroke}`}
                strokeDashoffset={needsOffset} strokeLinecap="butt" />
              {/* Wants */}
              <circle cx={cx} cy={cy} r={r} fill="none" stroke={segmentColor('wants', wants, '#f97316')} strokeWidth="22"
                strokeDasharray={`${wantsStroke} ${circumference - wantsStroke}`}
                strokeDashoffset={wantsOffset} strokeLinecap="butt" />
              {/* Savings */}
              <circle cx={cx} cy={cy} r={r} fill="none" stroke={segmentColor('savings', savings, '#ec4899')} strokeWidth="22"
                strokeDasharray={`${savingsStroke} ${circumference - savingsStroke}`}
                strokeDashoffset={savingsOffset} strokeLinecap="butt" />
            </>
          ) : (
            <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth="22"
              strokeDasharray={circumference} strokeDashoffset={0} />
          )}
          <circle cx={cx} cy={cy} r={r - 14} fill="none" stroke="var(--bg-primary)" strokeWidth="10" />
        </svg>
        <div className="donut-center-text">
          <div className="donut-center-value">{hideSalary ? '••••' : fmt(total)}</div>
          <div className="donut-center-label">Total Spent</div>
        </div>
      </div>
      <div className="donut-legend">
        {[
          { key: 'needs', label: 'Needs', color: '#3b82f6', value: needs },
          { key: 'wants', label: 'Wants', color: '#f97316', value: wants },
          { key: 'savings', label: 'Savings & Debt', color: '#ec4899', value: savings },
        ].map(item => {
          const budget = allocated?.[item.key] ?? 0
          const isOver = budget > 0 && item.value > budget
          const usedOfBudget = budget > 0 ? ((item.value / budget) * 100).toFixed(1) : null
          return (
            <div className={`donut-legend-item${isOver ? ' donut-legend-item--over' : ''}`} key={item.label}>
              <div className="donut-legend-dot" style={{ background: isOver ? '#ef4444' : item.color }} />
              <div className="donut-legend-info">
                <div className="donut-legend-name">{item.label}</div>
                <div className="donut-legend-pct">
                  {pct(item.value)}% of spending
                  {usedOfBudget != null && (
                    <span className="donut-legend-budget-pct"> · {usedOfBudget}% of budget</span>
                  )}
                </div>
                {isOver && (
                  <span className="donut-legend-over-badge">⚠ Over budget</span>
                )}
              </div>
              <div className={`donut-legend-amount${isOver ? ' donut-legend-amount--over' : ''}`}>
                {hideSalary ? '••••' : fmt(item.value)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---- SVG Bar Chart (weekly) ---- */
export function WeeklyBarChart({ expenses, periodStart, hideSalary, symbol = '$' }) {
  const W = 560, H = 200, padL = 48, padB = 36, padT = 16, padR = 16
  const chartW = W - padL - padR
  const chartH = H - padT - padB

  // Group by week × category
  const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4']
  const CATS = { needs: '#3b82f6', wants: '#f97316', savings: '#ec4899' }
  const catKeys = Object.keys(CATS)

  function weekOf(dateStr) {
    const d = new Date(dateStr + 'T00:00:00')
    if (periodStart) {
      // Calculate days since period start, group into 7-day chunks
      const msPerDay = 86400000
      const daysSinceStart = Math.floor((d - periodStart) / msPerDay)
      return Math.min(3, Math.max(0, Math.floor(daysSinceStart / 7)))
    }
    // Fallback: use calendar day-of-month
    return Math.min(3, Math.floor((d.getDate() - 1) / 7))
  }

  const data = weeks.map((_, wi) => {
    const row = { needs: 0, wants: 0, savings: 0 }
    expenses.forEach(e => {
      if (weekOf(e.date) === wi) row[e.type] = (row[e.type] || 0) + e.amount
    })
    return row
  })

  const maxVal = Math.max(4, ...data.map(d => d.needs + d.wants + d.savings))
  const barW = chartW / (weeks.length * 1.6)
  const gap = chartW / weeks.length

  function yPos(val) { return padT + chartH - (val / maxVal) * chartH }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => maxVal * f)
  const [hoveredBar, setHoveredBar] = useState(null)

  function fmtAmount(value) {
    if (hideSalary) return '••••'
    return `${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`
  }

  function handleBarHover(event, payload) {
    const container = event.currentTarget.closest('.bar-chart-container')
    if (!container) return
    const rect = container.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    setHoveredBar({ ...payload, x, y })
  }

  function handleBarLeave() {
    setHoveredBar(null)
  }

  return (
    <div className="bar-chart-container" onMouseLeave={handleBarLeave}>
      <svg viewBox={`0 0 ${W} ${H}`} className="bar-chart-svg" style={{ overflow: 'visible' }}>
        {/* Grid lines */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yPos(tick)} y2={yPos(tick)}
              stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
            <text x={padL - 6} y={yPos(tick) + 4} textAnchor="end"
              fill="#64748b" fontSize="10">
              {hideSalary ? '•••' : (tick >= 1000 ? `${(tick / 1000).toFixed(0)}k` : tick.toFixed(0))}
            </text>
          </g>
        ))}

        {/* Stacked bars */}
        {data.map((row, wi) => {
          const x = padL + wi * gap + (gap - barW) / 2
          let yOff = 0
          return (
            <g key={wi}>
              {catKeys.map(cat => {
                const val = row[cat]
                const h = (val / maxVal) * chartH
                const y = yPos(yOff + val)
                yOff += val
                const categoryLabel = cat.charAt(0).toUpperCase() + cat.slice(1)
                return val > 0 ? (
                  <rect key={cat} x={x} y={y} width={barW} height={h}
                    fill={CATS[cat]}
                    rx="3"
                    opacity={hoveredBar?.week === weeks[wi] && hoveredBar?.category === categoryLabel ? 1 : 0.9}
                    className="bar-chart-rect"
                    style={{ cursor: 'pointer' }}
                    onMouseMove={(event) => handleBarHover(event, {
                      week: weeks[wi],
                      category: categoryLabel,
                      value: val,
                      color: CATS[cat],
                    })}
                    onMouseEnter={(event) => handleBarHover(event, {
                      week: weeks[wi],
                      category: categoryLabel,
                      value: val,
                      color: CATS[cat],
                    })}
                  >
                    <title>
                      {`${weeks[wi]} - ${categoryLabel}: ${fmtAmount(val)}`}
                    </title>
                  </rect>
                ) : null
              })}
              <text x={x + barW / 2} y={H - padB + 18} textAnchor="middle"
                fill="#64748b" fontSize="11">{weeks[wi]}</text>
            </g>
          )
        })}

        {/* Axes */}
        <line x1={padL} x2={padL} y1={padT} y2={H - padB} stroke="rgba(148,163,184,0.15)" strokeWidth="1" />
        <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="rgba(148,163,184,0.15)" strokeWidth="1" />
      </svg>

      <div className="bar-chart-legend">
        {Object.entries(CATS).map(([k, color]) => (
          <div className="bar-legend-item" key={k}>
            <div className="bar-legend-dot" style={{ background: color }} />
            <span style={{ textTransform: 'capitalize' }}>{k}</span>
          </div>
        ))}
      </div>

      {hoveredBar && (
        <div
          className="bar-chart-tooltip"
          style={{
            left: hoveredBar.x + 12,
            top: hoveredBar.y - 12,
          }}
        >
          <div className="bar-chart-tooltip-week">{hoveredBar.week}</div>
          <div className="bar-chart-tooltip-row">
            <span className="bar-chart-tooltip-dot" style={{ background: hoveredBar.color }} />
            <span>{hoveredBar.category}</span>
          </div>
          <div className="bar-chart-tooltip-value">{fmtAmount(hoveredBar.value)}</div>
        </div>
      )}
    </div>
  )
}
