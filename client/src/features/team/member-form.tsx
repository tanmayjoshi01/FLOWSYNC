import { useState, type FormEvent } from "react";
import { LoaderCircle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import type { WorkspaceRole } from "@/lib/contracts";

type AssignableRole = Exclude<WorkspaceRole, "owner">;

type MemberFormProps = {
  roles: AssignableRole[];
  onSubmit: (email: string, role: AssignableRole) => Promise<void>;
  onCancel: () => void;
};

export function MemberForm({ roles, onSubmit, onCancel }: MemberFormProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AssignableRole>(roles.includes("member") ? "member" : roles[0]);
  const [emailError, setEmailError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
      setEmailError("Enter a valid email address.");
      return;
    }

    setEmailError("");
    setSubmitError("");
    setPending(true);
    try {
      await onSubmit(normalizedEmail, role);
    } catch (error) {
      if (error instanceof ApiError) setEmailError(error.fields?.email ?? "");
      setSubmitError(error instanceof Error ? error.message : "The member could not be added.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="feature-form" onSubmit={handleSubmit} noValidate>
      {submitError ? <ErrorState>{submitError}</ErrorState> : null}
      <FormField id="member-email" label="Registered user's email" error={emailError}>
        <Input
          id="member-email"
          type="email"
          autoComplete="email"
          placeholder="colleague@company.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailError("");
            setSubmitError("");
          }}
          aria-invalid={Boolean(emailError)}
        />
      </FormField>
      <FormField id="member-role" label="Workspace role">
        <select id="member-role" className="feature-select" value={role} onChange={(event) => setRole(event.target.value as AssignableRole)}>
          {roles.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </FormField>
      <p className="feature-hint">Only an existing FlowSync account can be added. No invitation email is sent.</p>
      <div className="dialog-actions">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending || roles.length === 0}>
          {pending ? <LoaderCircle className="spin" size={16} /> : <UserPlus size={16} />}
          {pending ? "Adding member" : "Add member"}
        </Button>
      </div>
    </form>
  );
}
