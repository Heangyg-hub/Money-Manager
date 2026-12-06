import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { APP_LOGO } from '../constants/branding';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

const CORE_FEATURES = [
  {
    id: 'budget',
    icon: '📊',
    title: '50/30/20 & Pay Periods',
    badge: 'Smart Budgeting',
    tone: 'emerald',
    description:
      'Splits monthly or bi-monthly salary (Period A & Period B) into Needs, Wants, and Savings envelopes with live remaining balances.',
  },
  {
    id: 'qr-bank',
    icon: '💳',
    title: 'Dual-Currency Bank, QR & PaySound',
    badge: 'USD / KHR & Voice',
    tone: 'rose',
    description:
      'Manage Life Vault & savings transfers, convert USD/KHR with live rates, send/receive MMKHQR payments, and hear instant Khmer PaySound voice alerts (Bopha & Sokha).',
  },
  {
    id: 'analytics',
    icon: '📈',
    title: 'Analytics & Predictions',
    badge: 'Spending Insights',
    tone: 'indigo',
    description:
      'Visual spending breakdowns, category trends, and pre-expense affordability checks that warn you before exceeding an envelope.',
  },
  {
    id: 'security',
    icon: '🛡️',
    title: 'Shake Action & Security',
    badge: 'Mobile-First UX',
    tone: 'amber',
    description:
      'Shake your phone to launch QR Scan or Quick Expense, backed by 4-digit Passcode, Biometrics, and customizable Themes.',
  },
];

const ARCHITECTURE_PILLS = [
  { icon: '⚡', label: 'Real-Time Period Sync' },
  { icon: '📱', label: 'Mobile-First & Shake Actions' },
  { icon: '🛡️', label: 'SSOT & Biometric Security' },
];

const TECH_STACK = [
  { name: 'React 19', role: 'UI & Hooks', icon: '⚛️', tone: 'sky' },
  { name: 'Express 5', role: 'REST API', icon: '🚀', tone: 'emerald' },
  { name: 'MongoDB', role: 'Mongoose DB', icon: '🍃', tone: 'green' },
  { name: 'Vercel', role: 'Frontend CDN', icon: '▲', tone: 'sky' },
  { name: 'Render', role: 'Backend Host', icon: '☁️', tone: 'indigo' },
  { name: 'Cron-Job.org', role: '24/7 Keep-Alive', icon: '⏱️', tone: 'amber' },
  { name: 'jsQR / QRCode', role: 'MMKHQR Engine', icon: '📷', tone: 'amber' },
  { name: 'Edge Neural TTS', role: 'Khmer Voice (km-KH)', icon: '🔊', tone: 'sky' },
  { name: 'WebAuthn', role: 'Biometrics', icon: '🔐', tone: 'indigo' },
  { name: 'EN / KM i18n', role: 'Bilingual UI', icon: '🌐', tone: 'emerald' },
  { name: 'Vite 8', role: 'Fast Build', icon: '⚡', tone: 'purple' },
];

const SYSTEM_GOALS = [
  {
    step: '01',
    title: 'Clarity Before You Spend',
    problem: 'Waiting until the end of the month to check expenses often leads to overspending.',
    reason:
      'By dividing income into Needs, Wants, and Savings envelopes—and supporting bi-monthly paydays—you always know your safe-to-spend balance right now.',
  },
  {
    step: '02',
    title: 'Effortless Daily Tracking',
    problem: 'Slow, multi-step finance apps get abandoned after a few days.',
    reason:
      'Shake Action shortcuts, Quick Add Expense, instant MMKHQR scan/receive, and Khmer PaySound voice alerts make tracking and paying effortless.',
  },
  {
    step: '03',
    title: 'Built for Real Local Workflows',
    problem: 'Most trackers ignore dual-currency (USD + KHR) daily spending and personal vaults.',
    reason:
      'Live USD/KHR exchange rates, Life Vault transfers, and period-aware goals keep all your money in one unified system.',
  },
];

