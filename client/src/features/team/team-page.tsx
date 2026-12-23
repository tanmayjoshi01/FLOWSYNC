import { useState } from "react";
import { CalendarDays, CirclePlus, Mail, Shield, Trash2, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import type { WorkspaceMember, WorkspaceRole } from "@/lib/contracts";
import { MemberForm } from "./member-form";

type AssignableRole = Exclude<WorkspaceRole, "owner">;
type LoadStatus = "loading" | "error" | "ready";

type TeamPageProps = {
  workspaceName: string;
  members: WorkspaceMember[];
  currentUserId: string;
  currentRole: WorkspaceRole;
  status: LoadStatus;
  error: string;
  onRetry: () => void;
  onAdd: (email: string, role: AssignableRole) => Promise<void>;
  onUpdateRole: (memberId: string, role: AssignableRole) => Promise<void>;
  onRemove: (memberId: string) => Promise<void>;
};

function assignableRoles(role: WorkspaceRole): AssignableRole[] {
  if (role === "owner") return ["admin", "member", "viewer"];
  if (role === "admin") return ["member", "viewer"];
  return [];
}

function joinedDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function TeamPage({
  workspaceName,
  members,
  currentUserId,
  currentRole,
  status,
  error,
  onRetry,
  onAdd,
  onUpdateRole,
  onRemove,
}: TeamPageProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);
  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const roles = assignableRoles(currentRole);
  const canAdd = roles.length > 0;

  async function changeRole(memberId: string, role: AssignableRole) {
    setActionError("");
    setPendingMemberId(memberId);
    try {
      await onUpdateRole(memberId, role);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The member role could not be updated.");
    } finally {
      setPendingMemberId(null);
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setActionError("");
    setPendingMemberId(removing.memberId);
    try {
      await onRemove(removing.memberId);
      setRemoving(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The member could not be removed.");
    } finally {
      setPendingMemberId(null);
    }
  }

  if (status === "loading") return <LoadingState label={`Loading the ${workspaceName} team`} />;

  if (status === "error") {
    return (
      <section className="page-section">
        <div className="page-heading"><div><span className="eyebrow">{workspaceName}</span><h1>Team</h1></div></div>
        <div className="page-error"><ErrorState>{error}</ErrorState><Button variant="secondary" onClick={onRetry}>Try again</Button></div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{workspaceName}</span>
          <h1>Team</h1>
          <p className="page-subtitle">Manage the people and access in this workspace.</p>
        </div>
        {canAdd ? <Button onClick={() => setAddOpen(true)}><CirclePlus size={17} /> Add member</Button> : null}
      </div>

      <div className="feature-summary">
        <UsersRound size={18} />
        <span><strong>{members.length}</strong> {members.length === 1 ? "member" : "members"}</span>
        <span className={`role-badge role-${currentRole}`}>{currentRole}</span>
      </div>
      {actionError ? <div className="feature-inline-error"><ErrorState>{actionError}</ErrorState></div> : null}

      {members.length === 0 ? (
        <EmptyState
          icon={<UsersRound size={24} />}
          title="No team members yet"
          description="Add an existing FlowSync account to collaborate in this workspace."
          action={canAdd ? <Button onClick={() => setAddOpen(true)}><CirclePlus size={17} /> Add member</Button> : undefined}
        />
      ) : (
        <div className="team-list" aria-label="Workspace members">
          {members.map((member) => {
            const isSelf = member.user.id === currentUserId;
            const mayManage = !isSelf && member.role !== "owner" && (
              currentRole === "owner" || (currentRole === "admin" && (member.role === "member" || member.role === "viewer"))
            );
            const memberRoles = mayManage ? roles : [];
            return (
              <article className="team-row" key={member.memberId}>
                <span className="team-avatar" aria-hidden="true">
                  {member.user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || <UsersRound size={17} />}
                </span>
                <div className="team-person">
                  <strong>{member.user.name}{isSelf ? <span className="you-label">You</span> : null}</strong>
                  <span><Mail size={13} />{member.user.email}</span>
                </div>
                <div className="team-joined"><CalendarDays size={14} /><span>Joined {joinedDate(member.joinedAt)}</span></div>
                <span className={`role-badge role-${member.role}`}><Shield size={12} />{member.role}</span>
                {mayManage ? (
                  <div className="team-actions">
                    <label className="sr-only" htmlFor={`member-role-${member.memberId}`}>Change role for {member.user.name}</label>
                    <select
                      id={`member-role-${member.memberId}`}
                      className="feature-select role-select"
                      value={member.role}
                      disabled={pendingMemberId === member.memberId}
                      onChange={(event) => void changeRole(member.memberId, event.target.value as AssignableRole)}
                    >
                      {memberRoles.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                    <Button
                      className="remove-member-button"
                      variant="ghost"
                      size="small"
                      disabled={pendingMemberId === member.memberId}
                      aria-label={`Remove ${member.user.name}`}
                      onClick={() => setRemoving(member)}
                    >
                      <Trash2 size={15} /> Remove
                    </Button>
                  </div>
                ) : <span className="team-protected">{member.role === "owner" ? "Protected" : isSelf ? "Your account" : "View only"}</span>}
              </article>
            );
          })}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen} title="Add a team member" description="Add a registered FlowSync user to this workspace.">
        {addOpen ? <MemberForm roles={roles} onCancel={() => setAddOpen(false)} onSubmit={async (email, role) => { await onAdd(email, role); setAddOpen(false); }} /> : null}
      </Dialog>
      <Dialog
        open={Boolean(removing)}
        onOpenChange={(open) => { if (!open && pendingMemberId === null) setRemoving(null); }}
        title="Remove team member?"
        description={removing ? `Remove ${removing.user.name} from ${workspaceName}? Their access to this workspace will be removed.` : ""}
      >
        {removing ? (
          <div className="feature-form">
            {actionError ? <ErrorState>{actionError}</ErrorState> : null}
            <div className="dialog-actions">
              <Button type="button" variant="secondary" disabled={pendingMemberId !== null} onClick={() => setRemoving(null)}>Cancel</Button>
              <Button type="button" variant="danger" disabled={pendingMemberId !== null} onClick={() => void confirmRemove()}>
                {pendingMemberId === removing.memberId ? "Removing" : "Remove member"}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}
