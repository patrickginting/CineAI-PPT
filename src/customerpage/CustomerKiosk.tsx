import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Loader2, ArrowLeft, PlayCircle, Sparkles, Mic, ArrowRight } from "lucide-react";
import { Movie, Showtime, ShowtimeSeat } from "../types";
import { fetchMovies, fetchShowtimes, fetchSeatMap, fetchSmartSeatMatches } from "../api";
import AIAssistant from "../components/AIAssistant";
import SeatMap from "../components/SeatMap";
import CheckoutPopup from "../components/CheckoutPopup";

export default function CustomerKiosk() {
  const [moviesList, setMoviesList] = useState<Movie[]>([]);
  const [moviesLoading, setMoviesLoading] = useState(false);
  const [activeCarouselIdx, setActiveCarouselIdx] = useState(0);

  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [showtimes, setShowtimes] = useState<Showtime[]>([]);
  const [showtimesLoading, setShowtimesLoading] = useState(false);
  const [selectedShowtime, setSelectedShowtime] = useState<Showtime | null>(null);
  
  const [seatsList, setSeatsList] = useState<ShowtimeSeat[]>([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [selectedSeatKeys, setSelectedSeatKeys] = useState<string[]>([]); // ["D_5", "E_6"]
  
  const [displayCheckout, setDisplayCheckout] = useState(false);

  // New AI Smart Seating & Booking States
  const [seatMatcherLoading, setSeatMatcherLoading] = useState(false);
  const [aiMatcherExplanation, setAiMatcherExplanation] = useState("");
  const [matcherPreferenceText, setMatcherPreferenceText] = useState("");
  const [matcherSeatsCount, setMatcherSeatsCount] = useState(2);
  const [isListeningMatcher, setIsListeningMatcher] = useState(false);
  const [isVoiceGuidedRunning, setIsVoiceGuidedRunning] = useState(false);

  // Trigger Seat Matcher API and auto-select in UI
  const handleTriggerSeatMatcher = async (seatsNum: number, preferenceStr: string) => {
    if (!selectedShowtime) return;
    setSeatMatcherLoading(true);
    setAiMatcherExplanation("");
    try {
      const matchResult = await fetchSmartSeatMatches(selectedShowtime.id, seatsNum, preferenceStr);
      setSelectedSeatKeys(matchResult.matched_seats || []);
      setAiMatcherExplanation(matchResult.explanation);
    } catch (err: any) {
      console.error(err);
      setAiMatcherExplanation("Gagal memanggil asisten pemilihan kursi. Silakan pilih manual.");
    } finally {
      setSeatMatcherLoading(false);
    }
  };

  const startSpeechRecognitionForMatcher = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Browser Anda belum mendukung Speech Recognition, atau diblokir izinnya oleh iframe. Silakan ketik kriteria kursi!");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "id-ID";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListeningMatcher(true);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech Recognition Matcher Error", event);
      setIsListeningMatcher(false);
    };

    recognition.onend = () => {
      setIsListeningMatcher(false);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setMatcherPreferenceText(transcript);
      handleTriggerSeatMatcher(matcherSeatsCount, transcript);
    };

    recognition.start();
  };

  // Handle automated voice guided booking navigations
  const handleVoiceBookingAction = async (parsedData: {
    matched_movie_id: string | null;
    matched_showtime_id: string | null;
    num_seats: number;
    seat_preference: string;
    navigation_message: string;
  }) => {
    if (!parsedData.matched_movie_id) return;
    setIsVoiceGuidedRunning(true);

    const targetMovie = moviesList.find(m => m.id === parsedData.matched_movie_id);
    if (targetMovie) {
      setSelectedMovie(targetMovie);
      setSelectedShowtime(null);
      setSeatsList([]);
      setSelectedSeatKeys([]);
      
      setShowtimesLoading(true);
      try {
        const list = await fetchShowtimes(targetMovie.id);
        setShowtimes(list);

        let activeSt = list[0];
        if (parsedData.matched_showtime_id) {
          const match = list.find(s => s.id === parsedData.matched_showtime_id);
          if (match) activeSt = match;
        }

        if (activeSt) {
          setSelectedShowtime(activeSt);
          setSeatsLoading(true);
          const seatLayout = await fetchSeatMap(activeSt.id);
          setSeatsList(seatLayout);

          // Auto trigger seat matcher!
          const tickets = parsedData.num_seats || 1;
          const pref = parsedData.seat_preference || "any";
          setMatcherSeatsCount(tickets);
          setMatcherPreferenceText(pref);
          
          setSeatMatcherLoading(true);
          setAiMatcherExplanation("");
          try {
            const matchResult = await fetchSmartSeatMatches(activeSt.id, tickets, pref);
            setSelectedSeatKeys(matchResult.matched_seats || []);
            setAiMatcherExplanation(matchResult.explanation);
          } catch (smErr) {
            console.error(smErr);
          } finally {
            setSeatMatcherLoading(false);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setShowtimesLoading(false);
        setSeatsLoading(false);
        setIsVoiceGuidedRunning(false);
      }
    }
  };

  const loadInitialMovies = useCallback(async () => {
    setMoviesLoading(true);
    try {
      const data = await fetchMovies();
      setMoviesList(data);
    } catch (e) {
      console.error(e);
    } finally {
      setMoviesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialMovies();
  }, [loadInitialMovies]);

  // Handle active film selection -> trigger showtime loading
  const handleSelectMovie = async (m: Movie) => {
    setSelectedMovie(m);
    setSelectedShowtime(null);
    setSeatsList([]);
    setSelectedSeatKeys([]);
    setShowtimesLoading(true);
    try {
      const list = await fetchShowtimes(m.id);
      setShowtimes(list);

      // Auto-select first showtime if available to populate interactive map smoothly
      if (list.length > 0) {
        handleSelectShowtime(list[0]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setShowtimesLoading(false);
    }
  };

  // Handle active timeslot selection -> trigger seat layout loading
  const handleSelectShowtime = async (st: Showtime) => {
    setSelectedShowtime(st);
    setSelectedSeatKeys([]);
    setSeatsLoading(true);
    try {
      const seatLayout = await fetchSeatMap(st.id);
      setSeatsList(seatLayout);
    } catch (e) {
      console.error(e);
    } finally {
      setSeatsLoading(false);
    }
  };

  // Toggle seat choice
  const handleToggleSeat = useCallback((seatCode: string) => {
    setSelectedSeatKeys((prev) => {
      const exists = prev.includes(seatCode);
      if (exists) {
        return prev.filter(k => k !== seatCode);
      } else {
        return [...prev, seatCode];
      }
    });
  }, []);

  // Back to carousel
  const handleResetBookingMode = () => {
    setSelectedMovie(null);
    setSelectedShowtime(null);
    setSeatsList([]);
    setSelectedSeatKeys([]);
    loadInitialMovies(); // reload catalogs in case of deletions or inclusions
  };

  // Penerapan USENMEMO: Menghitung perkiraan harga tiket dinamis secara real-time berdasarkan pilihan kursi
  const estimatedTicketCost = useMemo(() => {
    return selectedSeatKeys.reduce((acc, key) => {
      // Baris premium (VIP) memiliki harga dasar berbeda
      const isPremium = key.startsWith("A") || key.startsWith("B") || key.startsWith("C");
      const price = isPremium ? 75000 : 50000; // IDR pricing
      return acc + price;
    }, 0);
  }, [selectedSeatKeys]);

  const currentCarouselMovie = moviesList[activeCarouselIdx];

  return (
    <div className="flex-1 flex flex-col justify-between overflow-y-auto relative">
      {/* ─── DYNAMIC BLUR BACKDROP POSTER HIGHLIGHT ─────────────────────────────── */}
      {!selectedMovie && currentCarouselMovie && (
        <div 
          className="absolute inset-0 h-[80vh] bg-cover bg-center opacity-10 blur-3xl scale-105 pointer-events-none transition-all duration-1000"
          style={{ backgroundImage: `url(${currentCarouselMovie.poster_url})` }}
        />
      )}

      {!selectedMovie ? (
        /* Carousel with list of Movies */
        <div className="relative z-10 p-4 sm:p-6 lg:p-8 space-y-10 max-w-7xl mx-auto w-full">
          
          {moviesLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-500 text-xs gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
              <span>Loading premium cinema catalog...</span>
            </div>
          ) : moviesList.length > 0 ? (
            <>
              {/* Big Showcase Hero Slider */}
              {currentCarouselMovie && (
                <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12 min-h-[480px]">
                  
                  {/* Film specifications */}
                  <div className="flex-1 space-y-5 text-center lg:text-left">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-violet-600/20 border border-violet-500/20 text-violet-300 rounded-full text-[10px] font-mono uppercase tracking-widest font-bold">
                      🎬 NOW SHOWING
                    </div>

                    <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-extrabold text-white tracking-tight leading-none animate-fade-in">
                      {currentCarouselMovie.title}
                    </h1>

                    <div className="flex flex-wrap justify-center lg:justify-start items-center gap-4 text-xs font-medium text-gray-400">
                      <span className="text-amber-400 font-bold flex items-center gap-1 bg-amber-400/5 px-2.5 py-1 border border-amber-400/10 rounded-lg">
                        ★ {currentCarouselMovie.imdb_score} IMDb
                      </span>
                      <span className="bg-white/5 border border-white/5 px-2.5 py-1 rounded-lg">
                        {currentCarouselMovie.genre}
                      </span>
                      <span>{currentCarouselMovie.release_year}</span>
                      <span>{currentCarouselMovie.duration_min} min</span>
                    </div>

                    <p className="text-sm text-gray-300 leading-relaxed max-w-xl">
                      {currentCarouselMovie.synopsis}
                    </p>

                    <div className="pt-2">
                      <button
                        onClick={() => handleSelectMovie(currentCarouselMovie)}
                        id="hero-book-btn"
                        className="px-8 py-3.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-xl shadow-fuchsia-600/20 cursor-pointer"
                      >
                        Book Tickets Now
                      </button>
                    </div>
                  </div>

                  {/* Large poster graphics container */}
                  <div className="w-[280px] sm:w-[320px] aspect-[2/3] relative rounded-3xl overflow-hidden border border-white/15 shadow-2xl shrink-0 group">
                    <img
                      src={currentCarouselMovie.poster_url}
                      alt={currentCarouselMovie.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-60" />
                  </div>
                </div>
              )}

              {/* AI Cinema search assistant */}
              <AIAssistant onSelectMovie={handleSelectMovie} onVoiceBooking={handleVoiceBookingAction} />

              {/* Grid shelf list carousel trigger thumbs */}
              <div className="space-y-4">
                <h3 className="font-display font-extrabold text-sm text-zinc-400 uppercase tracking-wider">Available Movie Catalog</h3>
                
                <div className="flex gap-4 overflow-x-auto pb-4 cursor-pointer">
                  {moviesList.map((m, idx) => (
                    <div
                      key={m.id}
                      onClick={() => {
                        setActiveCarouselIdx(idx);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`
                        flex-shrink-0 w-36 rounded-2xl overflow-hidden border transition-all duration-300
                        ${idx === activeCarouselIdx 
                          ? "border-violet-500 shadow-md shadow-violet-600/10 scale-105" 
                          : "border-white/5 opacity-50 hover:opacity-85 hover:border-white/10"
                        }
                      `}
                    >
                      <img src={m.poster_url} alt={m.title} className="w-full h-48 object-cover" />
                      <div className="p-2.5 bg-slate-950/80">
                        <h4 className="text-[11px] font-bold text-white truncate">{m.title}</h4>
                        <p className="text-[9px] text-gray-500 truncate mt-0.5">{m.genre}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-20 text-gray-500 text-xs">No movies loaded in theater records yet.</div>
          )}
        </div>
      ) : (
        /* Selected Movie Booking view */
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
          
          {/* ── BACK BUTTON ── */}
          <button
            onClick={handleResetBookingMode}
            className="absolute top-4 left-4 z-40 bg-slate-950/90 border border-white/5 px-3 py-2 rounded-xl text-xs text-zinc-400 hover:text-white transition flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Exit Booking
          </button>

          {/* Left Panel film metadata & showtimes list */}
          <div className="w-full lg:w-[420px] bg-slate-950/50 border-r border-white/5 overflow-y-auto p-4 sm:p-6 lg:p-8 pt-18 space-y-6 flex-shrink-0">
            
            {/* High quality mini poster banner */}
            <div className="relative rounded-2xl overflow-hidden aspect-[2/1] border border-white/10 shadow-lg">
              <img
                src={selectedMovie.poster_url}
                alt={selectedMovie.title}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-[#050510]/60 to-transparent" />
            </div>

            {/* Title details */}
            <div>
              <h2 className="text-2xl font-display font-extrabold text-white leading-tight">{selectedMovie.title}</h2>
              <p className="text-xs text-violet-400 font-mono mt-1">{selectedMovie.genre} · {selectedMovie.duration_min} min</p>
            </div>

            {/* Dynamic Showtimes selector loading chips */}
            <div className="space-y-3">
              <h3 className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono font-bold">Select Showtime Slot</h3>
              
              {showtimesLoading ? (
                <div className="flex items-center justify-center p-4">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                </div>
              ) : showtimes.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {showtimes.map((st) => {
                    const isSelected = selectedShowtime?.id === st.id;
                    const tString = new Date(st.start_time).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit"
                    });

                    return (
                      <button
                        key={st.id}
                        onClick={() => handleSelectShowtime(st)}
                        className={`
                          p-3.5 rounded-xl border text-left transition-all cursor-pointer
                          ${isSelected 
                            ? "bg-violet-600/25 border-violet-500 text-white shadow-lg shadow-violet-600/10" 
                            : "bg-slate-950/80 border-white/5 text-gray-400 hover:border-violet-500/20 hover:text-white"
                          }
                        `}
                      >
                        <div className="font-extrabold text-xs">{tString}</div>
                        <div className="text-[9px] text-gray-500 font-mono mt-0.5">{st.studio?.name || "Studio"}</div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-gray-500 font-mono">No active timeslots for this title.</p>
              )}
            </div>

            {/* AI Smart Seat Matcher Controls */}
            {selectedShowtime && (
              <div className="bg-slate-900/60 border border-violet-500/20 rounded-2xl p-4 space-y-4 animate-slide-up text-left">
                <div className="flex items-center gap-2 text-violet-400 font-bold text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 animate-pulse text-fuchsia-400" />
                  <span>AI Smart Seat Matcher</span>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] text-gray-400 block font-semibold text-left">How many tickets?</label>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map(n => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMatcherSeatsCount(n)}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg border text-center text-xs font-bold transition-all cursor-pointer ${
                          matcherSeatsCount === n 
                            ? "bg-violet-600/30 border-violet-500 text-white shadow-md shadow-violet-500/10" 
                            : "bg-slate-950/80 border-white/5 text-gray-400 hover:text-white hover:border-white/10"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Filter Presets */}
                <div className="space-y-1.5">
                  <label className="text-[10px] text-gray-400 block font-semibold text-left">Quick Preferences</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { label: "🍿 Couple corner", val: "row belakang pojok untuk sepasang kekasih" },
                      { label: "✨ Sweet Spot", val: "baris tengah untuk visual & akustik bioskop terbaik" },
                      { label: "🎭 Imersif", val: "baris depan yang super imersif dekat layar" },
                      { label: "🚪 Dekat Gang", val: "sebelah gang jalan keluar atau sisi tepi" }
                    ].map(item => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setMatcherPreferenceText(item.val);
                          handleTriggerSeatMatcher(matcherSeatsCount, item.val);
                        }}
                        className="text-[10px] bg-slate-950/80 border border-white/5 hover:border-violet-500/30 hover:bg-violet-500/5 px-2 py-1.5 rounded-lg text-gray-300 transition-all text-left truncate cursor-pointer"
                        title={item.val}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text input with Mic option */}
                <div className="relative flex items-center gap-1.5 bg-slate-950 border border-white/5 rounded-xl p-1.5 text-left">
                  <button
                    type="button"
                    onClick={startSpeechRecognitionForMatcher}
                    className={`flex-shrink-0 p-2 rounded-lg transition-all cursor-pointer ${
                      isListeningMatcher 
                        ? "bg-red-500/20 text-red-500 animate-pulse" 
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    }`}
                    title="Bicara untuk set preferensi kursi"
                  >
                    <Mic className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    placeholder={isListeningMatcher ? "Mendengarkan..." : "Atau ketik kriteria kursi..."}
                    value={matcherPreferenceText}
                    onChange={(e) => setMatcherPreferenceText(e.target.value)}
                    className="flex-1 bg-transparent text-xs text-gray-200 placeholder-gray-500 focus:outline-none px-1"
                    onKeyDown={(e) => e.key === "Enter" && handleTriggerSeatMatcher(matcherSeatsCount, matcherPreferenceText)}
                  />
                  <button
                    type="button"
                    disabled={seatMatcherLoading}
                    onClick={() => handleTriggerSeatMatcher(matcherSeatsCount, matcherPreferenceText)}
                    className="bg-violet-600 hover:bg-violet-500 text-white rounded-lg p-2 flex items-center justify-center disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {seatMatcherLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Matches Explanation */}
                {aiMatcherExplanation && (
                  <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-3 space-y-1 animate-fade-in text-left">
                    <div className="text-[9px] uppercase font-bold text-violet-400 tracking-wider flex items-center gap-1">
                      <Sparkles className="w-3 h-3 animate-pulse text-fuchsia-400" />
                      <span>Rekomendasi Kursi CineAI:</span>
                    </div>
                    <p className="text-[10px] text-gray-300 leading-relaxed font-sans mt-0.5">
                      {aiMatcherExplanation}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Live Dynamic Pricing feedback summary */}
            {selectedShowtime && selectedSeatKeys.length > 0 && (
              <div className="bg-slate-950/80 border border-white/5 rounded-2xl p-4 space-y-3.5 animate-slide-up">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400">Selected Seats Count</span>
                  <span className="font-bold font-mono text-violet-300">{selectedSeatKeys.length}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400">Seats Position(s)</span>
                  <span className="font-mono text-zinc-300">{selectedSeatKeys.join(", ")}</span>
                </div>
                <div className="flex justify-between items-center text-xs border-t border-white/5 pt-2">
                  <span className="text-gray-400">Est. Total Price</span>
                  <span className="font-bold font-mono text-emerald-400">Rp {estimatedTicketCost.toLocaleString()}</span>
                </div>

                <button
                  onClick={() => setDisplayCheckout(true)}
                  id="checkout-trigger-btn"
                  className="w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-bold py-3.5 rounded-xl hover:scale-[1.01] transition-all cursor-pointer shadow-lg shadow-fuchsia-500/10"
                >
                  Proceed to checkout
                </button>
              </div>
            )}
          </div>

          {/* Right Panel interactive seat maps */}
          <div className="flex-1 bg-slate-950/20 flex items-center justify-center p-4 sm:p-6 lg:p-8 pt-18 overflow-y-auto">
            {selectedShowtime ? (
              <div className="w-full max-w-xl bg-slate-950/30 border border-white/5 rounded-3xl p-6 shadow-xl backdrop-blur-xl relative">
                {(seatsLoading || seatMatcherLoading) ? (
                  <div className="flex flex-col items-center justify-center py-20 text-gray-500 text-xs gap-2 absolute inset-0 bg-[#050510]/80 rounded-3xl z-10">
                    <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
                    <span>{seatMatcherLoading ? "Mencari kursi terbaik dengan asisten AI..." : "Mengupdate variabel harga..."}</span>
                  </div>
                ) : null}

                <SeatMap
                  showtimeSeats={seatsList}
                  selectedSeatIds={selectedSeatKeys}
                  onToggleSeat={handleToggleSeat}
                />
              </div>
            ) : (
              <div className="text-center py-20 text-zinc-600 space-y-3">
                <div className="w-12 h-12 bg-white/[0.02] border border-white/5 rounded-full flex items-center justify-center mx-auto">
                  <PlayCircle className="w-6 h-6" />
                </div>
                <p className="text-xs">Please select a time slot to load interactive seating grid.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout Popup Layer */}
      {displayCheckout && selectedMovie && selectedShowtime && (
        <CheckoutPopup
          showtimeId={selectedShowtime.id}
          movieTitle={selectedMovie.title}
          studioName={selectedShowtime.studio?.name || "Studio"}
          startTime={selectedShowtime.start_time}
          selectedSeatIds={selectedSeatKeys}
          onClose={() => setDisplayCheckout(false)}
          onSuccess={() => {
            // refresh active seat maps smoothly by reloading active layout state
            handleSelectShowtime(selectedShowtime);
          }}
        />
      )}
    </div>
  );
}
