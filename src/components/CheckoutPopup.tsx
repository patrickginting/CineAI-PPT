import React, { useState, useEffect } from "react";
import { Ticket, X, Calendar, MapPin, User, CheckCircle2, ChevronRight, AlertTriangle, Loader2 } from "lucide-react";
import { PriceQuoteResponse } from "../types";
import { fetchPriceQuote, createBooking } from "../api";

interface CheckoutPopupProps {
  showtimeId: string;
  movieTitle: string;
  studioName: string;
  startTime: string;
  selectedSeatIds: string[]; // ["D_5", "A_1"]
  onClose: () => void;
  onSuccess: () => void;
}

export default function CheckoutPopup({
  showtimeId,
  movieTitle,
  studioName,
  startTime,
  selectedSeatIds,
  onClose,
  onSuccess
}: CheckoutPopupProps) {
  const [name, setName] = useState("");
  const [quote, setQuote] = useState<PriceQuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [successTicket, setSuccessTicket] = useState<any | null>(null);
  const [errMsg, setErrMsg] = useState("");

  const formattedTime = new Date(startTime).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  const formattedDate = new Date(startTime).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  // Calculate live dynamic totals
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPriceQuote(showtimeId, selectedSeatIds)
      .then((data) => {
        if (active) setQuote(data);
      })
      .catch((err) => {
        console.error(err);
        if (active) setErrMsg("Error fetching pricing calculations.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [showtimeId, selectedSeatIds]);

  const handlePayment = async () => {
    if (!name.trim()) {
      setErrMsg("Please enter ticketholder's full name.");
      return;
    }
    setPaying(true);
    setErrMsg("");
    try {
      const response = await createBooking(showtimeId, selectedSeatIds, name);
      setSuccessTicket(response.bookings[0]);
      onSuccess();
    } catch (err: any) {
      console.error(err);
      setErrMsg(err.message || "Lock failure or duplicate booking. Please clear seats or retry.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#000000]/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-950/90 border border-violet-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden text-white">
        
        {/* Decorative ambient background glows */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-violet-500/10 rounded-full blur-2xl pointers-event-none" />
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-pink-500/10 rounded-full blur-2xl pointers-event-none" />

        {/* Modal Header */}
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-white/5 relative z-10">
          <h3 className="font-display font-semibold text-lg text-white flex items-center gap-2">
            <Ticket className="w-5 h-5 text-violet-400" /> Cinema Checkout
          </h3>
          <button
            onClick={onClose}
            id="close-checkout"
            className="p-1 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successTicket ? (
          /* Premium Animated Cinema Receipt Ticket Layout on Booking Success */
          <div className="text-center py-4 relative z-10">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-emerald-500/20 border border-emerald-500/30 rounded-full text-emerald-400 mb-4 animate-bounce">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            
            <h4 className="text-xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400">
              Booking Confirmed!
            </h4>
            <p className="text-xs text-gray-400 mt-1 mb-6">Your digital ticket is fully processed</p>

            {/* Neon Design Receipt Card */}
            <div className="bg-slate-900/90 border border-emerald-500/20 rounded-2xl p-5 mb-6 shadow-lg text-left relative overflow-hidden">
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-950 rounded-full border-r border-emerald-500/20" />
              <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-950 rounded-full border-l border-emerald-500/20" />
              
              <div className="border-b border-dashed border-white/10 pb-3 mb-3 shrink-0">
                <span className="text-[10px] text-zinc-500 font-mono">TICKET ID: {successTicket.id}</span>
                <h5 className="font-display font-extrabold text-base text-zinc-100 truncate mt-1">{movieTitle}</h5>
              </div>

              <div className="space-y-2 text-xs text-zinc-300">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{formattedDate} · {formattedTime}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{studioName} · Seats {selectedSeatIds.join(", ")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Holder: {successTicket.customer_name}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-white/10 mt-4 pt-3 flex justify-between items-center">
                <span className="text-[10px] text-zinc-400 uppercase font-mono">Total paid (Rp)</span>
                <span className="font-display font-black text-emerald-400">
                  Rp {Number(successTicket.final_price).toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-xs py-3 rounded-xl hover:opacity-90 transition shadow-md cursor-pointer"
            >
              Back to Showtimes
            </button>
          </div>
        ) : (
          /* Normal Checkout Flow */
          <div className="relative z-10 space-y-4">
            
            {/* Short Showtime Specs */}
            <div className="flex gap-3 bg-white/[0.02] border border-white/5 rounded-2xl p-3">
              <div className="bg-violet-600/20 border border-violet-500/20 p-2 rounded-xl flex items-center justify-center flex-shrink-0">
                <Ticket className="w-5 h-5 text-violet-400" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs text-gray-500 uppercase font-mono tracking-wider">Ticket Summary</h4>
                <div className="font-extrabold text-sm text-white truncate">{movieTitle}</div>
                <p className="text-[11px] text-gray-400 mt-0.5">{studioName} · {formattedDate} @ {formattedTime}</p>
              </div>
            </div>

            {/* Price Calculations breakdown load box */}
            <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-4 space-y-3.5 relative min-h-[140px] flex flex-col justify-between">
              
              {loading ? (
                <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-xs gap-1.5 absolute inset-0 bg-slate-950/70 rounded-2xl">
                  <span className="w-5 h-5 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                  <span>Applying ticket multipliers...</span>
                </div>
              ) : null}

              {quote ? (
                <>
                  {/* Seat-by-seat breakdown */}
                  <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
                    {quote.breakdown.map((rowItem) => (
                      <div key={rowItem.seat_id} className="flex justify-between items-center text-xs">
                        <span className="text-zinc-400">
                          Seat {rowItem.seat_id.replace("_", "")} 
                          {rowItem.seat_type === "hot" ? (
                            <span className="text-amber-400 font-bold ml-1">🔥 Hot</span>
                          ) : (
                            <span className="text-zinc-600 text-[10px] ml-1">Std</span>
                          )}
                        </span>
                        <span className="font-mono text-zinc-200">
                          Rp {rowItem.final_price.toLocaleString("id-ID")}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Pricing Modifiers List applied */}
                  {quote.applied_rules.length > 0 && (
                    <div className="border-t border-white/5 pt-2.5">
                      <p className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider mb-1.5">Modifiers Evaluated</p>
                      <div className="flex flex-wrap gap-1">
                        {quote.applied_rules.map((rule, idx) => (
                          <span
                            key={idx}
                            className="text-[9px] bg-violet-500/10 border border-violet-500/20 text-violet-300 px-2 py-0.5 rounded-md font-medium"
                          >
                            {rule}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Summary Footer */}
                  <div className="border-t border-white/5 pt-3.5 flex justify-between items-center">
                    <span className="text-xs text-zinc-400 uppercase font-mono">Grand Total (Rupiah)</span>
                    <span className="font-display font-black text-lg text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-400">
                      Rp {quote.final_price.toLocaleString("id-ID")}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-center py-6 text-xs text-gray-500">Calculating order quote...</div>
              )}
            </div>

            {/* Error notifications */}
            {errMsg && (
              <div className="flex items-center gap-2 p-3 bg-red-500/5 border border-red-500/20 rounded-xl text-red-400 text-xs font-medium">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{errMsg}</span>
              </div>
            )}

            {/* Ticketholder name input */}
            <div className="space-y-1.5">
              <label className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider">Ticketholder Full Name</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Enter your name..."
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errMsg) setErrMsg("");
                  }}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-violet-500/50 transition-all font-medium"
                />
              </div>
            </div>

            {/* CTAs */}
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={onClose}
                className="flex-1 border border-white/5 hover:bg-white/5 text-gray-300 hover:text-white text-xs font-semibold py-3 rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handlePayment}
                disabled={paying || loading || !name.trim()}
                className="flex-1 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-40 text-white text-xs font-bold py-3 rounded-xl hover:scale-[1.01] transition-all flex items-center justify-center gap-1 cursor-pointer"
              >
                {paying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Verifying...
                  </>
                ) : (
                  <>
                    Confirm Seat Booking <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
