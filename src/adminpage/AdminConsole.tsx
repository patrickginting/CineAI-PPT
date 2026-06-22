import React, { useState } from "react";
import { LogOut, Clapperboard } from "lucide-react";
import { adminLogin, adminRegister } from "../api";
import AdminDashboard from "./AdminDashboard";

export default function AdminConsole() {
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => {
    return !!localStorage.getItem("cineai_session_token");
  });
  
  const [adminMail, setAdminMail] = useState("admin@cineai.com");
  const [adminPass, setAdminPass] = useState("admin");
  const [adminRegName, setAdminRegName] = useState("");
  const [adminRegMail, setAdminRegMail] = useState("");
  const [adminRegPass, setAdminRegPass] = useState("");
  const [authView, setAuthView] = useState<"login" | "register">("login");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const data = await adminLogin(adminMail, adminPass);
      localStorage.setItem("cineai_session_token", data.token);
      localStorage.setItem("cineai_admin_name", data.full_name);
      setIsAdminLoggedIn(true);
    } catch (err: any) {
      setAuthError(err.message || "Invalid credentials.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      await adminRegister(adminRegMail, adminRegPass, adminRegName);
      setAuthView("login");
      setAdminMail(adminRegMail);
      setAdminPass(adminRegPass);
      setAuthError("Registration successful. Please login now.");
    } catch (err: any) {
      setAuthError(err.message || "Registration failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = () => {
    localStorage.removeItem("cineai_session_token");
    localStorage.removeItem("cineai_admin_name");
    setIsAdminLoggedIn(false);
  };

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      {isAdminLoggedIn ? (
        /* Administrative dashboard is active and authenticated */
        <div className="flex-1 flex flex-col justify-between">
          <div className="shrink-0 bg-slate-950 border-b border-white/5 px-6 py-2.5 flex justify-between items-center text-xs text-gray-400">
            <span>Welcome back, <strong className="text-white ml-1 font-semibold">{localStorage.getItem("cineai_admin_name") || "Admin"}</strong></span>
            <button
              onClick={handleAdminLogout}
              className="flex items-center gap-1.5 hover:text-red-400 transition cursor-pointer font-bold"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>

          <AdminDashboard />
        </div>
      ) : (
        /* Authentication Walls login or register */
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 min-h-[500px]">
          <div className="w-full max-w-md bg-slate-950/80 border border-white/5 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            
            <div className="absolute top-0 right-0 w-32 h-32 bg-violet-600/10 rounded-full blur-2xl pointers-event-none animate-pulse" />
            
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 to-fuchsia-600 flex items-center justify-center mx-auto text-white shadow-md shadow-violet-500/20 mb-3">
                <Clapperboard className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-display font-extrabold text-white">Administrative Portal</h2>
              <p className="text-xs text-gray-500 mt-1">Unlock databases, manage movies, bulk uploads, and modifiers</p>
            </div>

            {/* Auth View Render */}
            {authView === "login" ? (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Mail Address</label>
                  <input
                    type="email" required
                    value={adminMail}
                    onChange={(e) => setAdminMail(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 focus:outline-none focus:border-violet-500/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Access PIN</label>
                  <input
                    type="password" required
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 focus:outline-none focus:border-violet-500/30"
                  />
                </div>

                {authError && (
                  <p className={`text-[11px] font-medium p-2.5 rounded-lg border text-center ${authError.includes("successful") ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" : "bg-red-500/5 border-red-500/20 text-red-400"}`}>
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  id="login-btn"
                  className="w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-bold text-xs py-3 rounded-xl hover:opacity-90 transition cursor-pointer"
                >
                  {authLoading ? "Decrypting administrative database..." : "Authenticate Access"}
                </button>

                <p className="text-center text-xs text-zinc-500 mt-4">
                  Don't have administrative node?{" "}
                  <button
                    type="button"
                    onClick={() => { setAuthView("register"); setAuthError(""); }}
                    className="text-violet-400 hover:underline font-bold"
                  >
                    Register administrative node
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleAdminRegister} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Full Name</label>
                  <input
                    type="text" required
                    value={adminRegName}
                    onChange={(e) => setAdminRegName(e.target.value)}
                    placeholder="e.g. CineAI Operator"
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 focus:outline-none focus:border-violet-500/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Administrative Mail</label>
                  <input
                    type="email" required
                    value={adminRegMail}
                    onChange={(e) => setAdminRegMail(e.target.value)}
                    placeholder="admin@cineai.com"
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-300 focus:outline-none focus:border-violet-500/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Durable Passcode</label>
                  <input
                    type="password" required
                    value={adminRegPass}
                    onChange={(e) => setAdminRegPass(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-300 focus:outline-none focus:border-violet-500/30"
                  />
                </div>

                {authError && (
                  <p className="text-[11px] bg-red-500/5 border border-red-500/10 text-red-400 p-2 text-center rounded-xl font-medium">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-bold text-xs py-3 rounded-xl hover:opacity-90 transition cursor-pointer"
                >
                  {authLoading ? "Deploying administrative crypt..." : "Register administration Profile"}
                </button>

                <p className="text-center text-xs text-zinc-500 mt-4">
                  Already registered operator?{" "}
                  <button
                    type="button"
                    onClick={() => { setAuthView("login"); setAuthError(""); }}
                    className="text-violet-400 hover:underline font-bold"
                  >
                    Login node
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
