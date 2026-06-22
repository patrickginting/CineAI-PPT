import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  Building, Film, DollarSign, Percent, Plus, Trash2, Edit2, Play, 
  RefreshCw, Sliders, Upload, ToggleLeft, ToggleRight, Sparkles 
} from "lucide-react";
import Papa from "papaparse";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Movie, PricingModifier, DashboardStats } from "../types";
import { 
  fetchMovies, adminAddMovie, adminUpdateMovie, adminDeleteMovie, 
  adminBulkAddMovies, fetchAdminDashboard, fetchAdminModifiers, toggleAdminModifier 
} from "../api";

const EMPTY_MOVIE_FORM = {
  title: "",
  synopsis: "",
  genre: "Sci-Fi",
  release_year: 2026,
  duration_min: 120,
  rating: 8.0,
  poster_url: "",
  imdb_score: 8.0
};

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<"stats" | "movies" | "pricing" | "bulk">("stats");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [modifiers, setModifiers] = useState<PricingModifier[]>([]);
  
  const [movieForm, setMovieForm] = useState(EMPTY_MOVIE_FORM);
  const [editingMovieId, setEditingMovieId] = useState<string | null>(null);
  
  const [bulkMovies, setBulkMovies] = useState<any[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);

  // Load All data with useCallback
  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await fetchAdminDashboard();
      setStats(data);
    } catch (e) {
      console.error(e);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadMoviesList = useCallback(async () => {
    try {
      const data = await fetchMovies();
      setMovies(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadModifiers = useCallback(async () => {
    try {
      const data = await fetchAdminModifiers();
      setModifiers(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadMoviesList();
    loadModifiers();
  }, [loadStats, loadMoviesList, loadModifiers]);

  // Recharts Chart Dataset Memoization using useMemo
  const chartData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: "Active Movies", count: stats.total_movies, fill: "#8b5cf6" },
      { name: "Showtimes", count: stats.total_showtimes, fill: "#ec4899" },
      { name: "Total Bookings", count: stats.total_bookings, fill: "#06b6d4" }
    ];
  }, [stats]);

  // Movie CRUD Form Submission Handler
  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMovieId) {
        await adminUpdateMovie(editingMovieId, movieForm);
      } else {
        await adminAddMovie(movieForm);
      }
      setMovieForm(EMPTY_MOVIE_FORM);
      setEditingMovieId(null);
      loadMoviesList();
      loadStats();
    } catch (err: any) {
      alert(err.message || "Failed to save movie");
    }
  };

  const handleEditMovie = (m: Movie) => {
    setEditingMovieId(m.id);
    setMovieForm({
      title: m.title,
      synopsis: m.synopsis,
      genre: m.genre,
      release_year: m.release_year,
      duration_min: m.duration_min,
      rating: m.rating,
      poster_url: m.poster_url,
      imdb_score: m.imdb_score
    });
  };

  const handleDeleteMovie = async (id: string) => {
    if (!window.confirm("Warning: Deleting this movie will cancel and cascade delete all its connected showtimes! Proceed?")) return;
    try {
      await adminDeleteMovie(id);
      loadMoviesList();
      loadStats();
    } catch (err: any) {
      alert(err.message || "Failed to delete movie");
    }
  };

  // Toggle dynamic multiplier modifier status
  const handleToggleModifier = async (mod: PricingModifier) => {
    try {
      const nextStatus = !mod.is_active;
      await toggleAdminModifier(mod.id, nextStatus);
      setModifiers(prev => prev.map(m => m.id === mod.id ? { ...m, is_active: nextStatus } : m));
    } catch (e) {
      alert("Failed to update pricing modifier status.");
    }
  };

  // Papaparse CSV Loader Logic mapping IMDb/Kaggle columns intelligently
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBulkStatus("");
    setBulkError("");

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (result) => {
        try {
          const parsedRows = result.data.map((row: any) => {
            // Intelligent column header matching
            const title = String(row.title || row.Series_Title || row.Title || "Untitled Movie");
            const synopsis = String(row.synopsis || row.Overview || row.synopsis_text || "No description loaded.");
            const genre = String(row.genre || row.Genre || "Drama");
            const release_year = Number(row.release_year || row.Released_Year || row.Year || 2026);
            const duration_min = Number(row.duration_min || row.Runtime || row.Duration || 120);
            const rating = Number(row.rating || row.IMDB_Rating || row.imdb_score || 8.0);
            const poster_url = String(row.poster_url || row.Poster_Link || row.poster || "https://images.unsplash.com/photo-1547483238-f400e65ccd56?q=80&w=600&auto=format&fit=crop");
            const imdb_score = Number(row.imdb_score || row.IMDB_Rating || rating || 8.0);

            return { title, synopsis, genre, release_year, duration_min, rating, poster_url, imdb_score };
          });

          setBulkMovies(parsedRows);
          setBulkStatus(`Loaded ${parsedRows.length} potential movie listings from CSV. Review the preview list below and import.`);
        } catch (error) {
          setBulkError("Structured parse error. Check CSV column mappings.");
        }
      },
      error: () => {
        setBulkError("PapaParse failure reading file format.");
      }
    });
  };

  const handleBulkSubmit = async () => {
    if (bulkMovies.length === 0) return;
    setBulkLoading(true);
    setBulkStatus("");
    try {
      const insertedCount = await adminBulkAddMovies(bulkMovies);
      setBulkStatus(`Successfully imported ${insertedCount} films into CineAI theater records active list!`);
      setBulkMovies([]);
      loadMoviesList();
      loadStats();
    } catch (e: any) {
      setBulkError(e.message || "Import failure");
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className="bg-[#050510] text-gray-200 min-h-screen border-t border-white/5 p-4 sm:p-6 lg:p-8">
      
      {/* Header section admin */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between pb-6 border-b border-white/5 mb-8 gap-4">
        <div>
          <span className="text-xs text-violet-400 font-mono uppercase tracking-widest font-semibold flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" /> Administrative Node
          </span>
          <h1 className="text-3xl font-display font-extrabold text-white tracking-tight mt-1 flex items-center gap-2">
            CineAI Management Console
          </h1>
          <p className="text-xs text-gray-500 mt-1">Durable databases control center, dynamic pricing rules, and active movie logs</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => { loadStats(); loadMoviesList(); loadModifiers(); }}
            className="flex items-center gap-2 bg-slate-900 border border-white/5 hover:border-violet-500/20 text-xs px-3.5 py-2 rounded-xl text-gray-300 hover:text-white transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? "animate-spin" : ""}`} /> Reload Logs
          </button>
        </div>
      </div>

      {/* Tabs list container */}
      <div className="flex border-b border-white/5 mb-6 gap-1 overflow-x-auto pb-1.5">
        {[
          { key: "stats", label: "Analytics Overview", icon: Building },
          { key: "movies", label: "Movie Assets (CRUD)", icon: Film },
          { key: "pricing", label: "Dynamic Multpliers", icon: Sliders },
          { key: "bulk", label: "Bulk CSV Importer", icon: Upload }
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`
              flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer
              ${activeTab === tab.key 
                ? "bg-violet-600/20 border border-violet-500/30 text-violet-300" 
                : "border border-transparent text-gray-400 hover:text-white hover:bg-white/[0.02]"
              }
            `}
          >
            <tab.icon className="w-3.5 h-3.5" /> {tab.label}
          </button>
        ))}
      </div>

      {/* TAB CONTENT ANALYTICS */}
      {activeTab === "stats" && (
        <div className="space-y-6 animate-fade-in">
          
          {/* AI Predictor alerts drawer using server Gemini predictions */}
          {stats?.predicted_full_slot && (
            <div className="bg-gradient-to-r from-violet-950/40 to-slate-950 border border-violet-500/30 rounded-2xl p-4.5 flex gap-3.5 items-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/10 rounded-full blur-2xl font-semibold" />
              <div className="w-10 h-10 rounded-xl bg-violet-600/20 border border-violet-500/20 flex items-center justify-center text-violet-400">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] text-violet-400 font-mono uppercase tracking-widest font-semibold flex items-center gap-1">
                  Gemini Predictive Load Intelligence
                </span>
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mt-1.5">Showcase Peak Prediction</h4>
                <p className="text-sm font-semibold text-white mt-1 select-all">{stats.predicted_full_slot}</p>
                <p className="text-[10px] text-gray-400 mt-0.5 mt-1.5">Predictive occupancy computed from relative film scores and booking load factors.</p>
              </div>
            </div>
          )}

          {/* Metric Bento-Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-5 hover:border-violet-500/10 transition">
              <div className="flex justify-between items-start text-gray-500 mb-3">
                <span className="text-xs uppercase font-mono font-bold">Total Movies Loaded</span>
                <Film className="w-4 h-4 text-violet-400" />
              </div>
              <div className="text-3xl font-display font-black text-white">{stats?.total_movies || 0}</div>
              <p className="text-[10px] text-gray-500 mt-1">Durable database entries</p>
            </div>

            <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-5 hover:border-fuchsia-500/10 transition">
              <div className="flex justify-between items-start text-gray-500 mb-3">
                <span className="text-xs uppercase font-mono font-bold">Total Showtimes</span>
                <Play className="w-4 h-4 text-fuchsia-400" />
              </div>
              <div className="text-3xl font-display font-black text-white">{stats?.total_showtimes || 0}</div>
              <p className="text-[10px] text-gray-500 mt-1">Generated matching timeslots</p>
            </div>

            <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-5 hover:border-cyan-500/10 transition">
              <div className="flex justify-between items-start text-gray-500 mb-3">
                <span className="text-xs uppercase font-mono font-bold">Occupancy Rate</span>
                <Percent className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-3xl font-display font-black text-white">
                {stats?.occupancy_rate ? `${stats.occupancy_rate.toFixed(1)}%` : "0%"}
              </div>
              <p className="text-[10px] text-gray-500 mt-1">Seats reserved / capacity limits</p>
            </div>

            <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-5 hover:border-emerald-500/10 transition">
              <div className="flex justify-between items-start text-gray-500 mb-3">
                <span className="text-xs uppercase font-mono font-bold">Total Revenue (IDR)</span>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-display font-black text-emerald-400 mt-1">
                Rp {stats?.revenue_today ? stats.revenue_today.toLocaleString("id-ID") : "0"}
              </div>
              <p className="text-[10px] text-gray-500 mt-1">Current dynamic book receipts summed</p>
            </div>
          </div>

          {/* Graphical Analytics Chart */}
          <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-6">
            <h3 className="text-xs uppercase font-mono font-bold text-gray-400 mb-4 tracking-wider">Metrics Comparison Layout</h3>
            <div className="h-64 mt-4 w-full">
              {stats ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} />
                    <YAxis stroke="#6b7280" fontSize={11} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ background: "#090913", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "12px", color: "#e2e8f0", fontSize: "12px" }}
                      cursor={{ fill: "rgba(255,255,255,0.02)" }}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-gray-500">No chart data generated yet.</div>
              )}
            </div>
            <div className="text-xs text-gray-400 mt-4 bg-slate-950 border border-white/5 rounded-xl p-3.5">
              <span>Overall Most Booked Title currently: </span>
              <strong className="text-white ml-1 font-semibold">{stats?.most_booked_movie || "N/A"}</strong>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT FILM CRUD */}
      {activeTab === "movies" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          
          {/* CRUD Form Column */}
          <div className="lg:col-span-1 bg-slate-950/60 border border-white/5 rounded-2xl p-5 h-fit">
            <h3 className="font-display font-extrabold text-sm text-white mb-4 uppercase tracking-wider flex items-center gap-2">
              <Plus className="w-4 h-4 text-violet-400" /> {editingMovieId ? "Edit Film Listing" : "Add Film Listing"}
            </h3>

            <form onSubmit={handleSaveMovie} className="space-y-4">
              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">Movie Title</label>
                <input
                  type="text" required
                  placeholder="e.g. Interstellar"
                  value={movieForm.title}
                  onChange={(e) => setMovieForm(p => ({ ...p, title: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
                />
              </div>

              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">Genre Category</label>
                <input
                  type="text" required
                  placeholder="e.g. Sci-Fi / Drama"
                  value={movieForm.genre}
                  onChange={(e) => setMovieForm(p => ({ ...p, genre: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">Release Year</label>
                  <input
                    type="number" required
                    value={movieForm.release_year}
                    onChange={(e) => setMovieForm(p => ({ ...p, release_year: Number(e.target.value) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">Duration (min)</label>
                  <input
                    type="number" required
                    value={movieForm.duration_min}
                    onChange={(e) => setMovieForm(p => ({ ...p, duration_min: Number(e.target.value) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">IMDb Score</label>
                <input
                  type="number" required step="0.1" max="10"
                  value={movieForm.imdb_score}
                  onChange={(e) => setMovieForm(p => ({ ...p, imdb_score: Number(e.target.value), rating: Number(e.target.value) }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 focus:outline-none focus:border-violet-500/50"
                />
              </div>

              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">Poster Image URL (Unsplash/Direct)</label>
                <input
                  type="text" required
                  placeholder="Paste URL..."
                  value={movieForm.poster_url}
                  onChange={(e) => setMovieForm(p => ({ ...p, poster_url: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
                />
              </div>

              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider mb-1">Synopsis / Storyline</label>
                <textarea
                  required rows={3}
                  value={movieForm.synopsis}
                  onChange={(e) => setMovieForm(p => ({ ...p, synopsis: e.target.value }))}
                  placeholder="Plot summary..."
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-violet-500/50 resize-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  id="save-movie-btn"
                  className="flex-1 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-bold text-xs py-2.5 rounded-xl hover:opacity-90 cursor-pointer"
                >
                  {editingMovieId ? "Update Asset" : "Register Film"}
                </button>
                {editingMovieId && (
                  <button
                    type="button"
                    onClick={() => { setEditingMovieId(null); setMovieForm(EMPTY_MOVIE_FORM); }}
                    className="border border-white/5 text-gray-400 px-3 py-2.5 rounded-xl text-xs hover:text-white"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Film Rows Listing Column */}
          <div className="lg:col-span-2 space-y-3.5 max-h-[580px] overflow-y-auto pr-1">
            <h3 className="font-display font-extrabold text-sm text-zinc-400 mb-2 uppercase tracking-wider">Loaded Catalog</h3>
            {movies.map((m) => (
              <div
                key={m.id}
                className="flex gap-4 p-4 bg-slate-950/40 border border-white/5 rounded-2xl hover:border-violet-500/10 transition"
              >
                <img
                  src={m.poster_url}
                  alt={m.title}
                  className="w-14 h-20 object-cover rounded-xl flex-shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <h4 className="font-display font-bold text-sm text-white truncate">{m.title}</h4>
                    <p className="text-[11px] text-zinc-500 truncate mt-0.5">{m.genre} · {m.release_year} · {m.duration_min} min</p>
                    <p className="text-[10px] text-zinc-400 line-clamp-2 mt-1 leading-relaxed">{m.synopsis}</p>
                  </div>

                  <div className="flex items-center justify-between text-xs mt-2 pt-1 border-t border-white/5">
                    <span className="text-amber-400 font-bold">★ {m.imdb_score} IMDb</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEditMovie(m)}
                        className="text-[10px] text-violet-400 hover:text-violet-300 font-bold flex items-center gap-1 cursor-pointer"
                        title="Edit Film Card info"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        onClick={() => handleDeleteMovie(m.id)}
                        className="text-[10px] text-red-400 hover:text-red-300 font-bold flex items-center gap-1 cursor-pointer"
                        title="Delete film & connected showtimes"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT MULTIPLIERS */}
      {activeTab === "pricing" && (
        <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-6 space-y-6 animate-fade-in">
          <div>
            <h3 className="font-display font-extrabold text-white mb-1 uppercase tracking-wider">Dynamically Configured Pricing Multipliers</h3>
            <p className="text-xs text-gray-500">Modifiers are applied directly in sequence on checkouts. Switch toggles to activate/deactivate instantaneously.</p>
          </div>

          <div className="grid gap-4">
            {modifiers.map((mod) => (
              <div
                key={mod.id}
                className="flex items-center justify-between p-5 bg-slate-950/80 border border-white/5 rounded-2xl hover:border-violet-500/10 transition"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-violet-600/15 border border-violet-500/15 rounded-xl flex items-center justify-center text-violet-400">
                    <Sliders className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">{mod.label}</h4>
                    <span className="text-[11px] text-zinc-500 font-mono mt-0.5 inline-block">CATEGORY: {mod.modifier_type.toUpperCase()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {/* Multiplier tag */}
                  <span className="text-xs font-mono font-black text-violet-300 bg-violet-500/10 px-3 py-1.5 rounded-xl border border-violet-500/20">
                    {mod.multiplier === 1.15 ? "Center zone multiplier" : ""} ×{mod.multiplier.toFixed(2)}
                  </span>

                  {/* Toggle */}
                  <button
                    onClick={() => handleToggleModifier(mod)}
                    className="hover:scale-105 transition-transform cursor-pointer"
                    id={`toggle-${mod.id}`}
                    title={`Toggle ${mod.label}`}
                  >
                    {mod.is_active ? (
                      <ToggleRight className="w-10 h-10 text-violet-400" />
                    ) : (
                      <ToggleLeft className="w-10 h-10 text-zinc-600" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT BULK IMPORTER */}
      {activeTab === "bulk" && (
        <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-6 space-y-6 animate-fade-in">
          <div>
            <h3 className="font-display font-extrabold text-white mb-1 uppercase tracking-wider">Kaggle & IMDb Database CSV Bulk Importer</h3>
            <p className="text-xs text-gray-500">Supports complete drag-and-drop or upload. Maximized file parsing structure reads headers like title/Series_Title, overview/synopsis, genre, duration mapping up to 5,000 entries.</p>
          </div>

          <div className="bg-slate-950/80 border-2 border-dashed border-zinc-800 rounded-3xl p-8 hover:border-violet-500/20 transition text-center relative">
            <input
              type="file" required accept=".csv"
              onChange={handleCSVUpload}
              id="csv-file-picker"
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            
            <Upload className="w-10 h-10 mx-auto text-zinc-600 mb-3" />
            <h4 className="text-sm font-bold text-gray-300">Choose CSV data spreadsheets</h4>
            <p className="text-xs text-zinc-500 mt-1">Select and load standard catalog file (supports up to 5,000 rows limit)</p>
          </div>

          {bulkStatus && (
            <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs font-medium">
              {bulkStatus}
            </div>
          )}

          {bulkError && (
            <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl text-red-400 text-xs font-medium">
              {bulkError}
            </div>
          )}

          {bulkMovies.length > 0 && (
            <div className="space-y-4">
              <h5 className="text-xs font-display font-extrabold uppercase text-gray-400">Spreadsheet Parsing Preview (Showing top 5 entries)</h5>
              <div className="overflow-x-auto border border-white/5 rounded-xl">
                <table className="w-full text-xs text-zinc-300 text-left bg-slate-950/60">
                  <thead>
                    <tr className="bg-white/[0.02] border-b border-white/5 text-gray-500 font-mono">
                      <th className="p-3">Title</th>
                      <th className="p-3">Genre</th>
                      <th className="p-3">Year</th>
                      <th className="p-3">Runtime</th>
                      <th className="p-3">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkMovies.slice(0, 5).map((row, i) => (
                      <tr key={i} className="border-b border-white/5">
                        <td className="p-3 font-semibold text-white">{row.title}</td>
                        <td className="p-3">{row.genre}</td>
                        <td className="p-3">{row.release_year}</td>
                        <td className="p-3">{row.duration_min} min</td>
                        <td className="p-3 text-amber-400">★ {row.imdb_score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                onClick={handleBulkSubmit}
                disabled={bulkLoading}
                className="w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-bold text-xs py-3 rounded-xl hover:opacity-90 transition active:scale-[0.99] flex items-center justify-center gap-1 cursor-pointer"
              >
                {bulkLoading ? "Running mass batch uploads..." : `Approve & Batch Upload ${bulkMovies.length} movie(s)`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
