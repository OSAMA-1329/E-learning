export default function Card({ children, className = '' }) {
  return <section className={`card card-pad ${className}`.trim()}>{children}</section>;
}
