"use client";

export function ConfirmSubmitButton({
  children,
  confirmMessage,
  className = "",
  title,
}: {
  children: React.ReactNode;
  confirmMessage: string;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="submit"
      title={title}
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
      className={className}
    >
      {children}
    </button>
  );
}
