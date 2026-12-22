import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/feedback";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { LoginInput } from "@/lib/contracts";

type LoginFormProps = {
  onSubmit: (input: LoginInput) => Promise<void>;
  onRegister: () => void;
};

export function LoginForm({ onSubmit, onRegister }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password || password.length > 128) {
      setError("Enter your password (up to 128 characters).");
      return;
    }

    setPending(true);
    try {
      await onSubmit({ email: normalizedEmail, password });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to sign in. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {error ? <ErrorState>{error}</ErrorState> : null}
      <FormField id="login-email" label="Email address">
        <Input id="login-email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(error)} />
      </FormField>
      <FormField id="login-password" label="Password" hint="Enter the password associated with your account.">
        <Input id="login-password" type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </FormField>
      <Button className="auth-submit" type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="spin" size={17} /> : null}
        {pending ? "Signing in" : "Sign in"}
        {!pending ? <ArrowRight size={17} /> : null}
      </Button>
      <p className="auth-switch">New to FlowSync? <button type="button" onClick={onRegister}>Create an account</button></p>
    </form>
  );
}