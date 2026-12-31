import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { LogOut, Plus } from "lucide-react";
import { signOut } from "@/lib/backend";

export function RosterHeader() {
  const logout = useMutation({
    mutationFn: signOut,
    // A fresh page drops in-memory account data before someone else signs in.
    onSuccess: () => window.location.replace("/login"),
  });

  return (
    <header className="roster-header">
      <h1>Your Roster</h1>
      <Link to="/create" className="roster-create">
        <Plus size={17} aria-hidden />
        New Character
      </Link>
      <button
        type="button"
        className="roster-logout"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        <LogOut size={18} aria-hidden />
        <span>{logout.isPending ? "Signing out…" : "Sign out"}</span>
      </button>
      {logout.isError && (
        <p role="alert" className="basis-full text-sm text-danger">
          Couldn’t sign out. Please try again.
        </p>
      )}
    </header>
  );
}
