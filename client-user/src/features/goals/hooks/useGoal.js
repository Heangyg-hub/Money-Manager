import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export const goalKeys = {
  all: ['goals'],
  detail: (id) => ['goals', String(id)],
};

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export function useGoals() {
  return useQuery({
    queryKey: goalKeys.all,
    queryFn: () => fetchJson('/api/goals'),
  });
}

export function useGoal(goalId) {
  return useQuery({
    queryKey: goalKeys.detail(goalId),
    queryFn: () => fetchJson(`/api/goals/${goalId}`),
    enabled: Boolean(goalId),
  });
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      fetchJson('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: goalKeys.all });
    },
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      fetchJson(`/api/goals/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: goalKeys.all });
    },
  });
}
