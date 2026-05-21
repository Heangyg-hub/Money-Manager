import React from 'react';

// Common SVG props helper
const baseProps = (size) => ({
  width: size || 20,
  height: size || 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "2",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  style: { display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }
});

export const DashboardIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <rect x="3" y="3" width="7" height="9" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="16" width="7" height="5" rx="1" />
  </svg>
);

export const BankIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <line x1="3" y1="21" x2="21" y2="21" />
    <line x1="3" y1="18" x2="21" y2="18" />
    <line x1="4" y1="18" x2="4" y2="10" />
    <line x1="8" y1="18" x2="8" y2="10" />
    <line x1="12" y1="18" x2="12" y2="10" />
    <line x1="16" y1="18" x2="16" y2="10" />
    <line x1="20" y1="18" x2="20" y2="10" />
    <path d="M12 2L2 7h20L12 2z" />
  </svg>
);

export const ExpensesIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <path d="M21 12V7H5a2 2 0 0 1 0-4h14a2 2 0 0 1 2 2v3M3 7h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
    <circle cx="18" cy="14" r="1" />
  </svg>
);

export const GoalsIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

export const HistoryIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l4 2" />
  </svg>
);

export const FormulaIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
    <line x1="8" y1="6" x2="16" y2="6" />
    <line x1="16" y1="14" x2="16" y2="18" />
    <path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
  </svg>
);

export const ExchangeIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <path d="M20 17H4M4 17l4 4M4 17l4-4M4 7h16M20 7l-4-4M20 7l-4 4" />
  </svg>
);

export const UsersIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const LogoutIcon = ({ size, ...props }) => (
  <svg {...baseProps(size)} {...props}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);
