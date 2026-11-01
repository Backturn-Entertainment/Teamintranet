import { Radio } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import type { OnlineMember } from "../../lib/types";

export function OnlineMembers({ members }: { members: OnlineMember[] }) {
  if (members.length === 0) {
    return <p className="muted-text">Gerade ist niemand als online markiert.</p>;
  }
  return (
    <ul className="online-list">
      {members.map((member) => (
        <li key={member.id}>
          <Avatar name={member.displayName} src={member.avatar} size="sm" ringColor={member.roleColor} />
          <div>
            <strong>{member.displayName}</strong>
            <span style={{ color: member.roleColor }}>{member.roleName}</span>
          </div>
          <Radio size={13} className="online-pulse" aria-label="Online" />
        </li>
      ))}
    </ul>
  );
}
