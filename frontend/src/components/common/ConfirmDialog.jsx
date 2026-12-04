import Button from './Button';
import Modal from './Modal';

export default function ConfirmDialog({ title, message, confirmLabel = 'Confirm', tone = 'danger', loading = false, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{message}</p>
      <div className="btn-row" style={{ marginTop: 16 }}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant={tone} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
