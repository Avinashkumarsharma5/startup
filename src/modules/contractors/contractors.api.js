import { requireSupabase } from "../../lib/supabase";
import { getCurrentUser } from "../../lib/supabaseAuth";

export async function createContractorTeam({ name, description, teamType, capacity }) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Sign in to manage contractor teams.");
  const { data, error } = await requireSupabase()
    .from("contractor_teams")
    .insert({ owner_id: user.id, name: name.trim(), description: description?.trim() || null, team_type: teamType, capacity: Number(capacity) })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function inviteContractorMember(teamId, memberId, skills = [], role = "MEMBER") {
  const user = await getCurrentUser();
  if (!user) throw new Error("Sign in to invite team members.");
  const { data, error } = await requireSupabase()
    .from("contractor_team_members")
    .insert({ team_id: teamId, member_id: memberId, invited_by: user.id, skills, role, status: "INVITED" })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function respondContractorTeamInvitation(membershipId, accept) {
  const { data, error } = await requireSupabase()
    .rpc("respond_contractor_team_invitation", { p_membership_id: membershipId, p_accept: Boolean(accept) });
  if (error) throw error;
  return data;
}
