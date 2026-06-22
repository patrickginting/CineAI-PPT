import React, { useState, useCallback } from "react";
import { Sparkles, ArrowRight, Loader2, Mic } from "lucide-react";
import { Movie } from "../types";
import { fetchAIRecommendations, parseVoiceBookingRequest } from "../api";

interface AIAssistantProps {
  onSelectMovie: (movie: Movie) => void;
  onVoiceBooking?: (parsedData: {
    matched_movie_id: string | null;
    matched_showtime_id: string | null;
    num_seats: number;
    seat_preference: string;
    navigation_message: string;
  }) => void;
}

const SUGGESTIONS = [
  "Pesan tiket Dune 2 orang baris belakang jam 19:15",
  "Pesan film Inside Out sepasang tiket di baris tengah",
  "Recommend a visually stunning sci-fi space adventure",
  "Something funny and heartwarming for the family"
];

export default function AIAssistant({ onSelectMovie, onVoiceBooking }: AIAssistantProps) {
  const [input, setInput] = useState("");
  const [results, setResults] = useState<Movie[]>([]);
  const [infoMsg, setInfoMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition / mikrofon tidak didukung di browser ini, atau diblokir izinnya oleh iframe. Silakan ketik perintah suara Anda di kolom pencarian!");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "id-ID";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setInfoMsg("Mendengarkan suara Anda...");
    };

    recognition.onerror = (event: any) => {
      console.error("Speech Recognition Error", event);
      setIsListening(false);
      setInfoMsg("Gagal mengakses mikrofon.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      handleSearch(transcript);
    };

    recognition.start();
  };

  const handleSearch = useCallback(async (queryText: string) => {
    if (!queryText.trim()) return;
    setLoading(true);
    setSearched(true);
    setInfoMsg("");
    setResults([]);

    const qLower = queryText.toLowerCase();
    const isBookingIntent = ["pesan", "booking", "beli", "tiket", "kursi", "orang", "seat", "book", "reserve", "tonton", "showtime", "tayang", "studio", "nonton"].some(kw => qLower.includes(kw));

    if (isBookingIntent && onVoiceBooking) {
      try {
        setInfoMsg("Menganalisis perintah booking suara oleh Gemini AI...");
        const responseData = await parseVoiceBookingRequest(queryText);
        setInfoMsg(responseData.navigation_message);
        
        // Auto navigate
        setTimeout(() => {
          onVoiceBooking(responseData);
        }, 300);
      } catch (e: any) {
        console.error(e);
        setInfoMsg("Gagal memproses detail booking suara. Beralih ke pencarian biasa.");
        
        // fallback to standard recommendation
        try {
          const data = await fetchAIRecommendations(queryText);
          setResults(data.recommendations || []);
          setInfoMsg(data.message || "");
        } catch (err) {
          setInfoMsg("Mode Keterbatasan Jaringan Aktif.");
        }
      } finally {
        setLoading(false);
      }
    } else {
      // Reguler Movie Matcher Search
      try {
        const data = await fetchAIRecommendations(queryText);
        setResults(data.recommendations || []);
        setInfoMsg(data.message || "");
      } catch (e: any) {
        console.error(e);
        setInfoMsg("Offline Matching Mode activated.");
      } finally {
        setLoading(false);
      }
    }
  }, [onVoiceBooking]);

  return (
    <div className="max-w-4xl mx-auto bg-slate-900/60 border border-violet-500/10 backdrop-blur-xl rounded-3xl p-6 shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-3xl pointers-event-none" />
      <div className="absolute bottom-0 left-0 w-40 h-40 bg-violet-600/10 rounded-full blur-3xl pointers-event-none" />

      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-violet-600/20 border border-violet-500/20 flex items-center justify-center text-violet-400">
          <Sparkles className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <h4 className="font-display font-medium text-white tracking-tight">CineAI Movie Assistant</h4>
          <p className="text-xs text-gray-400">Powered by Gemini AI · Ask anything to find your perfect movie match</p>
        </div>
      </div>

      {/* Input query field representing the Search bar */}
      <div className="relative flex items-center gap-2 bg-slate-950/80 border border-white/5 rounded-2xl p-2.5">
        <button
          onClick={startListening}
          className={`p-2 rounded-xl transition-all cursor-pointer ${
            isListening 
              ? "bg-red-500/20 text-red-400 animate-pulse shadow-md shadow-red-500/10" 
              : "text-gray-400 hover:text-white hover:bg-white/5"
          }`}
          title="Voice Guided Booking (Klik dan berbicara dalam bahasa Indonesia)"
        >
          <Mic className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch(input)}
          placeholder={isListening ? "Mendengarkan... Silakan bicara!" : "Ucapkan atau ketik: 'Pesan film Dune 2 orang baris belakang'..."}
          className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-500 focus:outline-none px-2"
        />
        <button
          onClick={() => handleSearch(input)}
          disabled={loading || !input.trim()}
          className="flex items-center gap-1.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl disabled:opacity-40 hover:scale-[1.02] transition-all cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking...
            </>
          ) : (
            <>
              Ask Gemini <Sparkles className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-2 mt-3 cursor-pointer">
        {SUGGESTIONS.map((text, i) => (
          <button
            key={i}
            onClick={() => {
              setInput(text);
              handleSearch(text);
            }}
            className="text-[11px] text-gray-400 hover:text-violet-300 bg-white/[0.03] border border-white/5 hover:border-violet-500/20 hover:bg-violet-500/5 px-2.5 py-1.5 rounded-full transition-all"
          >
            {text}
          </button>
        ))}
      </div>

      {/* Dynamic Recommendation Shelf Output */}
      {searched && (
        <div className="mt-6 border-t border-white/5 pt-4">
          <div className="flex items-center justify-between mb-3 text-xs">
            <span className="text-gray-400 font-medium">Gemini Recommendations:</span>
            {infoMsg && <span className="text-violet-400 font-mono tracking-wide">{infoMsg}</span>}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-xs gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
              <span>Scanning theater catalog...</span>
            </div>
          ) : results.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {results.map((m) => (
                <div
                  key={m.id}
                  onClick={() => onSelectMovie(m)}
                  className="group flex gap-3 bg-[#0a0a14] border border-white/5 hover:border-violet-500/40 rounded-xl p-3 cursor-pointer transition-all hover:scale-[1.02] shadow-md hover:shadow-violet-600/10"
                >
                  <img
                    src={m.poster_url}
                    alt={m.title}
                    className="w-12 h-16 object-cover rounded-lg flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h5 className="text-xs font-bold text-white group-hover:text-violet-300 truncate transition-colors">
                        {m.title}
                      </h5>
                      <p className="text-[10px] text-gray-500 mt-0.5 truncate">{m.genre}</p>
                    </div>
                    <div className="flex items-center justify-between text-[10px] mt-1">
                      <span className="text-amber-400 font-semibold">★ {m.imdb_score} IMDb</span>
                      <span className="text-violet-400 group-hover:translate-x-1 transition-transform flex items-center gap-0.5 font-semibold">
                        Book <ArrowRight className="w-2.5 h-2.5" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4 text-xs text-gray-500">
              No exact catalog matches. Try using different keywords like "sci-fi", "family", "comedy", or "thriller".
            </div>
          )}
        </div>
      )}
    </div>
  );
}
