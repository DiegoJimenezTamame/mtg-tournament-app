import { useToast } from "@/components/ui/use-toast";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
} from "@/components/ui/toast";

export function Toaster() {
  const { toasts, dismiss } = useToast();

  return (
    // Tapping a notification must not count as tapping outside an open dialog.
    <ToastProvider onPointerDown={(e) => e.stopPropagation()}>
      {toasts.map(function ({ id, title, description, action, variant, className }) {
        return (
          <Toast key={id} variant={variant} className={className} role="status">
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose onClick={() => dismiss(id)} />
          </Toast>
        );
      })}
    </ToastProvider>
  );
} 