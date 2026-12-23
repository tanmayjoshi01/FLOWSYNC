import { useState, type FormEvent } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import type { Workspace, WorkspaceInput } from "@/lib/contracts";
import { slugify } from "@/lib/utils";

type WorkspaceFormProps = {
  workspace?: Workspace;
  onSubmit: (input: WorkspaceInput) => Promise<void>;
  onCancel: () => void;
};

export function WorkspaceForm({ workspace, onSubmit, onCancel }: WorkspaceFormProps) {
  const [name, setName] = useState(workspace?.name ?? "");
  const [description, setDescription] = useState(workspace?.description ?? "");
  const [nameError, setNameError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pending, setPending] = useState(false);
  const isEditing = Boolean(workspace);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = name.trim();
    if (normalizedName.length < 2 || normalizedName.length > 100) {
      setNameError("Name must be between 2 and 100 characters.");
      return;
    }
    if (description.trim().length > 500) {
      setActionError("Description must be 500 characters or fewer.");
      return;
    }

    setNameError("");
    setActionError("");
    setPending(true);
    try {
      await onSubmit({ name: normalizedName, description: description.trim() || null });
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fields : undefined;
      setNameError(fieldErrors?.name ?? "");
      setActionError(error instanceof Error ? error.message : "Workspace could not be saved.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="workspace-form" onSubmit={handleSubmit} noValidate>
      {actionError ? <ErrorState>{actionError}</ErrorState> : null}
      <FormField id="workspace-name" label="Workspace name" error={nameError}>
        <Input id="workspace-name" autoFocus maxLength={100} placeholder="e.g. Product team" value={name} onChange={(event) => { setName(event.target.value); setNameError(""); setActionError(""); }} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "workspace-name-error" : undefined} />
      </FormField>
      <div className="slug-preview"><span>flowsync.app/</span>{workspace?.slug ?? (slugify(name) || "your-workspace")}</div>
      <FormField id="workspace-description" label="Description" hint={`${description.length}/500 characters`}>
        <Textarea id="workspace-description" maxLength={500} rows={3} placeholder="What is this workspace for?" value={description} onChange={(event) => setDescription(event.target.value)} />
      </FormField>
      <div className="dialog-actions">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}
          {pending ? "Saving" : isEditing ? "Save changes" : "Create workspace"}
        </Button>
      </div>
    </form>
  );
}