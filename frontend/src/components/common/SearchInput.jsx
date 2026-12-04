export default function SearchInput({ value, onChange, placeholder = 'Search' }) {
  return (
    <input
      className="input"
      style={{ maxWidth: 280 }}
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
