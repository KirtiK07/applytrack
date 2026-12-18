import { useCallback, useEffect, useState } from 'react';
import { applicationsApi } from '../api/client.js';
import ApplicationForm from '../components/ApplicationForm.jsx';
import ApplicationTable from '../components/ApplicationTable.jsx';
import Modal from '../components/Modal.jsx';
import StatsBar from '../components/StatsBar.jsx';
import { STATUSES } from '../constants.js';
import { useDebounce } from '../hooks.js';

const PAGE_SIZE = 10;

export default function Dashboard() {
  const [filters, setFilters] = useState({ status: '', search: '', sort: 'newest', page: 1 });
  const debouncedSearch = useDebounce(filters.search);

  const [data, setData] = useState({ items: [], pagination: null });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // null = closed, {} = create, {application} = edit
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, summary] = await Promise.all([
        applicationsApi.list({
          status: filters.status,
          search: debouncedSearch,
          sort: filters.sort,
          page: filters.page,
          limit: PAGE_SIZE,
        }),
        applicationsApi.stats(),
      ]);
      setData(list);
      setStats(summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters.status, filters.sort, filters.page, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  // Any filter change other than the page itself sends you back to page 1.
  const setFilter = (key, value) =>
    setFilters((f) => ({ ...f, [key]: value, page: key === 'page' ? value : 1 }));

  async function handleSave(body) {
    if (editing.application) {
      await applicationsApi.update(editing.application._id, body);
    } else {
      await applicationsApi.create(body);
    }
    setEditing(null);
    await load();
  }

  async function handleStatusChange(application, status) {
    try {
      await applicationsApi.update(application._id, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(application) {
    if (!window.confirm(`Delete your application to ${application.company}?`)) return;
    try {
      await applicationsApi.remove(application._id);
      // If we just removed the last item on this page, step back a page.
      if (data.items.length === 1 && filters.page > 1) setFilter('page', filters.page - 1);
      else await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const { items, pagination } = data;
  const hasFilters = filters.status || debouncedSearch;

  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <h1>Your applications</h1>
          <p className="muted">Track every role from wishlist to offer.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({})}>
          + Add application
        </button>
      </div>

      <StatsBar stats={stats} activeStatus={filters.status} onSelect={(s) => setFilter('status', s)} />

      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search company, role or location…"
          value={filters.search}
          onChange={(e) => setFilter('search', e.target.value)}
        />
        <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="company">Company A–Z</option>
        </select>
      </div>

      {error && (
        <div className="alert">
          {error}{' '}
          <button className="btn btn-ghost" onClick={load}>
            Retry
          </button>
        </div>
      )}

      {loading && !items.length ? (
        <p className="muted center">Loading…</p>
      ) : items.length ? (
        <ApplicationTable
          items={items}
          onEdit={(application) => setEditing({ application })}
          onDelete={handleDelete}
          onStatusChange={handleStatusChange}
        />
      ) : (
        <div className="empty">
          {hasFilters ? (
            <p>No applications match your filters.</p>
          ) : (
            <>
              <p>No applications yet.</p>
              <button className="btn btn-primary" onClick={() => setEditing({})}>
                Add your first one
              </button>
            </>
          )}
        </div>
      )}

      {pagination && pagination.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-ghost" disabled={filters.page <= 1} onClick={() => setFilter('page', filters.page - 1)}>
            ← Prev
          </button>
          <span className="muted">
            Page {pagination.page} of {pagination.pages}
          </span>
          <button
            className="btn btn-ghost"
            disabled={filters.page >= pagination.pages}
            onClick={() => setFilter('page', filters.page + 1)}
          >
            Next →
          </button>
        </div>
      )}

      {editing && (
        <Modal title={editing.application ? 'Edit application' : 'New application'} onClose={() => setEditing(null)}>
          <ApplicationForm initial={editing.application} onSubmit={handleSave} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}
