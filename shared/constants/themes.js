export const THEMES = [
  { id: 'default', name: 'Default', status: 'active', variant: 'default' },
  { id: 'christmas', name: 'Christmas', status: 'active', variant: 'christmas' },
  { id: 'cny', name: 'Chinese New Year', status: 'soon', variant: 'cny' },
  { id: 'gold', name: 'Solid Gold', status: 'soon', variant: 'gold' },
];

export const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));
