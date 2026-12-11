import React from 'react';
import {
  FLOOR_TIER_PROFILES,
  getFloorTierProfile,
} from '../types/guest.types';

interface FloorCountItem {
  floor: number;
  count: number;
}

interface ForestElevationMapProps {
  selectedFloor: number;
  onSelectFloor: (floor: number) => void;
  floorSummary: FloorCountItem[];
}

interface ElevationNode {
  floor: number;
  x: number;
  y: number;
  altitude: string;
  shortLabel: string;
}

const ELEVATION_NODES: ElevationNode[] = [
  { floor: 1, x: 96, y: 204, altitude: '+0m', shortLabel: 'Vườn suối' },
  { floor: 2, x: 208, y: 170, altitude: '+12m', shortLabel: 'Tán rừng' },
  { floor: 3, x: 324, y: 134, altitude: '+24m', shortLabel: 'Đỉnh tán' },
  { floor: 4, x: 440, y: 94, altitude: '+36m', shortLabel: 'Biển mây' },
  { floor: 5, x: 552, y: 52, altitude: '+48m', shortLabel: 'Penthouse' },
];

export const ForestElevationMap: React.FC<ForestElevationMapProps> = ({
  selectedFloor,
  onSelectFloor,
  floorSummary,
}) => {
  const countByFloor = new Map(floorSummary.map((item) => [item.floor, item.count]));
  const activeTier = selectedFloor > 0 ? getFloorTierProfile(selectedFloor) : null;

  const handleNodeKeyDown = (e: React.KeyboardEvent, floor: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectFloor(floor);
    }
  };

  return (
    <div className="relative rounded-md bg-[#091A13] text-ivory-100 border border-champagne-400/35 shadow-elevated overflow-hidden">
      {/* Subtle Top Champagne Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-champagne-300/75 to-transparent"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Interactive 5-Tier Mountain Topography Cross-Section */}
        <div className="lg:col-span-7 p-4 sm:p-6 lg:p-7 border-b lg:border-b-0 lg:border-r border-champagne-400/20 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-champagne-300 font-semibold">
              Bản đồ cao độ rừng Sơn Trà
            </span>
            <span className="font-poetic italic text-xs sm:text-sm text-champagne-200/80">
              Chạm từng tầng để khám phá dinh thự
            </span>
          </div>

          <div className="relative w-full">
            <svg
              viewBox="0 0 640 248"
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Sơ đồ 5 tầng cao độ khu nghỉ dưỡng ASA Grand dọc sườn núi rừng nguyên sinh"
            >
              <defs>
                <linearGradient id="asaRidgeFar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4433" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#091A13" stopOpacity="0.1" />
                </linearGradient>
                <linearGradient id="asaRidgeMain" x1="0" y1="0" x2="1" y2="0.8">
                  <stop offset="0%" stopColor="#0E2A1E" stopOpacity="0.95" />
                  <stop offset="60%" stopColor="#153829" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#1C4936" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="asaGoldPath" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B88F3D" stopOpacity="0.55" />
                  <stop offset="50%" stopColor="#DFC793" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#F5EEDB" stopOpacity="1" />
                </linearGradient>
              </defs>

              {/* Subtle Altitude Guide Lines */}
              {ELEVATION_NODES.map((node) => {
                const isSelected = selectedFloor === node.floor;
                return (
                  <g key={`guide-${node.floor}`}>
                    <line
                      x1="44"
                      y1={node.y}
                      x2="624"
                      y2={node.y}
                      stroke={isSelected ? '#DFC793' : '#C8A253'}
                      strokeOpacity={isSelected ? 0.35 : 0.14}
                      strokeWidth={isSelected ? 1 : 0.75}
                      strokeDasharray={isSelected ? '4 4' : '2 6'}
                    />
                    <text
                      x="38"
                      y={node.y + 3.5}
                      textAnchor="end"
                      fill={isSelected ? '#EBDCB9' : '#B9A77F'}
                      fillOpacity={isSelected ? 0.95 : 0.65}
                      fontSize="10"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {node.altitude}
                    </text>
                  </g>
                );
              })}

              {/* Wispy Mist Stratum near Floor 4–5 */}
              <path
                d="M365 68 Q418 55 470 64 T595 58"
                fill="none"
                stroke="#F5EEDB"
                strokeOpacity="0.2"
                strokeWidth="1.2"
              />
              <path
                d="M420 40 Q475 29 532 36 T618 30"
                fill="none"
                stroke="#F5EEDB"
                strokeOpacity="0.15"
                strokeWidth="1"
              />

              {/* Far Mountain Silhouette */}
              <path
                d="M44 236 L44 198 C120 186 175 152 252 128 C335 102 405 84 486 48 C540 24 588 30 626 42 L626 236 Z"
                fill="url(#asaRidgeFar)"
              />

              {/* Main Architectural Mountain Slope */}
              <path
                d="M44 236 L44 214 C118 206 168 186 226 168 C294 146 364 124 446 94 C504 72 544 50 584 48 C604 47 616 54 626 62 L626 236 Z"
                fill="url(#asaRidgeMain)"
                stroke="#CFAF6C"
                strokeOpacity="0.28"
                strokeWidth="1"
              />

              {/* Forest Valley Stream Accent at Floor 1 */}
              <path
                d="M52 222 Q94 215 138 223 T218 220"
                fill="none"
                stroke="#7EC6A8"
                strokeOpacity="0.45"
                strokeWidth="1.3"
              />

              {/* Ascending Gilded Sanctuary Ridge Line */}
              <path
                d="M96 204 C138 192 170 182 208 170 C248 158 286 146 324 134 C364 121 402 108 440 94 C480 80 516 66 552 52"
                fill="none"
                stroke="url(#asaGoldPath)"
                strokeWidth="1.6"
              />

              {/* Interactive Sanctuary Floor Pavilion Nodes */}
              {ELEVATION_NODES.map((node) => {
                const isSelected = selectedFloor === node.floor;
                const isAllMode = selectedFloor === 0;
                const suiteCount = countByFloor.get(node.floor) ?? 0;

                return (
                  <g
                    key={node.floor}
                    role="button"
                    tabIndex={0}
                    aria-label={`Chọn Tầng ${node.floor} (${node.altitude}) - ${node.shortLabel}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectFloor(node.floor)}
                    onKeyDown={(e) => handleNodeKeyDown(e, node.floor)}
                    className="cursor-pointer focus:outline-none group"
                  >
                    <circle cx={node.x} cy={node.y} r="28" fill="transparent" />

                    {isSelected && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="18"
                        fill="#DFC793"
                        fillOpacity="0.18"
                        stroke="#EBDCB9"
                        strokeOpacity="0.75"
                        strokeWidth="1"
                      />
                    )}

                    <line
                      x1={node.x - 12}
                      y1={node.y + 10}
                      x2={node.x + 12}
                      y2={node.y + 10}
                      stroke={isSelected ? '#F5EEDB' : '#C8A253'}
                      strokeOpacity={isSelected ? 0.9 : 0.45}
                      strokeWidth={isSelected ? 1.6 : 1}
                    />

                    <rect
                      x={node.x - (isSelected ? 7.5 : 5.5)}
                      y={node.y - (isSelected ? 7.5 : 5.5)}
                      width={isSelected ? 15 : 11}
                      height={isSelected ? 15 : 11}
                      transform={`rotate(45 ${node.x} ${node.y})`}
                      fill={isSelected ? '#DFC793' : isAllMode ? '#1F4B38' : '#091A13'}
                      stroke={isSelected ? '#FAF6EE' : '#CFAF6C'}
                      strokeWidth={isSelected ? 1.5 : 1.1}
                    />

                    <text
                      x={node.x}
                      y={node.y - 16}
                      textAnchor="middle"
                      fill={isSelected ? '#FAF6EE' : '#EBDCB9'}
                      fillOpacity={isSelected ? 1 : 0.85}
                      fontSize={isSelected ? '12.5' : '11.5'}
                      fontWeight={isSelected ? '700' : '500'}
                      letterSpacing="0.08em"
                    >
                      TẦNG {node.floor}
                    </text>

                    <text
                      x={node.x}
                      y={node.y + 26}
                      textAnchor="middle"
                      fill={isSelected ? '#EBDCB9' : '#B5C5BC'}
                      fillOpacity={isSelected ? 0.95 : 0.78}
                      fontSize="10.5"
                    >
                      {node.shortLabel} ({suiteCount})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Active Elevation Privilege Dossier or All-Floors Quick Selector */}
        <div className="lg:col-span-5 p-5 sm:p-6 lg:p-7 bg-[#06120D]/60 flex flex-col justify-between gap-5">
          {activeTier ? (
            <>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-champagne-300 font-semibold">
                  <span>Tầng {activeTier.floor}</span>
                  <span aria-hidden="true" className="text-champagne-400/60">
                    ◆
                  </span>
                  <span>{activeTier.tierBadge}</span>
                </div>

                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-medium text-ivory-50 leading-snug">
                    {activeTier.tierName}
                  </h3>
                  <div className="text-xs text-champagne-200/80 mt-0.5">
                    {activeTier.elevationLabel}
                  </div>
                </div>

                <p className="text-[13px] sm:text-sm text-ivory-200/80 leading-relaxed">
                  {activeTier.summary}
                </p>
              </div>

              <div className="space-y-4">
                <div className="pt-3.5 border-t border-champagne-400/20">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-champagne-300/85">
                    Đặc quyền tầng {activeTier.floor}
                  </div>
                  <div className="font-poetic italic text-base sm:text-lg text-champagne-200 mt-0.5">
                    {activeTier.exclusivePerk}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeTier.floor <= 1}
                    onClick={() => onSelectFloor(activeTier.floor - 1)}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-sm border border-champagne-400/35 text-[11px] font-medium uppercase tracking-[0.12em] text-ivory-100/85 hover:border-champagne-300 hover:text-champagne-200 disabled:opacity-35 transition"
                  >
                    ↓ Tầng thấp hơn
                  </button>
                  <button
                    type="button"
                    disabled={activeTier.floor >= 5}
                    onClick={() => onSelectFloor(activeTier.floor + 1)}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-sm bg-royal-gold btn-gold-shimmer text-[11px] font-bold uppercase tracking-[0.12em] text-[#06120D] disabled:opacity-35 transition"
                  >
                    ↑ Lên tầng VIP
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full space-y-4">
              <div>
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-champagne-300 font-semibold">
                  Toàn cảnh V Tầng Cao Độ
                </div>
                <h3 className="font-display text-xl font-medium text-ivory-50 mt-1">
                  Hành trình từ suối đá đến đỉnh mây
                </h3>
              </div>

              <div className="divide-y divide-champagne-400/15 border-y border-champagne-400/25">
                {[5, 4, 3, 2, 1].map((floorNum) => {
                  const tier = FLOOR_TIER_PROFILES[floorNum];
                  const count = countByFloor.get(floorNum) ?? 0;
                  return (
                    <button
                      key={floorNum}
                      type="button"
                      onClick={() => onSelectFloor(floorNum)}
                      className="w-full min-h-[42px] py-2 px-1 flex items-center justify-between gap-2 text-left hover:bg-champagne-400/10 transition-colors"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-champagne-300 mr-2">
                          T{floorNum}
                        </span>
                        <span className="text-xs font-medium text-ivory-100 truncate">
                          {tier.tierName}
                        </span>
                      </div>
                      <span className="text-[11px] text-champagne-300/85 tabular-nums shrink-0">
                        {count} phòng →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
