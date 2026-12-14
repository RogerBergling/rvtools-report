import { t } from '../lib/i18n';
import { useWorkspace } from '../store/workspace';

export function ToastStack({
  toast,
  onDismiss,
}: {
  toast: { id: string; message: string; tone: 'info' | 'success' | 'warning' | 'danger' } | null;
  onDismiss: () => void;
}) {
  const language = useWorkspace((state) => state.settings.language);
  if (!toast) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      <div className={`toast ${toast.tone}`}>
        <span>{toast.message}</span>
        <button type="button" onClick={onDismiss} aria-label={t(language, 'app.dismissNotification')}>
          ×
        </button>
      </div>
    </div>
  );
}
