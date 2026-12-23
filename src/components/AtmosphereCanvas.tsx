'use client';

import { Component, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import heroDeskFallback from '@/src/assets/images/hero_noir_desk_1798042280390.jpg';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import type { ThemeSlug } from '@/src/types/game';

function NoirBackdropFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#09090b]"
    >
      <Image
        src={heroDeskFallback}
        alt=""
        fill
        priority
        sizes="100vw"
        referrerPolicy="no-referrer"
        className="object-cover opacity-55"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 68% 24%, rgba(217,119,6,0.22), transparent 54%), radial-gradient(ellipse at 28% 72%, rgba(185,28,28,0.14), transparent 52%), linear-gradient(180deg, rgba(9,9,11,0.45) 0%, rgba(9,9,11,0.82) 100%)',
        }}
      />
    </div>
  );
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  public state = { hasError: false };

  public static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  public render() {
    if (this.state.hasError) return <NoirBackdropFallback />;
    return this.props.children;
  }
}

const NoirDesk3DClient = dynamic(
  () => import('./NoirDesk3D').then((module) => module.NoirDesk3D),
  { ssr: false, loading: () => <NoirBackdropFallback /> }
);

interface AtmosphereCanvasProps {
  theme: ThemeSlug;
  tension?: number;
  stage?: NoirCameraStage;
  reducedMotion?: boolean;
  inspectMode?: boolean;
  /** Lighter scrim on title/inspect views so the live 3D room stays vibrant and legible */
  scrim?: 'title' | 'gameplay' | 'inspect';
}

export function AtmosphereCanvas({
  theme,
  tension = 18,
  stage = 'home',
  reducedMotion = false,
  inspectMode = false,
  scrim = 'gameplay',
}: AtmosphereCanvasProps) {
  const scrimBackground =
    scrim === 'inspect'
      ? 'radial-gradient(ellipse at 55% 45%, rgba(9,9,11,0) 0%, rgba(9,9,11,0.18) 72%, rgba(5,5,7,0.45) 100%)'
      : scrim === 'title'
        ? 'linear-gradient(90deg, rgba(6,6,9,0.88) 0%, rgba(6,6,9,0.68) 32%, rgba(6,6,9,0.16) 62%, rgba(6,6,9,0.08) 100%), linear-gradient(180deg, rgba(6,6,9,0.32) 0%, transparent 22%, transparent 76%, rgba(6,6,9,0.72) 100%)'
        : 'radial-gradient(ellipse at 50% 35%, rgba(9,9,11,0.32) 0%, rgba(9,9,11,0.68) 68%, rgba(5,5,7,0.86) 100%)';

  return (
    <>
      <SceneErrorBoundary>
        <NoirDesk3DClient
          theme={theme}
          tension={tension}
          stage={stage}
          reducedMotion={reducedMotion}
          inspectMode={inspectMode}
        />
      </SceneErrorBoundary>
      {scrim === 'title' ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300 bg-[linear-gradient(180deg,rgba(6,6,9,0.58)_0%,rgba(6,6,9,0.68)_36%,rgba(6,6,9,0.72)_62%,rgba(6,6,9,0.86)_100%)] md:bg-[linear-gradient(90deg,rgba(6,6,9,0.84)_0%,rgba(6,6,9,0.58)_34%,rgba(6,6,9,0.12)_62%,rgba(6,6,9,0.06)_100%)]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300"
          style={{ background: scrimBackground }}
        />
      )}
    </>
  );
}
