import { useState } from "react";
import { api } from "../lib/api";
import { DELETE_CONFIRM } from "../lib/issuePayload";
import { IssueModal } from "../components/IssueModal";

// Adding, editing and deleting a problem in the modal window. Shared by the
// board, "Problemy" and "Archiwum".
//   openIssue(issue)   opens the form (an object without id = a new problem)
//   removeIssue(issue) deletes from a list, after a confirmation
export function useIssueEditor({ areas, weekId, onSaved }) {
  const [issue, setIssue] = useState(null);
  const [error, setError] = useState("");

  async function save(payload) {
    if (issue.id) {
      await api.updateIssue(issue.id, payload);
    } else {
      await api.createIssue(payload);
    }
    setIssue(null);
    await onSaved?.();
  }

  // Errors are left to the caller: the form shows them next to its buttons.
  async function remove(target) {
    if (!window.confirm(DELETE_CONFIRM)) {
      return;
    }
    await api.deleteIssue(target.id);
    setIssue(null);
    await onSaved?.();
  }

  async function removeIssue(target) {
    setError("");
    try {
      await remove(target);
    } catch (err) {
      setError(err.message);
    }
  }

  const modal = (
    <IssueModal
      open={Boolean(issue)}
      title={issue?.id ? "Edytuj problem" : "Nowy problem"}
      areas={areas}
      weekId={weekId}
      initialIssue={issue}
      onSubmit={save}
      onDelete={issue?.id ? () => remove(issue) : null}
      onClose={() => setIssue(null)}
    />
  );

  return { openIssue: setIssue, removeIssue, error, modal };
}
