import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { requireSupabase } from "../lib/supabase";
import { getCurrentUser } from "../lib/supabaseAuth";
import { createContractorTeam, inviteContractorMember } from "../modules/contractors/contractors.api";
import { validateContractorTeam } from "../modules/contractors/contractors.validation";

export default function ContractorDashboard() {
  const [teams, setTeams] = useState([]);
  const [teamForm, setTeamForm] = useState({ name: "", description: "", teamType: "SMALL_TEAM", capacity: "2" });
  const [inviteForm, setInviteForm] = useState({ teamId: "", memberId: "", skills: "", role: "MEMBER" });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const user = await getCurrentUser();
      if (!user) return;
      const { data, error } = await requireSupabase().from("contractor_teams").select("id,name,description,team_type,capacity,status").eq("owner_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      setTeams(data || []);
    } catch (error) {
      toast.error(error.message || "Contractor teams could not be loaded.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const submitTeam = async (event) => {
    event.preventDefault();
    const errorMessage = validateContractorTeam(teamForm);
    if (errorMessage) return toast.error(errorMessage);
    try {
      await createContractorTeam(teamForm);
      setTeamForm({ name: "", description: "", teamType: "SMALL_TEAM", capacity: "2" });
      toast.success("Contractor team created.");
      await load();
    } catch (error) {
      toast.error(error.message || "Team could not be created.");
    }
  };

  const submitInvite = async (event) => {
    event.preventDefault();
    if (!inviteForm.teamId || !inviteForm.memberId) return toast.error("Select a team and enter a member account ID.");
    try {
      await inviteContractorMember(inviteForm.teamId, inviteForm.memberId, inviteForm.skills.split(",").map((value) => value.trim()).filter(Boolean), inviteForm.role);
      setInviteForm({ teamId: "", memberId: "", skills: "", role: "MEMBER" });
      toast.success("Invitation sent.");
    } catch (error) {
      toast.error(error.message || "Invitation could not be sent.");
    }
  };

  return (
    <main className="min-h-screen bg-[#FFF2F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Contractor operations</p>
        <h1 className="mt-2 text-3xl font-bold text-[#171717]">Teams</h1>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <form onSubmit={submitTeam} className="rounded-2xl border border-orange-100 bg-white p-5">
            <h2 className="font-bold">Create team</h2>
            <div className="mt-4 grid gap-3">
              <input required value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="Team name" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              <textarea value={teamForm.description} onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })} placeholder="Description" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              <select value={teamForm.teamType} onChange={(e) => setTeamForm({ ...teamForm, teamType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5">{["INDIVIDUAL_CONTRACTOR","SMALL_TEAM","LARGE_TEAM","LABOUR_SUPPLIER","CONSTRUCTION_CONTRACTOR"].map((value) => <option key={value}>{value}</option>)}</select>
              <input type="number" min="1" max="500" value={teamForm.capacity} onChange={(e) => setTeamForm({ ...teamForm, capacity: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5" />
              <button type="submit" className="rounded-xl bg-[#171717] px-4 py-3 font-bold text-white">Create team</button>
            </div>
          </form>
          <form onSubmit={submitInvite} className="rounded-2xl border border-orange-100 bg-white p-5">
            <h2 className="font-bold">Invite accepted member</h2>
            <p className="mt-1 text-xs text-slate-500">The recipient must accept the invitation before activation.</p>
            <div className="mt-4 grid gap-3">
              <select required value={inviteForm.teamId} onChange={(e) => setInviteForm({ ...inviteForm, teamId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5"><option value="">Select team</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select>
              <input required value={inviteForm.memberId} onChange={(e) => setInviteForm({ ...inviteForm, memberId: e.target.value })} placeholder="Worker profile/user UUID" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              <input value={inviteForm.skills} onChange={(e) => setInviteForm({ ...inviteForm, skills: e.target.value })} placeholder="Skills, comma separated" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              <select value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5"><option>MEMBER</option><option>LEADER</option></select>
              <button type="submit" className="rounded-xl border border-[#171717] px-4 py-3 font-bold text-[#171717]">Send invitation</button>
            </div>
          </form>
        </div>
        <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
          <h2 className="font-bold">Your teams</h2>
          {loading ? <p className="mt-3 text-sm text-slate-500">Loading teams...</p> : teams.length === 0 ? <p className="mt-3 text-sm text-slate-500">No teams created.</p> : <div className="mt-3 grid gap-3 sm:grid-cols-2">{teams.map((team) => <article key={team.id} className="rounded-xl border border-slate-100 p-4"><h3 className="font-bold text-slate-800">{team.name}</h3><p className="mt-1 text-xs text-slate-500">{team.team_type} · Capacity {team.capacity} · {team.status}</p>{team.description && <p className="mt-2 text-sm text-slate-600">{team.description}</p>}</article>)}</div>}
        </section>
      </div>
    </main>
  );
}
