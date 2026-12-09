import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { goalKeys } from './useGoal';

export const themeKeys = {
  catalog: ['themes'],
};

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export function useThemes() {
  return useQuery({
    queryKey: themeKeys.catalog,
    queryFn: () => fetchJson('/api/themes'),
  });
}

export function useUnlockTheme() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (themeId) =>
      fetchJson(`/api/themes/${themeId}/unlock`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      if (data?.themes) {
        qc.setQueryData(themeKeys.catalog, {
          themes: data.themes,
          unlockedThemes: data.unlockedThemes,
          points: data.points,
          streak: data.streak,
        });
      } else {
        qc.invalidateQueries({ queryKey: themeKeys.catalog });
      }
    },
  });
}

export function useSetGoalTheme(goalId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (themeId) =>
      fetchJson(`/api/goals/${goalId}/theme`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId }),
      }),
    onSuccess: (updatedGoal) => {
      if (updatedGoal && goalId) {
        qc.setQueryData(goalKeys.detail(goalId), updatedGoal);
      }
      qc.invalidateQueries({ queryKey: goalKeys.all });
    },
  });
}
