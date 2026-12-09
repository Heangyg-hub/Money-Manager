import React, { useState } from 'react';
import '../features/goals/styles/goals.css';
import GoalsManagePage from '../features/goals/pages/GoalsManagePage';
import GoalPlayPage from '../features/goals/pages/GoalPlayPage';
import { useGoals } from '../features/goals/hooks/useGoal';

export function GoalsHeaderToggle({ playGoalId, onChangePlayGoal }) {
  const { data: goals = [] } = useGoals();
  const isPlayMode = Boolean(playGoalId);

  const handleSelectManage = () => {
    onChangePlayGoal?.(null);
  };

  const handleSelectPlay = () => {
    if (playGoalId) return;
    const first = goals.find((g) => g.status !== 'completed') || goals[0];
    if (first) {
      onChangePlayGoal?.(String(first._id || first.id));
    }
  };

  return (
    <div className="goals-segmented" role="tablist" aria-label="Goals view mode" style={{ marginLeft: 'auto' }}>
      <button
        type="button"
        role="tab"
        aria-selected={!isPlayMode}
        className={`goals-seg-btn ${!isPlayMode ? 'active' : ''}`}
        onClick={handleSelectManage}
      >
        Manage
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={isPlayMode}
        className={`goals-seg-btn ${isPlayMode ? 'active' : ''}`}
        onClick={handleSelectPlay}
        disabled={!isPlayMode && goals.length === 0}
        title={!isPlayMode && goals.length === 0 ? 'Create a goal first to play' : 'Open 3D Piggy Bank'}
      >
        Play
      </button>
    </div>
  );
}

export default function GoalsView({
  symbol,
  showKHR,
  khrRate,
  pushNotification,
  openNewGoalTick = 0,
  newGoalLabel = '+ New Goal',
  playGoalId = null,
  onChangePlayGoal,
  salaryWallets = null,
  onGoalFundedFromSalary,
  onGoalDeleted,
}) {
  const [localAddTick, setLocalAddTick] = useState(0);
  const isPlayMode = Boolean(playGoalId);

  return (
    <div className="goals-shell">
      <div className="goals-mode-header">
        <div style={{ fontSize: 13, color: 'var(--g-muted)' }}>
          {isPlayMode ? 'Drag coins into your 3D piggy bank' : 'Manage your saving goals & pending coins'}
        </div>
        {!isPlayMode && (
          <button
            type="button"
            className="mobile-subpage-action"
            onClick={() => setLocalAddTick((n) => n + 1)}
          >
            {newGoalLabel}
          </button>
        )}
      </div>

      {isPlayMode ? (
        <GoalPlayPage
          goalId={playGoalId}
          symbol={symbol}
          pushNotification={pushNotification}
          onBackToManage={() => onChangePlayGoal?.(null)}
        />
      ) : (
        <GoalsManagePage
          symbol={symbol}
          showKHR={showKHR}
          khrRate={khrRate}
          pushNotification={pushNotification}
          openNewGoalTick={openNewGoalTick + localAddTick}
          onPlayGoal={(id) => onChangePlayGoal?.(String(id))}
          salaryWallets={salaryWallets}
          onGoalFundedFromSalary={onGoalFundedFromSalary}
          onGoalDeleted={onGoalDeleted}
        />
      )}
    </div>
  );
}
