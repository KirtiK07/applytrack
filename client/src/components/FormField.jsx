export default function FormField({ label, error, children }) {
  return (
    <label className={`field ${error ? 'field-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {error && <span className="error-text">{error}</span>}
    </label>
  );
}
