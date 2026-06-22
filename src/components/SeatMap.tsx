import React, { useMemo } from "react";
import { ShowtimeSeat } from "../types";
import { Music, AlertCircle } from "lucide-react";

interface SeatMapProps {
  showtimeSeats: ShowtimeSeat[];
  selectedSeatIds: string[]; // store local seat codes like "row_col", e.g., ["A_5"]
  onToggleSeat: (seatCode: string) => void;
}

const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

// Check if seat is in the hot premium zone
const isHotZone = (row: string, col: number): boolean => {
  return ["D", "E", "F", "G"].includes(row) && [5, 6].includes(col);
};

export default function SeatMap({ showtimeSeats, selectedSeatIds, onToggleSeat }: SeatMapProps) {
  // Convert list to lookup map: key "row_col" -> ShowtimeSeat
  const seatsLookup = useMemo(() => {
    const map: Record<string, ShowtimeSeat> = {};
    showtimeSeats.forEach((ss) => {
      map[ss.seat_id] = ss; // e.g. "D_5"
    });
    return map;
  }, [showtimeSeats]);

  return (
    <div className="flex flex-col items-center select-none py-4">
      {/* Curved Cinematic Projection Screen Design */}
      <div className="relative w-full max-w-lg mb-8">
        <div className="w-full h-8 rounded-b-[40%] border-b-2 border-cyan-400/40 shadow-[0_12px_24px_rgba(34,211,238,0.15)] bg-gradient-to-b from-cyan-400/10 to-transparent" />
        <p className="text-center text-[10px] text-cyan-400/60 font-display tracking-[0.25em] uppercase mt-2">
          Dolby Atmos Cinema Screen
        </p>
      </div>

      {/* Surround Speakers Layout Markers */}
      <div className="flex justify-between w-full max-w-lg px-4 mb-4 text-[9px] text-zinc-500 tracking-wider">
        <div className="flex items-center gap-1">
          <Music className="w-3 h-3 text-zinc-600 animate-pulse" />
          <span>Surround Sound Left</span>
        </div>
        <span className="font-mono text-zinc-600">Subwoofer LFE Channel</span>
        <div className="flex items-center gap-1">
          <span>Surround Sound Right</span>
          <Music className="w-3 h-3 text-zinc-600 animate-pulse" />
        </div>
      </div>

      {/* Seating Grid Structure */}
      <div className="space-y-1.5 mb-6">
        {[...ROWS].reverse().map((row) => (
          <div key={row} className="flex items-center gap-2">
            {/* Left Row Identifier */}
            <span className="w-4 text-center text-xs text-zinc-500 font-mono font-bold">{row}</span>

            {/* Left Speaker Gap Decoration */}
            {row === "F" && <span className="text-[10px] text-violet-400/50 animate-ping">◉</span>}
            {row !== "F" && <span className="w-1.5" />}

            {/* Left Side: Seat Columns 1-5 */}
            <div className="flex gap-1.5">
              {Array.from({ length: 5 }, (_, i) => i + 1).map((col) => {
                const seatCode = `${row}_${col}`;
                const ss = seatsLookup[seatCode];
                const isOccupied = ss ? ss.status === "occupied" : false;
                const isSelected = selectedSeatIds.includes(seatCode);
                const isHot = isHotZone(row, col);

                return (
                  <button
                    key={col}
                    onClick={() => !isOccupied && onToggleSeat(seatCode)}
                    disabled={isOccupied}
                    id={`seat-${row}-${col}`}
                    className={`
                      w-7 h-7 rounded-t-lg text-[9px] font-mono font-semibold relative transition-all duration-150 cursor-pointer
                      ${isOccupied 
                        ? "bg-zinc-800 border border-zinc-700/30 text-zinc-600 cursor-not-allowed grayscale" 
                        : isSelected
                          ? "bg-gradient-to-b from-violet-500 to-fuchsia-500 border border-violet-400 text-white shadow-[0_0_12px_rgba(217,70,239,0.4)] scale-110"
                          : isHot
                            ? "bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:scale-105"
                            : "bg-slate-900 hover:bg-slate-800 border border-white/5 hover:border-violet-500/40 text-zinc-400 hover:text-white hover:scale-105"
                      }
                    `}
                    title={`Seat ${row}-${col} — ${isOccupied ? "Taken" : isHot ? "Center Hot Zone (15% prime premium)" : "Standard Space"}`}
                  >
                    {col}
                    {/* Subtle seat back stitching or details */}
                    <span className={`absolute bottom-0 left-0.5 right-0.5 h-1.5 rounded-t-sm ${isSelected ? "bg-fuchsia-300/30" : isHot ? "bg-amber-400/20" : "bg-white/5"}`} />
                  </button>
                );
              })}
            </div>

            {/* Middle Aisle (Gang / Jalan Tengah) */}
            <div className="w-5 flex items-center justify-center relative h-7">
              {/* Vertical walking pathway guide line */}
              <div className="absolute inset-y-0 w-[1px] bg-sky-500/10 border-dashed border-sky-500/5" />
              <span className="text-[7px] text-zinc-600 font-mono font-bold tracking-tight">AISLE</span>
            </div>

            {/* Right Side: Seat Columns 6-10 */}
            <div className="flex gap-1.5">
              {Array.from({ length: 5 }, (_, i) => i + 6).map((col) => {
                const seatCode = `${row}_${col}`;
                const ss = seatsLookup[seatCode];
                const isOccupied = ss ? ss.status === "occupied" : false;
                const isSelected = selectedSeatIds.includes(seatCode);
                const isHot = isHotZone(row, col);

                return (
                  <button
                    key={col}
                    onClick={() => !isOccupied && onToggleSeat(seatCode)}
                    disabled={isOccupied}
                    id={`seat-${row}-${col}`}
                    className={`
                      w-7 h-7 rounded-t-lg text-[9px] font-mono font-semibold relative transition-all duration-150 cursor-pointer
                      ${isOccupied 
                        ? "bg-zinc-800 border border-zinc-700/30 text-zinc-600 cursor-not-allowed grayscale" 
                        : isSelected
                          ? "bg-gradient-to-b from-violet-500 to-fuchsia-500 border border-violet-400 text-white shadow-[0_0_12px_rgba(217,70,239,0.4)] scale-110"
                          : isHot
                            ? "bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:scale-105"
                            : "bg-slate-900 hover:bg-slate-800 border border-white/5 hover:border-violet-500/40 text-zinc-400 hover:text-white hover:scale-105"
                      }
                    `}
                    title={`Seat ${row}-${col} — ${isOccupied ? "Taken" : isHot ? "Center Hot Zone (15% prime premium)" : "Standard Space"}`}
                  >
                    {col}
                    {/* Subtle seat back stitching or details */}
                    <span className={`absolute bottom-0 left-0.5 right-0.5 h-1.5 rounded-t-sm ${isSelected ? "bg-fuchsia-300/30" : isHot ? "bg-amber-400/20" : "bg-white/5"}`} />
                  </button>
                );
              })}
            </div>

            {/* Right Speaker Gap Decoration */}
            {row === "F" && <span className="text-[10px] text-violet-400/50 animate-ping">◉</span>}
            {row !== "F" && <span className="w-1.5" />}

            {/* Right Row Identifier */}
            <span className="w-4 text-center text-xs text-zinc-500 font-mono font-bold">{row}</span>
          </div>
        ))}
      </div>

      {/* Grid Legend Panel */}
      <div className="flex flex-wrap items-center justify-center gap-4 bg-slate-950/40 border border-white/5 rounded-2xl px-5 py-3 text-xs text-gray-400">
        <div className="flex items-center gap-1.5">
          <span className="w-4.5 h-4.5 rounded bg-slate-900 border border-white/5 inline-block" />
          <span>Available (Std)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-4.5 h-4.5 rounded bg-amber-500/10 border border-amber-500/40 inline-block" />
          <span className="text-amber-300 font-medium">Hot Seat (+15%)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-4.5 h-4.5 rounded bg-gradient-to-b from-violet-500 to-fuchsia-500 border border-violet-400 inline-block shadow-sm" />
          <span className="text-violet-300 font-medium">Selected</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-4.5 h-4.5 rounded bg-zinc-800 border border-zinc-700/30 inline-block" />
          <span>Occupied / Reserved</span>
        </div>
      </div>

      {/* Hot seat pricing notice */}
      <div className="flex items-center gap-1.5 text-[11px] text-amber-500 bg-amber-500/5 border border-amber-500/10 px-3 py-1.5 rounded-full mt-3">
        <AlertCircle className="w-3.5 h-3.5" />
        <span>Amber Seats (D5-D6, E5-E6, F5-F6, G5-G6) have prime viewing angles.</span>
      </div>
    </div>
  );
}
