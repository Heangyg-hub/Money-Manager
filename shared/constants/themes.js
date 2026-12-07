export const THEMES = [
  { id: 'default', name: 'Default', status: 'active', variant: 'default', builtIn: true },
  { id: 'christmas', name: 'Christmas', status: 'active', variant: 'christmas', sizeLabel: '1.4 MB' },
  { id: 'naga', name: 'Angkor Naga', status: 'active', variant: 'naga', sizeLabel: '920 KB' },
  { id: 'cny', name: 'Chinese New Year', status: 'soon', variant: 'cny' },
  { id: 'gold', name: 'Solid Gold', status: 'soon', variant: 'gold' },
];

export const KHMER_EMBLEMS = [
  { id: 'kbach-khmer-18', label: 'Kbach 18', src: '/theme-khmer/kbach-khmer-18.svg' },
  { id: 'kbach-khmer-14', label: 'Kbach 14', src: '/theme-khmer/kbach-khmer-14.svg' },
  { id: 'kbach-khmer-04', label: 'Kbach 04', src: '/theme-khmer/kbach-khmer-04.svg' },
  { id: 'kbach-khmer-06', label: 'Kbach 06', src: '/theme-khmer/kbach-khmer-06.svg' },
  { id: 'kbach-khmer-30', label: 'Kbach 30', src: '/theme-khmer/kbach-khmer-30.svg' },
  { id: 'kbach-khmer-31', label: 'Kbach 31', src: '/theme-khmer/kbach-khmer-31.svg' },
  { id: 'kbach-khmer-32', label: 'Kbach 32', src: '/theme-khmer/kbach-khmer-32.svg' },
  { id: 'kbach-khmer-33', label: 'Kbach 33', src: '/theme-khmer/kbach-khmer-33.svg' },
  { id: 'kbach-khmer-35', label: 'Kbach 35', src: '/theme-khmer/kbach-khmer-35.svg' },
  { id: 'kbach-khmer-40', label: 'Kbach 40', src: '/theme-khmer/kbach-khmer-40.svg' },
  { id: 'kbach-khmer-41', label: 'Kbach 41', src: '/theme-khmer/kbach-khmer-41.svg' },
  { id: 'kbach-khmer-43', label: 'Kbach 43', src: '/theme-khmer/kbach-khmer-43.svg' },
  { id: 'kbach-khmer-51', label: 'Kbach 51', src: '/theme-khmer/kbach-khmer-51.svg' },
  { id: 'kbach-khmer-52', label: 'Kbach 52', src: '/theme-khmer/kbach-khmer-52.svg' },
  { id: 'kbach-khmer-53', label: 'Kbach 53', src: '/theme-khmer/kbach-khmer-53.svg' },
  { id: 'kbach-khmer-54', label: 'Kbach 54', src: '/theme-khmer/kbach-khmer-54.svg' },
  { id: 'kbach-khmer-56', label: 'Kbach 56', src: '/theme-khmer/kbach-khmer-56.svg' },
  { id: 'kbach-khmer-57', label: 'Kbach 57', src: '/theme-khmer/kbach-khmer-57.svg' },
  { id: 'kbach-khmer-58', label: 'Kbach 58', src: '/theme-khmer/kbach-khmer-58.svg' },
];

export const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));
