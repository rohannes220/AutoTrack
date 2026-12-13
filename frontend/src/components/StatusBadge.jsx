// A repair status as a colored label; the text carries the meaning, color only reinforces it.
export default function StatusBadge({ status }) {
  const tone = String(status).toLowerCase().replace(/\s+/g, '-');
  return <span className={`status-badge status-${tone}`}>{status}</span>;
}
