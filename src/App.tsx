import React, { useState, useEffect } from "react";
import CustomerKiosk from "./customerpage/CustomerKiosk";
import AdminConsole from "./adminpage/AdminConsole";

export default function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };

    // Listen for direct back/forward buttons or push/replace state triggers
    window.addEventListener("popstate", handleLocationChange);
    return () => {
      window.removeEventListener("popstate", handleLocationChange);
    };
  }, []);

  const isAdminRoute = currentPath.startsWith("/admin");

  return (
    <div className="min-h-screen bg-[#050510] text-gray-100 flex flex-col font-sans selection:bg-violet-600/30">
      {isAdminRoute ? (
        /* MURNI HALAMAN ADMIN */
        <main className="flex-1 relative z-10 flex flex-col overflow-hidden">
          <AdminConsole />
        </main>
      ) : (
        /* MURNI HALAMAN CUSTOMER */
        <>
          {/* Header Customer - Bersih tanpa tombol switch */}
          <header className="relative z-20 shrink-0 border-b border-white/5 bg-slate-950/70 backdrop-blur-xl px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 via-fuchsia-600 to-pink-600 flex items-center justify-center font-black text-sm text-white shadow-lg shadow-violet-500/20">
                CA
              </div>
              <div>
                <span className="text-sm font-display font-black tracking-[0.2em] text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400">
                  CINEAI
                </span>
                <p className="text-[10px] text-gray-500 font-mono tracking-wider">Premium Experience Node</p>
              </div>
            </div>
          </header>

          <main className="flex-1 relative z-10 flex flex-col overflow-hidden">
            <CustomerKiosk />
          </main>
        </>
      )}
    </div>
  );
}
