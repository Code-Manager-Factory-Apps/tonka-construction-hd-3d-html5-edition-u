export interface ForemanJoeCardProps {
  message: string;
}

export function ForemanJoeCard({ message }: ForemanJoeCardProps) {
  return (
    <div className="joe-card" role="status" aria-live="polite">
      <div className="joe-avatar" aria-hidden="true">👷</div>
      <div>
        <b>FOREMAN JOE</b>
        <span>{message}</span>
      </div>
    </div>
  );
}
