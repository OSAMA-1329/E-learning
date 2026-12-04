export default function Select({ label, error, id, children, ...props }) {
  const fieldId = id || props.name;
  return (
    <label className="field" htmlFor={fieldId}>
      <span>{label}</span>
      <select id={fieldId} className="select" {...props}>{children}</select>
      {error ? <small className="field-error">{error}</small> : null}
    </label>
  );
}
