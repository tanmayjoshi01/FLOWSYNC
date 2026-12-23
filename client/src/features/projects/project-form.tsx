import { useState, type FormEvent } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import type { Project, ProjectCreateInput, ProjectPriority, ProjectStatus } from "@/lib/contracts";

type ProjectFormProps = {
  project?: Project;
  onSubmit: (input: ProjectCreateInput) => Promise<void>;
  onCancel: () => void;
};

const priorities: ProjectPriority[] = ["low", "medium", "high"];
const statuses: ProjectStatus[] = ["planning", "in_progress", "completed", "on_hold"];

function isDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function ProjectForm({ project, onSubmit, onCancel }: ProjectFormProps) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [priority, setPriority] = useState<ProjectPriority>(project?.priority ?? "medium");
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? "planning");
  const [startDate, setStartDate] = useState(project?.startDate ?? "");
  const [endDate, setEndDate] = useState(project?.endDate ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const normalizedName = name.trim();
    if (normalizedName.length < 2 || normalizedName.length > 120) errors.name = "Name must be between 2 and 120 characters.";
    if (description.trim().length > 2000) errors.description = "Description must be 2,000 characters or fewer.";
    if (startDate && !isDateOnly(startDate)) errors.startDate = "Enter a valid start date.";
    if (endDate && !isDateOnly(endDate)) errors.endDate = "Enter a valid end date.";
    if (startDate && endDate && startDate > endDate) errors.endDate = "End date cannot be before the start date.";
    setFieldErrors(errors);
    setSubmitError("");
    if (Object.keys(errors).length > 0) return;

    setPending(true);
    try {
      await onSubmit({
        name: normalizedName,
        description: description.trim() || null,
        priority,
        status,
        startDate: startDate || null,
        endDate: endDate || null,
      });
    } catch (error) {
      if (error instanceof ApiError && error.fields) setFieldErrors(error.fields);
      setSubmitError(error instanceof Error ? error.message : "The project could not be saved.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="feature-form project-form" onSubmit={handleSubmit} noValidate>
      {submitError ? <ErrorState>{submitError}</ErrorState> : null}
      <FormField id="project-name" label="Project name" error={fieldErrors.name}>
        <Input id="project-name" autoFocus maxLength={120} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(fieldErrors.name)} />
      </FormField>
      <FormField id="project-description" label="Description" hint={`${description.length}/2000 characters`} error={fieldErrors.description}>
        <Textarea id="project-description" rows={3} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} aria-invalid={Boolean(fieldErrors.description)} />
      </FormField>
      <div className="project-form-grid">
        <FormField id="project-priority" label="Priority">
          <select id="project-priority" className="feature-select" value={priority} onChange={(event) => setPriority(event.target.value as ProjectPriority)}>
            {priorities.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
          </select>
        </FormField>
        <FormField id="project-status" label="Status">
          <select id="project-status" className="feature-select" value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>
            {statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
          </select>
        </FormField>
        <FormField id="project-start-date" label="Start date" error={fieldErrors.startDate}>
          <Input id="project-start-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} aria-invalid={Boolean(fieldErrors.startDate)} />
        </FormField>
        <FormField id="project-end-date" label="End date" error={fieldErrors.endDate}>
          <Input id="project-end-date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} aria-invalid={Boolean(fieldErrors.endDate)} />
        </FormField>
      </div>
      <div className="dialog-actions">
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}
          {pending ? "Saving" : project ? "Save changes" : "Create project"}
        </Button>
      </div>
    </form>
  );
}
