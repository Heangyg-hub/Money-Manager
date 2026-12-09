import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { goalKeys } from './useGoal';
import { themeKeys } from './useThemes';

export const depositKeys = {
  list: (goalId, placed, limit) => ['goals', String(goalId), 'deposits', { placed, limit }],
  allForGoal: (goalId) => ['goals', String(goalId), 'deposits'],
};

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export function useDeposits(goalId, { placed, limit } = {}) {
  return useQuery({
    queryKey: depositKeys.list(goalId, placed, limit),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (placed !== undefined) params.set('placed', String(placed));
      if (limit) params.set('limit', String(limit));
      const qs = params.toString();
      const data = await fetchJson(`/api/goals/${goalId}/deposits${qs ? `?${qs}` : ''}`);
      return data.deposits || [];
    },
    enabled: Boolean(goalId),
  });
}

export function useCreateDeposit(goalId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      amount,
      targetGoalId,
      fundingSource = 'external',
      note = '',
      date,
      month,
      year,
      periodLabel,
      currency,
    }) => {
      const id = targetGoalId || goalId;
      return fetchJson(`/api/goals/${id}/deposits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(amount),
          fundingSource,
          note,
          ...(date ? { date } : {}),
          ...(month !== undefined ? { month } : {}),
          ...(year !== undefined ? { year } : {}),
          ...(periodLabel ? { periodLabel } : {}),
          ...(currency ? { currency } : {}),
        }),
      });
    },
    onSuccess: (_data, variables) => {
      const id = variables?.targetGoalId || goalId;
      qc.invalidateQueries({ queryKey: goalKeys.all });
      if (id) {
        qc.invalidateQueries({ queryKey: goalKeys.detail(id) });
        qc.invalidateQueries({ queryKey: depositKeys.allForGoal(id) });
      }
    },
  });
}

export function usePlaceDeposit(goalId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ depositId }) =>
      fetchJson(`/api/goals/${goalId}/deposits/${depositId}/place`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      if (data?.goal) {
        qc.setQueryData(goalKeys.detail(goalId), data.goal);
      }
      qc.invalidateQueries({ queryKey: goalKeys.all });
      qc.invalidateQueries({ queryKey: depositKeys.allForGoal(goalId) });
      qc.invalidateQueries({ queryKey: themeKeys.catalog });
    },
  });
}
