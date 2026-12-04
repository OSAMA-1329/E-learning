import Button from './Button';

export default function Pagination({ page, totalPages, onPage }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="btn-row" style={{ marginTop: 14 }}>
      <Button variant="ghost" size="small" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span className="muted">Page {page} of {totalPages}</span>
      <Button variant="ghost" size="small" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
    </div>
  );
}
