export function Loader({ label = 'Loading' }) {
  return (
    <div className="loader" role="status">
      <div className="spinner" />
      <p className="muted">{label}</p>
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="card card-pad" aria-hidden="true">
      <div className="skeleton" />
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}

export default Loader;
