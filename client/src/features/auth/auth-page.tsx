import { ArrowUpRight, Check, Workflow } from "lucide-react";
import { ErrorState } from "@/components/ui/feedback";
import type { LoginInput, RegisterInput } from "@/lib/contracts";
import { LoginForm } from "./login-form";
import { RegisterForm } from "./register-form";

type AuthPageProps = {
  mode: "login" | "register";
  notice: string;
  onModeChange: (mode: "login" | "register") => void;
  onLogin: (input: LoginInput) => Promise<void>;
  onRegister: (input: RegisterInput) => Promise<void>;
};

export function AuthPage({ mode, notice, onModeChange, onLogin, onRegister }: AuthPageProps) {
  return (
    <main className="auth-page">
      <section className="auth-story">
        <a className="brand auth-brand" href="#top" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark"><Workflow size={19} strokeWidth={2.2} /></span>
          <span>flow<span className="brand-accent">sync</span></span>
        </a>
        <div className="story-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> A clearer way to work</span>
          <h1>Make room<br />for good work.</h1>
          <p>Bring your teams and the work that matters into one considered space.</p>
        </div>
        <div className="auth-preview" aria-hidden="true">
          <div className="preview-top"><span className="preview-window-dots"><i /><i /><i /></span><span>Workspace overview</span><span className="preview-live"><Check size={12} /> live</span></div>
          <div className="preview-body">
            <div className="preview-side"><span className="preview-logo"><Workflow size={15} /></span><i /><i /><i /></div>
            <div className="preview-content"><span className="preview-kicker">MONDAY, OCTOBER 21</span><b>Your work, in good flow.</b><div className="preview-lines"><i /><i /><i /></div><div className="preview-bottom"><span className="preview-tag preview-tag-green">On track</span><span className="preview-tag preview-tag-orange">3 spaces</span></div></div>
          </div>
        </div>
        <div className="story-foot"><span>Thoughtful work starts here.</span><span>01 / 05</span></div>
      </section>

      <section className="auth-panel">
        <div className="auth-mobile-brand"><span className="brand-mark"><Workflow size={19} /></span><span>flow<span className="brand-accent">sync</span></span></div>
        <div className="auth-form-wrap">
          <div className="auth-heading">
            <span className="auth-step">{mode === "login" ? "WELCOME BACK" : "GET STARTED"}</span>
            <h2>{mode === "login" ? "Sign in to your account" : "Create your account"}</h2>
            <p>{mode === "login" ? "Pick up where your team left off." : "A few details, then you’re on your way."}</p>
          </div>
          {notice ? <ErrorState>{notice}</ErrorState> : null}
          {mode === "login"
            ? <LoginForm onSubmit={onLogin} onRegister={() => onModeChange("register")} />
            : <RegisterForm onSubmit={onRegister} onLogin={() => onModeChange("login")} />}
          <div className="auth-legal">By continuing, you agree to our <a href="#terms" onClick={(event) => event.preventDefault()}>Terms</a> and <a href="#privacy" onClick={(event) => event.preventDefault()}>Privacy Policy</a>.</div>
        </div>
        <div className="auth-panel-foot"><span>© 2026 FLOWSYNC</span><a href="#help" onClick={(event) => event.preventDefault()}>Need help? <ArrowUpRight size={13} /></a></div>
      </section>
    </main>
  );
}