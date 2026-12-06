import React, { useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import imgMicroscope from '../assets/images/equip_microscope_1796558246637.jpg';
import imgCentrifuge from '../assets/images/equip_centrifuge_1796558245987.jpg';
import imgSpectro from '../assets/images/equip_spectrophotometer_1796558247636.jpg';
import imgPcr from '../assets/images/equip_pcr_1796558247574.jpg';
import imgOscilloscope from '../assets/images/equip_oscilloscope_1796558248828.jpg';
import img3dPrinter from '../assets/images/equip_3d_printer_1796561610423.jpg';
import imgBalance from '../assets/images/equip_balance_1796561610194.jpg';
import imgUtm from '../assets/images/equip_utm_1796561610953.jpg';

const ASSET_MAP: Record<string, string> = {
  '/src/assets/images/equip_microscope_1796558246637.jpg': imgMicroscope,
  '/src/assets/images/equip_centrifuge_1796558245987.jpg': imgCentrifuge,
  '/src/assets/images/equip_spectrophotometer_1796558247636.jpg': imgSpectro,
  '/src/assets/images/equip_pcr_1796558247574.jpg': imgPcr,
  '/src/assets/images/equip_oscilloscope_1796558248828.jpg': imgOscilloscope,
  '/src/assets/images/equip_3d_printer_1796561610423.jpg': img3dPrinter,
  '/src/assets/images/equip_balance_1796561610194.jpg': imgBalance,
  '/src/assets/images/equip_utm_1796561610953.jpg': imgUtm,
  'svg:3d-printer': img3dPrinter,
  'svg:analytical-balance': imgBalance,
  'svg:utm': imgUtm,
};

interface InstrumentVisualProps {
  imageUrl?: string;
  name: string;
  code: string;
  className?: string;
}

export const InstrumentVisual: React.FC<InstrumentVisualProps> = ({
  imageUrl,
  name,
  code,
  className = 'w-full h-44',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const resolvedSrc = imageUrl ? ASSET_MAP[imageUrl] || imageUrl : imgMicroscope;

  if (resolvedSrc && !resolvedSrc.startsWith('svg:') && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#0B101B] ${className}`}>
        <img
          src={resolvedSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/75 via-transparent to-transparent pointer-events-none" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#0B101B] via-[#131B2E] to-[#0B101B] flex flex-col items-center justify-center border-b border-white/8 ${className}`}
    >
      <svg
        viewBox="0 0 240 140"
        className="w-48 h-28 text-[#84CC16]/85"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <pattern id="grid-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(99,102,241,0.12)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="240" height="140" fill="url(#grid-pattern)" />

        {imageUrl === 'svg:3d-printer' && (
          <g stroke="currentColor" strokeWidth="1.5">
            <rect x="64" y="20" width="112" height="96" rx="4" stroke="rgba(156,163,175,0.45)" />
            <line x1="76" y1="42" x2="164" y2="42" stroke="#84CC16" />
            <rect x="108" y="34" width="24" height="16" rx="2" fill="#111827" stroke="#84CC16" />
            <path d="M120 50 L120 62" stroke="#6366F1" />
            <polygon points="104,96 136,96 128,72 112,72" fill="rgba(132,204,22,0.14)" stroke="#84CC16" />
            <line x1="78" y1="100" x2="162" y2="100" stroke="rgba(156,163,175,0.6)" strokeWidth="2" />
          </g>
        )}

        {imageUrl === 'svg:analytical-balance' && (
          <g stroke="currentColor" strokeWidth="1.5">
            <rect x="74" y="24" width="92" height="58" rx="3" stroke="rgba(156,163,175,0.45)" />
            <rect x="64" y="82" width="112" height="32" rx="4" fill="#111827" stroke="rgba(156,163,175,0.6)" />
            <circle cx="120" cy="68" r="16" stroke="#84CC16" fill="rgba(132,204,22,0.1)" />
            <line x1="92" y1="74" x2="148" y2="74" stroke="#84CC16" strokeWidth="2" />
            <rect x="86" y="92" width="68" height="12" rx="2" fill="rgba(99,102,241,0.18)" stroke="#6366F1" />
          </g>
        )}

        {imageUrl === 'svg:utm' && (
          <g stroke="currentColor" strokeWidth="1.5">
            <rect x="68" y="18" width="104" height="12" rx="2" stroke="rgba(156,163,175,0.6)" />
            <rect x="62" y="106" width="116" height="14" rx="2" fill="#111827" stroke="rgba(156,163,175,0.6)" />
            <line x1="80" y1="30" x2="80" y2="106" stroke="rgba(156,163,175,0.5)" strokeWidth="3" />
            <line x1="160" y1="30" x2="160" y2="106" stroke="rgba(156,163,175,0.5)" strokeWidth="3" />
            <rect x="76" y="54" width="88" height="12" rx="2" fill="#111827" stroke="#84CC16" />
            <line x1="120" y1="66" x2="120" y2="106" stroke="#6366F1" strokeDasharray="3 2" />
            <rect x="114" y="76" width="12" height="20" fill="rgba(132,204,22,0.18)" stroke="#84CC16" />
          </g>
        )}

        {(!imageUrl || !imageUrl.startsWith('svg:')) && (
          <g>
            <circle cx="120" cy="70" r="34" stroke="rgba(132,204,22,0.35)" strokeWidth="1.5" />
            <Cpu className="text-[#84CC16]" x="108" y="58" width="24" height="24" />
          </g>
        )}
      </svg>
      <span className="mt-1 text-[11px] font-mono tracking-wider text-[#9CA3AF]">{code}</span>
    </div>
  );
};
