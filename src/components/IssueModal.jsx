import { useEffect } from "react";
import { IssueForm } from "./IssueForm";
import { CloseIcon } from "./Icons";

export function IssueModal({ open, title, areas, weekId, initialIssue, onSubmit, onDelete = null, onClose }) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    function handleKey(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      data-testid="issue-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-modal-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-3 sm:items-center sm:p-6"
    >
      <div className="w-full max-w-3xl rounded-[4px] bg-white">
        <div className="flex items-center justify-between gap-4 px-5 pb-3 pt-4 sm:px-6">
          <h2 id="issue-modal-title" className="text-2xl font-semibold leading-tight text-ink">
            {title}
          </h2>
          <button type="button" data-testid="issue-modal-close" onClick={onClose} aria-label="Zamknij" className="icon-btn -mr-1.5">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <IssueForm
          areas={areas}
          weekId={weekId}
          initialIssue={initialIssue}
          onSubmit={onSubmit}
          onDelete={onDelete}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}
