export default function Textarea({ label, error, id, ...props }) {
  const fieldId = id || props.name;
  return (
    <label className="field" htmlFor={fieldId}>
      <span>{label}</span>
      <textarea id={fieldId} className="textarea" {...props} />
      {error ? <small className="field-error">{error}</small> : null}
    </label>
  );
}
