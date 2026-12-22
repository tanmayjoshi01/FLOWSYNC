import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { RegisterInput } from "@/lib/contracts";

type RegisterFormProps = {
  onSubmit: (input: RegisterInput) => Promise<void>;
  onLogin: () => void;
};

type RegisterFields = Partial<Record<"name" | "email" | "password" | "confirmPassword", string>>;

export function RegisterForm({ onSubmit, onLogin }: RegisterFormProps) {
  const [values, setValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<RegisterFields>({});
  const [submitError, setSubmitError] = useState("");
  const [pending, setPending] = useState(false);

  function update(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");
    const name = values.name.trim();
    const email = values.email.trim().toLowerCase();
    const nextErrors: RegisterFields = {};

    if (name.length < 2 || name.length > 80) nextErrors.name = "Name must be between 2 and 80 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) nextErrors.email = "Enter a valid email address.";
    if (values.password.length < 8 || values.password.length > 128) nextErrors.password = "Password must be between 8 and 128 characters.";
    if (values.confirmPassword !== values.password) nextErrors.confirmPassword = "Passwords do not match.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setPending(true);
    try {
      await onSubmit({ name, email, password: values.password });
    } catch (error) {
      const fieldErrors = (error as Error & { fields?: Record<string, string> }).fields;
      if (fieldErrors) setErrors(fieldErrors);
      setSubmitError(error instanceof Error ? error.message : "Unable to create your account.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {submitError ? <ErrorState>{submitError}</ErrorState> : null}
      <FormField id="register-name" label="Full name" error={errors.name}>
        <Input id="register-name" autoComplete="name" placeholder="Taylor Morgan" value={values.name} onChange={(event) => update("name", event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "register-name-error" : undefined} />
      </FormField>
      <FormField id="register-email" label="Email address" error={errors.email}>
        <Input id="register-email" type="email" autoComplete="email" placeholder="you@company.com" value={values.email} onChange={(event) => update("email", event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "register-email-error" : undefined} />
      </FormField>
      <FormField id="register-password" label="Password" hint="Use 8–128 characters." error={errors.password}>
        <Input id="register-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={values.password} onChange={(event) => update("password", event.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "register-password-error" : "register-password-hint"} />
      </FormField>
      <FormField id="register-confirm-password" label="Confirm password" error={errors.confirmPassword}>
        <Input id="register-confirm-password" type="password" autoComplete="new-password" placeholder="Type your password again" value={values.confirmPassword} onChange={(event) => update("confirmPassword", event.target.value)} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined} />
      </FormField>
      <Button className="auth-submit" type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="spin" size={17} /> : null}
        {pending ? "Creating account" : "Create account"}
        {!pending ? <ArrowRight size={17} /> : null}
      </Button>
      <p className="auth-switch">Already have an account? <button type="button" onClick={onLogin}>Sign in</button></p>
    </form>
  );
}