import { useFormStatus } from "react-dom";
import { confirmDialog } from "@/admin/feedback";

/* Submit button that asks (in an on-brand dialog) before running a destructive form action. */
export function ConfirmButton({
  message,
  detail,
  confirmLabel = "Delete",
  className,
  children,
  title,
}: {
  message: string;
  detail?: string;
  confirmLabel?: string;
  className?: string;
  children: React.ReactNode;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      title={title}
      aria-label={title}
      onClick={(e) => {
        e.preventDefault();
        const button = e.currentTarget;
        void confirmDialog({ title: message, message: detail, confirmLabel, danger: true }).then((ok) => {
          if (ok) button.form?.requestSubmit(button);
        });
      }}
    >
      {children}
    </button>
  );
}

export function SubmitButton({ className, children, title }: { className?: string; children: React.ReactNode; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} title={title} aria-label={title}>
      {children}
    </button>
  );
}
