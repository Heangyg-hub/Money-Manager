export const THEMES = {
  classic: {
    name: 'Classic',
    emoji: '🐷',
    glassDark: [0.62, 0.16, 0.4],
    glassLight: [1, 0.62, 0.82],
    solid: '#f0589f',
    bg: 'radial-gradient(70% 60% at 50% 38%, #4a4f5a, #23262e)',
    snow: false,
    accessories: [],
    unlock: { type: 'free' },
  },
  santa: {
    name: 'Santa',
    emoji: '🎅',
    glassDark: [0.5, 0.04, 0.08],
    glassLight: [1, 0.45, 0.5],
    solid: '#d62828',
    bg: 'radial-gradient(70% 60% at 50% 38%, #2f5a47, #12261d)',
    snow: true,
    accessories: ['santaHat'],
    unlock: { type: 'streak', days: 7 },
    season: 'dec',
  },
  globe: {
    name: 'Snow Globe',
    emoji: '❄️',
    glassDark: [0.3, 0.5, 0.72],
    glassLight: [0.8, 0.95, 1],
    solid: '#9fd3f2',
    bg: 'radial-gradient(70% 60% at 50% 38%, #3b5a85, #14233b)',
    snow: true,
    accessories: ['snowMound'],
    unlock: { type: 'points', cost: 500 },
  },
  deer: {
    name: 'Reindeer',
    emoji: '🦌',
    glassDark: [0.35, 0.2, 0.1],
    glassLight: [0.9, 0.65, 0.4],
    solid: '#9a6a3a',
    bg: 'radial-gradient(70% 60% at 50% 38%, #5a3d2a, #20140c)',
    snow: false,
    accessories: ['antlers', 'redNose'],
    unlock: { type: 'progress', pct: 50 },
  },
};

export const THEME_IDS = Object.keys(THEMES);

export function getTheme(themeId) {
  return THEMES[themeId] || THEMES.classic;
}

export function isThemeInSeason(theme, now = new Date()) {
  if (!theme?.season) return true;
  if (theme.season === 'dec') return now.getMonth() === 11;
  return true;
}

export function formatUnlockRequirement(theme) {
  const u = theme?.unlock;
  if (!u || u.type === 'free') return 'Free';
  if (u.type === 'streak') return `${u.days}-day streak or finish a goal`;
  if (u.type === 'points') return `${u.cost} points`;
  if (u.type === 'progress') return `${u.pct}% of goal`;
  return 'Locked';
}
