import Button from './Button';

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state card">
      <h3>Something went wrong</h3>
      <p className="muted">{message}</p>
      {onRetry ? <Button onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}
