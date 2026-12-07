import { createContext, useContext, useEffect, useState } from 'react';
import { THEME_BY_ID } from '../constants/themes';
import { startBgMusic, stopBgMusic } from '../utils/xmasSounds';

const THEME_STORAGE_KEY = 'mm_app_theme';
const DOWNLOADED_THEMES_KEY = 'mm_downloaded_themes';
const SNOW_STORAGE_KEY = 'mm_christmas_snow';
const SOUND_STORAGE_KEY = 'mm_christmas_sound';
const MUSIC_STORAGE_KEY = 'mm_christmas_music';

function loadDownloadedThemes() {
  try {
    const raw = localStorage.getItem(DOWNLOADED_THEMES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed : [];
    return Array.from(new Set(['default', ...list]));
  } catch {
    return ['default'];
  }
}

const ThemeContext = createContext({
  theme: 'default',
  setTheme: () => {},
  downloadedThemes: ['default'],
  markThemeDownloaded: () => {},
  snowEnabled: true,
  setSnowEnabled: () => {},
  soundEnabled: true,
  setSoundEnabled: () => {},
  musicEnabled: true,
  setMusicEnabled: () => {},
});

export function ThemeProvider({ children, allowBgMusic = true }) {
  const [downloadedThemes, setDownloadedThemes] = useState(loadDownloadedThemes);

  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      const downloaded = loadDownloadedThemes();
      return saved && THEME_BY_ID[saved]?.status === 'active' && downloaded.includes(saved)
        ? saved
        : 'default';
    } catch {
      return 'default';
    }
  });

  const [snowEnabled, setSnowEnabledState] = useState(() => {
    try {
      const saved = localStorage.getItem(SNOW_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [soundEnabled, setSoundEnabledState] = useState(() => {
    try {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [musicEnabled, setMusicEnabledState] = useState(() => {
    try {
      const saved = localStorage.getItem(MUSIC_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme && theme !== 'default') {
      root.setAttribute('data-theme', theme);
    } else {
      root.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SNOW_STORAGE_KEY, String(snowEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [snowEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(MUSIC_STORAGE_KEY, String(musicEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [musicEnabled]);

  useEffect(() => {
    if (theme !== 'christmas' || !musicEnabled || !allowBgMusic) {
      stopBgMusic();
      return undefined;
    }

    const tryStart = () => {
      if (!document.hidden) startBgMusic();
    };
    const onVisibility = () => {
      if (document.hidden) stopBgMusic();
      else startBgMusic();
    };

    tryStart();
    window.addEventListener('pointerdown', tryStart, { passive: true });
    window.addEventListener('keydown', tryStart, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopBgMusic();
      window.removeEventListener('pointerdown', tryStart);
      window.removeEventListener('keydown', tryStart);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [theme, musicEnabled, allowBgMusic]);

  useEffect(() => {
    try {
      localStorage.setItem(DOWNLOADED_THEMES_KEY, JSON.stringify(downloadedThemes));
    } catch {
      // Ignore storage quota errors
    }
  }, [downloadedThemes]);

  const markThemeDownloaded = (id) => {
    if (!THEME_BY_ID[id]) return;
    setDownloadedThemes((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const setTheme = (nextId) => {
    if (THEME_BY_ID[nextId]?.status === 'active') {
      setThemeState(nextId);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        downloadedThemes,
        markThemeDownloaded,
        snowEnabled,
        setSnowEnabled: setSnowEnabledState,
        soundEnabled,
        setSoundEnabled: setSoundEnabledState,
        musicEnabled,
        setMusicEnabled: setMusicEnabledState,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext);
}
