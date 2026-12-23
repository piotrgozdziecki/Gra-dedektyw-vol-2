'use client';

import { motion } from 'motion/react';
import { User, ShieldAlert, Zap } from 'lucide-react';

interface NoirPortraitAnimatorProps {
  name: string;
  role?: string;
  tension?: number; // 0 - 100
  isSuspect?: boolean;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function NoirPortraitAnimator({
  name,
  role = 'Świadek / Podejrzany',
  tension = 30,
  isSuspect = true,
  avatarUrl,
  size = 'md',
}: NoirPortraitAnimatorProps) {
  const isHighTension = tension >= 65;

  const sizeClasses = {
    sm: 'h-12 w-12',
    md: 'h-20 w-20',
    lg: 'h-28 w-28',
  }[size];

  return (
    <div className="relative flex flex-col items-center gap-2">
      <div className={`relative overflow-hidden rounded-xl border ${
        isHighTension ? 'border-red-500/80 shadow-[0_0_20px_rgba(239,68,68,0.35)]' : 'border-amber-500/40 shadow-[0_0_15px_rgba(212,168,83,0.15)]'
      } bg-zinc-950 ${sizeClasses}`}>
        {/* Subtle breathing scale animation */}
        <motion.div
          animate={{
            scale: [1, 1.03, 1],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-zinc-900 to-zinc-950"
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={name} referrerPolicy="no-referrer" className="h-full w-full object-cover grayscale contrast-125" />
          ) : (
            <User className={`h-1/2 w-1/2 ${isHighTension ? 'text-red-400' : 'text-amber-400/80'}`} />
          )}
        </motion.div>

        {/* Scanlines & Grain overlay */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.35)_50%)] bg-[length:100%_4px]" />
        <div className="absolute inset-0 pointer-events-none bg-radial from-transparent via-transparent to-black/60" />

        {/* Tension pulse indicator */}
        {isHighTension && (
          <motion.div
            animate={{ opacity: [0.3, 0.7, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600/80 text-[9px] text-white"
            title="Wysokie napięcie"
          >
            !
          </motion.div>
        )}
      </div>

      {size !== 'sm' && (
        <div className="text-center">
          <h4 className="font-mono-dossier text-xs font-bold uppercase tracking-wider text-zinc-200">
            {name}
          </h4>
          <p className="font-mono-dossier text-[9px] text-zinc-400">{role}</p>
        </div>
      )}
    </div>
  );
}