export default function AboutSystemModal({ open, onClose }) {
  const { t, isKhmer } = useLanguage();
  const { isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);

  useEffect(() => {
    if (!open || activeTab !== 'overview' || carouselPaused) return undefined;
    const id = setInterval(() => {
      setActiveFeatureIdx((prev) => (prev + 1) % CORE_FEATURES.length);
    }, 3800);
    return () => clearInterval(id);
  }, [open, activeTab, carouselPaused]);

  if (!open) return null;

  return createPortal(
    <div
      className="about-sys-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="about-sys-modal"
        role="dialog"
        aria-modal="true"
        aria-label="About Money Manager"
      >
        <div className="about-sys-topbar">
          <div className="about-sys-tabs" role="tablist" aria-label="System information tabs">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`about-sys-tab ${activeTab === 'overview' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <span aria-hidden="true">👤</span>
              <span>{t('tabCreatorSystem')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'goals'}
              className={`about-sys-tab ${activeTab === 'goals' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('goals')}
            >
              <span aria-hidden="true">🎯</span>
              <span>{t('tabGoalsReason')}</span>
            </button>
          </div>
          <button
            type="button"
            className="about-sys-close"
            onClick={onClose}
            aria-label="Close about dialog"
          >
            ✕
          </button>
        </div>

        <div className="about-sys-scroll">
          {activeTab === 'overview' ? (
            <>
              <div className="about-dev-card">
                <span className="about-dev-ribbon">DEVELOPER &amp; CREATOR</span>
                <div className="about-dev-main">
                  <div className="about-dev-avatar-wrap">
                    <img
                      src="/founder/Young Sengheang.jpg"
                      alt="Young Sengheang"
                      className="about-dev-avatar"
                    />
                    <span className="about-dev-online-dot" aria-hidden="true" />
                  </div>
                  <div className="about-dev-info">
                    <h3 className="about-dev-name">Young Sengheang</h3>
                    <p className="about-dev-role">Full-Stack Software Engineer &amp; System Architect</p>
                    <p className="about-dev-loc">📍 Phnom Penh, Cambodia</p>
                    <div className="about-dev-links">
                      <a
                        href="https://t.me/S_heang0_0"
                        target="_blank"
                        rel="noreferrer"
                        className="about-dev-chip"
                      >
                        ✈️ @S_heang0_0
                      </a>
                      <a
                        href="https://github.com/Heangyg-hub/Money-Manager"
                        target="_blank"
                        rel="noreferrer"
                        className="about-dev-chip"
                      >
                        💻 GitHub
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="about-section-card">
                <div className="about-section-head">
                  <span className="about-section-badge-icon" aria-hidden="true">✨</span>
                  <div>
                    <h4 className="about-section-title">{t('whatProvides')}</h4>
                    <p className="about-section-sub">
                      {isKhmer
                        ? 'ប្រព័ន្ធហិរញ្ញវត្ថុផ្ទាល់ខ្លួន ថវិកា ៥០/៣០/២០ និងការទូទាត់ QR រហ័ស'
                        : 'Personal Finance, Envelope Budgeting & Instant QR System'}
                    </p>
                  </div>
                </div>

                <p className="about-mission-text">
                  {isKhmer ? (
                    <>
                      <strong>Money Manager</strong> ត្រូវបានបង្កើតឡើងដោយ <strong>Young Sengheang</strong>{' '}
                      ដើម្បីជួយអ្នកគ្រប់គ្រងប្រាក់ចំណូល និងការចំណាយប្រចាំថ្ងៃបានច្បាស់លាស់។ ប្រព័ន្ធបែងចែកប្រាក់ខែតាមរូបមន្ត{' '}
                      50/30/20 តាមដានរយៈពេលបើកប្រាក់ខែ គាំទ្រការទូទាត់ <code>MMKHQR</code> ជាមួយសំឡេង{' '}
                      <strong>PaySound ភាសាខ្មែរ</strong> និងវិភាគការចំណាយភ្លាមៗ។
                    </>
                  ) : (
                    <>
                      <strong>Money Manager</strong> was created by <strong>Young Sengheang</strong> to help
                      people take full control of their income between paydays. Instead of guessing where
                      your salary went or juggling spreadsheets, the system organizes every dollar and riel
                      into clear 50/30/20 envelopes, tracks bi-monthly pay periods, powers instant{' '}
                      <code>MMKHQR</code> transfers, and delivers real-time spending insights.
                    </>
                  )}
                </p>

                <div
                  className="about-feature-carousel"
                  onMouseEnter={() => setCarouselPaused(true)}
                  onMouseLeave={() => setCarouselPaused(false)}
                  onTouchStart={() => setCarouselPaused(true)}
                  onTouchEnd={() => setCarouselPaused(false)}
                >
                  <div
                    className="about-feature-track"
                    style={{ transform: `translateX(-${activeFeatureIdx * 100}%)` }}
                  >
                    {CORE_FEATURES.map((feat) => (
                      <div key={feat.id} className="about-feature-slide">
                        <div className="about-feature-card">
                          <div className="about-feature-top">
                            <span className={`about-feature-icon tone-${feat.tone}`} aria-hidden="true">
                              {feat.icon}
                            </span>
                            <span className="about-feature-title">{feat.title}</span>
                            <span className={`about-feature-pill tone-${feat.tone}`}>{feat.badge}</span>
                          </div>
                          <p className="about-feature-desc">{feat.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="about-feature-dots" role="tablist" aria-label="Feature slides">
                  {CORE_FEATURES.map((feat, idx) => (
                    <button
                      key={feat.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeFeatureIdx}
                      aria-label={feat.title}
                      className={`about-feature-dot ${idx === activeFeatureIdx ? 'is-active' : ''}`}
                      onClick={() => setActiveFeatureIdx(idx)}
                    />
                  ))}
                </div>

                <div className="about-arch-pills">
                  {ARCHITECTURE_PILLS.map((pill) => (
                    <span key={pill.label} className="about-arch-pill">
                      <span aria-hidden="true">{pill.icon}</span>
                      <span>{pill.label}</span>
                    </span>
                  ))}
                </div>
              </div>

              {isAdmin && (
                <div className="about-section-card">
                  <div className="about-section-head">
                    <span className="about-section-badge-icon is-purple" aria-hidden="true">🧩</span>
                    <div>
                      <h4 className="about-section-title">{t('techArch')}</h4>
                      <p className="about-section-sub">
                        {isKhmer
                          ? 'បច្ចេកវិទ្យាទំនើប Vercel, Render, MongoDB & Cron-Job.org សម្រាប់ល្បឿន និងស្ថិរភាព ២៤/៧'
                          : 'Modern stack on Vercel, Render, MongoDB & Cron-Job.org for 24/7 speed and reliability'}
                      </p>
                    </div>
                  </div>

                  <div className="about-stack-row">
                    {TECH_STACK.map((tech) => (
                      <div key={tech.name} className="about-stack-chip">
                        <span className={`about-stack-icon tone-${tech.tone}`} aria-hidden="true">
                          {tech.icon}
                        </span>
                        <div className="about-stack-meta">
                          <span className="about-stack-name">{tech.name}</span>
                          <span className="about-stack-role">{tech.role}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="about-section-card">
              <div className="about-section-head">
                <span className="about-section-badge-icon" aria-hidden="true">🎯</span>
                <div>
                  <h4 className="about-section-title">{t('whyBuilt')}</h4>
                  <p className="about-section-sub">
                    Core goals and the real-world problems this system solves
                  </p>
                </div>
              </div>

              <div className="about-goals-list">
                {SYSTEM_GOALS.map((goal) => (
                  <div key={goal.step} className="about-goal-card">
                    <div className="about-goal-head">
                      <span className="about-goal-step">{goal.step}</span>
                      <h5 className="about-goal-title">{goal.title}</h5>
                    </div>
                    <p className="about-goal-problem">
                      <strong>Challenge:</strong> {goal.problem}
                    </p>
                    <p className="about-goal-reason">
                      <strong>Our Goal:</strong> {goal.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="about-footer-card">
            <div className="about-footer-left">
              <img src={APP_LOGO} alt="" className="about-footer-logo" />
              <div>
                <div className="about-footer-title">Money Manager — My Finance Manager</div>
                <div className="about-footer-copy">
                  Designed &amp; Developed by Young Sengheang ©2026
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
