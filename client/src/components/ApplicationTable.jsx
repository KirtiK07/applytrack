import { STATUSES } from '../constants.js';

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

export default function ApplicationTable({ items, onEdit, onDelete, onStatusChange }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Company</th>
            <th>Role</th>
            <th>Status</th>
            <th>Applied</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {items.map((app) => (
            <tr key={app._id}>
              <td>
                <div className="cell-title">
                  {app.jobUrl ? (
                    <a href={app.jobUrl} target="_blank" rel="noreferrer">
                      {app.company} ↗
                    </a>
                  ) : (
                    app.company
                  )}
                </div>
                {app.location && <div className="muted small">{app.location}</div>}
              </td>
              <td>
                {app.role}
                {app.salary && <div className="muted small">{app.salary}</div>}
              </td>
              <td>
                <select
                  className={`badge badge-${app.status} status-select`}
                  aria-label={`Change status for ${app.company}`}
                  value={app.status}
                  onChange={(e) => onStatusChange(app, e.target.value)}
                >
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </td>
              <td className="nowrap">{formatDate(app.appliedDate)}</td>
              <td className="actions nowrap">
                <button className="btn btn-ghost" onClick={() => onEdit(app)}>
                  Edit
                </button>
                <button className="btn btn-ghost btn-danger" onClick={() => onDelete(app)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
