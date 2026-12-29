import type { TrayItem } from './types.ts';

export interface ContextualTrayProps {
  items: readonly TrayItem[];
  onSelectItem?: (id: string) => void;
}

export function ContextualTray({ items, onSelectItem }: ContextualTrayProps) {
  if (items.length === 0) return null;

  return (
    <div
      className="contextual-tray"
      role="toolbar"
      aria-label="Contextual tools and vehicles"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          disabled={item.disabled}
          className={`tray-chip ${item.active ? 'is-active' : ''}`}
          onClick={() => onSelectItem?.(item.id)}
        >
          {item.icon && <span aria-hidden="true">{item.icon}</span>}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
