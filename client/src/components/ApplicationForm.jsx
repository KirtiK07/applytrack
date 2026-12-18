import { useState } from 'react';
import { ApiError } from '../api/client.js';
import { STATUSES } from '../constants.js';
import FormField from './FormField.jsx';

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

const emptyForm = {
  company: '',
  role: '',
  status: 'applied',
  location: '',
  jobUrl: '',
  salary: '',
  appliedDate: toDateInput(new Date()),
  notes: '',
};

/** Quick client-side checks; the server re-validates everything. */
function validate(form) {
  const errors = {};
  if (!form.company.trim()) errors.company = 'Company is required';
  if (!form.role.trim()) errors.role = 'Role is required';
  if (form.jobUrl && !/^https?:\/\/\S+$/i.test(form.jobUrl.trim())) {
    errors.jobUrl = 'Enter a valid URL (including https://)';
  }
  return errors;
}

export default function ApplicationForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(() =>
    initial ? { ...emptyForm, ...initial, appliedDate: toDateInput(initial.appliedDate) } : emptyForm,
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      const { company, role, status, location, jobUrl, salary, appliedDate, notes } = form;
      await onSubmit({ company, role, status, location, jobUrl: jobUrl.trim(), salary, appliedDate, notes });
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setFormError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {formError && <div className="alert">{formError}</div>}
      <div className="form-grid">
        <FormField label="Company *" error={errors.company}>
          <input value={form.company} onChange={update('company')} autoFocus />
        </FormField>
        <FormField label="Role *" error={errors.role}>
          <input value={form.role} onChange={update('role')} />
        </FormField>
        <FormField label="Status" error={errors.status}>
          <select value={form.status} onChange={update('status')}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Date applied" error={errors.appliedDate}>
          <input type="date" value={form.appliedDate} onChange={update('appliedDate')} />
        </FormField>
        <FormField label="Location" error={errors.location}>
          <input value={form.location} onChange={update('location')} placeholder="Remote, Pune…" />
        </FormField>
        <FormField label="Salary / stipend" error={errors.salary}>
          <input value={form.salary} onChange={update('salary')} placeholder="₹20k/month" />
        </FormField>
      </div>
      <FormField label="Job posting URL" error={errors.jobUrl}>
        <input value={form.jobUrl} onChange={update('jobUrl')} placeholder="https://…" />
      </FormField>
      <FormField label="Notes" error={errors.notes}>
        <textarea rows={4} value={form.notes} onChange={update('notes')} />
      </FormField>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : initial ? 'Save changes' : 'Add application'}
        </button>
      </div>
    </form>
  );
}
