import React, { useState, useEffect } from 'react';
import { GoalsViewSkeleton } from '../components/DataSkeletons';

const COMMON_ICONS = ['🎯', '📱', '🏍️', '🚗', '💻', '🎮', '🏠', '✈️', '💍', '🎓'];

const STYLE_OVERRIDE = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  .spinner {
    width: 24px;
    height: 24px;
    border: 3px solid rgba(255, 255, 255, 0.1);
    border-top-color: #10b981;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
`;

export default function GoalsView({ symbol, showKHR, khrRate, pushNotification }) {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({ name: '', targetAmount: '', icon: '🎯', targetDate: '', image: '' });
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  
  // Fund modal state
  const [fundingGoal, setFundingGoal] = useState(null);
  const [fundAmount, setFundAmount] = useState('');

  useEffect(() => {
    fetchGoals();
  }, []);

  const fetchGoals = async () => {
    try {
      const res = await fetch('/api/goals');
      if (res.ok) {
        const data = await res.json();
        setGoals(data);
      }
    } catch (err) {
      console.error('Failed to fetch goals:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushNotification('Please upload an image file', 'error');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      setForm({ ...form, image: data.imageUrl });
      pushNotification('Image uploaded! 📸', 'success');
    } catch (err) {
      pushNotification('Failed to upload image', 'error');
    } finally {
      setUploading(false);
    }
  };

  const onDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0]);
    }
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    if (!form.name || !form.targetAmount) return;

    const newGoal = {
      id: Date.now(),
      name: form.name,
      targetAmount: Number(form.targetAmount),
      currentAmount: 0,
      icon: form.icon,
      currency: 'USD',
      targetDate: form.targetDate,
      image: form.image
    };

    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newGoal)
      });
      if (!res.ok) throw new Error('Failed to create goal');
      const savedGoal = await res.json();
      setGoals([savedGoal, ...goals]);
      setForm({ name: '', targetAmount: '', icon: '🎯', targetDate: '', image: '' });
      setShowAddModal(false);
      pushNotification('Goal created successfully!', 'success');
    } catch (err) {
      pushNotification(err.message, 'error');
    }
  };

  const handleAddFunds = async (e) => {
    e.preventDefault();
    if (!fundingGoal || !fundAmount || Number(fundAmount) <= 0) return;

    const newAmount = fundingGoal.currentAmount + Number(fundAmount);
    
    try {
      const res = await fetch(`/api/goals/${fundingGoal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentAmount: newAmount })
      });
      if (!res.ok) throw new Error('Failed to update goal');
      const updatedGoal = await res.json();
      setGoals(goals.map(g => g.id === updatedGoal.id ? updatedGoal : g));
      setFundingGoal(null);
      setFundAmount('');
      pushNotification('Funds added successfully! 🎉', 'success');
    } catch (err) {
      pushNotification(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this goal?')) return;
    try {
      const res = await fetch(`/api/goals/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete goal');
      setGoals(goals.filter(g => g.id !== id));
      pushNotification('Goal deleted', 'info');
    } catch (err) {
      pushNotification(err.message, 'error');
    }
  };

  const fmtAmount = (val) => `${Number(val).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
  const fmtKHR = (val) => showKHR && khrRate > 0 ? ` ≈ ${Math.round(val * khrRate).toLocaleString()} ៛` : '';

  if (loading) return <GoalsViewSkeleton />;

  return (
    <div className="dashboard-view" style={{ padding: '0 24px' }}>
      <style>{STYLE_OVERRIDE}</style>
      <div className="section-header-row" style={{ marginTop: 24 }}>
        <div>
          <h2 className="section-title" style={{ marginBottom: 4 }}>🎯 Saving Goals</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Track your progress towards big purchases like a phone, motor, or vacation.</p>
        </div>
        <button className="btn-add-expense" style={{ width: 'auto', padding: '8px 16px' }} onClick={() => setShowAddModal(true)}>
          + New Goal
        </button>
      </div>

      <div className="budget-cards-grid" style={{ marginTop: 24 }}>
        {goals.length === 0 ? (
           <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
             <div className="empty-state-icon">🎯</div>
             <div className="empty-state-title">No Goals Yet</div>
             <div className="empty-state-sub">Start saving for your dreams today!</div>
           </div>
        ) : (
          goals.map(goal => {
            const pct = Math.min((goal.currentAmount / goal.targetAmount) * 100, 100);
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const isCompleted = pct >= 100;
            
            return (
              <div key={goal.id} className="budget-card savings" style={{ position: 'relative', overflow: 'hidden', padding: 0 }}>
                {goal.image && (
                  <div style={{ height: 140, width: '100%', overflow: 'hidden', position: 'relative' }}>
                    <img src={goal.image} alt={goal.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '50%', background: 'linear-gradient(to top, rgba(0,0,0,0.6), transparent)' }}></div>
                  </div>
                )}
                <button onClick={() => handleDelete(goal.id)} className="btn-icon delete" style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(0,0,0,0.3)', zIndex: 2 }}>✕</button>
                <div style={{ padding: '16px 20px 20px 20px' }}>
                  <div className="budget-card-header">
                  <div>
                    <div className="budget-card-label" style={{ fontSize: 16 }}>
                      {!goal.image && <span style={{ marginRight: 8 }}>{goal.icon}</span>}
                      {goal.name}
                    </div>
                    <div className="budget-card-target" style={{ marginTop: 4 }}>Goal: {fmtAmount(goal.targetAmount)}{fmtKHR(goal.targetAmount)}</div>
                    {goal.targetDate && (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        📅 Target: {new Date(goal.targetDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </div>
                    )}
                  </div>
                </div>
                <div className="budget-card-amount" style={{ marginTop: 12 }}>{fmtAmount(goal.currentAmount)}</div>
                {showKHR && khrRate > 0 && <div className="khr-sub" style={{ marginTop: 2 }}>{fmtKHR(goal.currentAmount).replace('≈', '')}</div>}
                
                <div className="budget-card-progress-row" style={{ marginTop: 16 }}>
                  <span className="budget-card-pct">{pct.toFixed(1)}% funded</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{fmtAmount(remaining)} left</span>
                </div>
                <div className="progress-track" style={{ marginBottom: 16 }}>
                  <div className="progress-fill savings" style={{ width: `${pct}%`, background: isCompleted ? '#10b981' : '' }} />
                </div>

                {!isCompleted && goal.targetDate && (
                  <div className="daily-save-info" style={{ 
                    padding: '12px', 
                    background: 'rgba(255,255,255,0.05)', 
                    borderRadius: 8, 
                    marginBottom: 16,
                    border: '1px dashed rgba(255,255,255,0.1)'
                  }}>
                    {(() => {
                      const target = new Date(goal.targetDate);
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const diffTime = target - today;
                      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                      
                      if (diffDays <= 0) {
                        return <div style={{ color: '#ff4d4d', fontSize: 13 }}>⚠️ Target date has passed!</div>;
                      }
                      
                      const dailyRate = remaining / diffDays;
                      const weeklyRate = dailyRate * 7;
                      
                      return (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Required Savings:</span>
                            <span style={{ fontSize: 12, fontWeight: 'bold', color: 'var(--color-savings)' }}>{diffDays} days left</span>
                          </div>
                          <div style={{ fontSize: 14, fontWeight: '600' }}>
                            {fmtAmount(dailyRate)} <span style={{ fontSize: 11, fontWeight: 'normal', color: 'var(--text-muted)' }}>/ day</span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            or {fmtAmount(weeklyRate)} / week
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
                
                <button 
                  className="btn-add-expense" 
                  style={{ width: '100%', padding: '8px', background: isCompleted ? '#10b981' : 'var(--color-savings)', color: '#fff' }}
                  onClick={() => setFundingGoal(goal)}
                  disabled={isCompleted}
                >
                  {isCompleted ? '🎉 Goal Reached!' : '+ Add Funds'}
                </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Goal Modal */}
      {showAddModal && (
        <div className="confirm-overlay" onClick={(e) => e.target === e.currentTarget && setShowAddModal(false)}>
          <div className="salary-modal" style={{ maxWidth: 400 }}>
            <div className="salary-modal-header">
              <h2 className="salary-modal-title">Create New Goal</h2>
              <button className="modal-close-btn" onClick={() => setShowAddModal(false)}>✕</button>
            </div>
            <form onSubmit={handleAddGoal}>
              <div className="form-group">
                <label className="form-label">Goal Name (e.g. iPhone 15)</label>
                <input className="form-input" type="text" required value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Target Amount ({symbol})</label>
                <input className="form-input" type="number" min="1" step="0.01" required value={form.targetAmount} onChange={e => setForm({...form, targetAmount: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Target Date (When do you want to buy?)</label>
                <input 
                  className="form-input" 
                  type="date" 
                  min={new Date().toISOString().split('T')[0]} 
                  required 
                  value={form.targetDate} 
                  onChange={e => setForm({...form, targetDate: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Goal Image</label>
                <div 
                  className={`upload-drop-zone ${dragActive ? 'active' : ''} ${form.image ? 'has-image' : ''}`}
                  onDragEnter={onDrag}
                  onDragLeave={onDrag}
                  onDragOver={onDrag}
                  onDrop={onDrop}
                  style={{
                    border: '2px dashed rgba(255,255,255,0.1)',
                    borderRadius: 12,
                    padding: form.image ? '0' : '24px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    background: dragActive ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
                    position: 'relative',
                    minHeight: 120,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden'
                  }}
                  onClick={() => document.getElementById('file-upload').click()}
                >
                  <input 
                    id="file-upload"
                    type="file" 
                    accept="image/*" 
                    style={{ display: 'none' }} 
                    onChange={(e) => handleImageUpload(e.target.files[0])} 
                    disabled={uploading} 
                  />
                  
                  {uploading ? (
                    <div style={{ color: 'var(--text-muted)' }}>
                      <div className="spinner" style={{ marginBottom: 8 }}></div>
                      Uploading...
                    </div>
                  ) : form.image ? (
                    <div style={{ width: '100%', height: 180, position: 'relative' }}>
                      <img src={form.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Preview" />
                      <div style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(0,0,0,0.5)', borderRadius: '50%', width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setForm({...form, image: ''}); }}>✕</div>
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 8, background: 'rgba(0,0,0,0.5)', fontSize: 11, color: '#fff' }}>Click or drag to change image</div>
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: 32, marginBottom: 8 }}>🖼️</div>
                      <div style={{ fontSize: 14, fontWeight: '500', color: '#fff' }}>Drag & drop image here</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>or click to browse</div>
                    </>
                  )}
                </div>
              </div>

              <button type="submit" className="btn-add-expense" style={{ marginTop: 16 }}>Create Goal</button>
            </form>
          </div>
        </div>
      )}

      {/* Add Funds Modal */}
      {fundingGoal && (
        <div className="confirm-overlay" onClick={(e) => e.target === e.currentTarget && setFundingGoal(null)}>
          <div className="salary-modal" style={{ maxWidth: 400 }}>
            <div className="salary-modal-header">
              <h2 className="salary-modal-title">Add Funds to {fundingGoal.name}</h2>
              <button className="modal-close-btn" onClick={() => setFundingGoal(null)}>✕</button>
            </div>
            <form onSubmit={handleAddFunds}>
              <div className="form-group">
                <label className="form-label">Amount to Add ({symbol})</label>
                <input className="form-input" type="number" min="0.01" step="0.01" required autoFocus value={fundAmount} onChange={e => setFundAmount(e.target.value)} />
                {showKHR && khrRate > 0 && fundAmount && (
                   <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                     {fmtKHR(fundAmount)}
                   </div>
                )}
              </div>
              <div style={{ padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: 8, fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
                💡 Tip: Don't forget to also log this as a "Savings" expense in your main dashboard if this money is coming from your current paycheck!
              </div>
              <button type="submit" className="btn-add-expense" style={{ background: 'var(--color-savings)' }}>Deposit Funds</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
