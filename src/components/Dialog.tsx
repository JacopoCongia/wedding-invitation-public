import { useId, useLayoutEffect, useRef } from "react";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

// A window above the page. Render it to open it and remove it to close it. The
// browser keeps the keyboard inside while it's open, closes it with Escape, and
// then returns to the button that opened it.
function Dialog({ title, onClose, children }: DialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // A layout effect closes it while it's still on the page: only then does the
  // browser return to the button
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[min(450px,calc(100vw-2rem))] rounded-xl bg-white p-6 text-neutral-700 backdrop:bg-black/50"
    >
      <h2 id={titleId} className="mb-4 text-xl font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

export default Dialog;
