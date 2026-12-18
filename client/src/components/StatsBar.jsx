import { STATUSES } from '../constants.js';

/** Summary cards; clicking one filters the list by that status. */
export default function StatsBar({ stats, activeStatus, onSelect }) {
  if (!stats) return null;

  return (
    <div className="stats">
      <button
        className={`stat-card ${activeStatus === '' ? 'active' : ''}`}
        onClick={() => onSelect('')}
      >
        <span className="stat-value">{stats.total}</span>
        <span className="stat-label">All</span>
      </button>
      {STATUSES.map(({ value, label }) => (
        <button
          key={value}
          className={`stat-card stat-${value} ${activeStatus === value ? 'active' : ''}`}
          onClick={() => onSelect(value)}
        >
          <span className="stat-value">{stats.byStatus[value]}</span>
          <span className="stat-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
