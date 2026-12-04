export default function EmptyState({ title, message }) {
  return (
    <div className="empty card">
      <h3>{title}</h3>
      <p className="muted">{message}</p>
    </div>
  );
}
