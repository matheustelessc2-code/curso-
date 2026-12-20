import { VerticalVideoPlayer } from './components/VerticalVideoPlayer';
import {
  COURSE_VIDEO_POSTER,
  COURSE_VIDEO_URL,
  KIWIFY_CHECKOUT_URL,
  PAGE_CONTENT,
} from './config';

export default function App() {
  return (
    <div className="relative min-h-[100svh] w-full overflow-x-hidden bg-[#101010] text-white flex flex-col items-center justify-between">
      {/* Subtle top warm ambient glow on the dark graphite canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(217,164,65,0.065),transparent_68%)]"
      />

      {/* Main centered conversion column with generous side breathing room on mobile */}
      <main className="relative z-10 w-full flex-1 flex flex-col items-center justify-center px-8 sm:px-10 pt-8 pb-6 sm:pt-12 sm:pb-8">
        <div className="w-full max-w-[336px] sm:max-w-[360px] flex flex-col items-center">
          {/* Título superior */}
          <header className="w-full text-center mb-6 sm:mb-7">
            <h1 className="font-display text-[1.55rem] sm:text-[1.85rem] font-bold leading-[1.2] tracking-[-0.015em] text-[#FAFAFA] text-balance">
              {PAGE_CONTENT.title}
            </h1>
            <p className="mt-2.5 text-[0.9375rem] sm:text-base leading-relaxed text-[#A3A3A3] text-balance">
              {PAGE_CONTENT.subtitle}
            </p>
          </header>

          {/* Vídeo principal vertical 9:16 com espaçamento lateral generoso */}
          <div className="w-full px-1 sm:px-0">
            <VerticalVideoPlayer
              videoUrl={COURSE_VIDEO_URL}
              posterUrl={COURSE_VIDEO_POSTER}
              title={PAGE_CONTENT.title}
            />
          </div>

          {/* Botão de compra fora do vídeo, imediatamente abaixo */}
          <div className="w-full mt-6 sm:mt-7 px-1 sm:px-0">
            <a
              href={KIWIFY_CHECKOUT_URL}
              rel="noopener noreferrer"
              className="flex items-center justify-center w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#D9A441] text-[#101010] font-display font-bold text-[0.9375rem] sm:text-base tracking-[0.03em] whitespace-nowrap shadow-[0_12px_32px_-8px_rgba(217,164,65,0.42)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#E4B252] hover:-translate-y-0.5 hover:shadow-[0_16px_38px_-8px_rgba(217,164,65,0.52)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101010]"
            >
              {PAGE_CONTENT.ctaLabel}
            </a>
          </div>
        </div>
      </main>

      {/* Rodapé discreto */}
      <footer className="relative z-10 w-full py-5 px-8 text-center">
        <p className="text-xs text-neutral-500 tracking-[0.01em]">
          {PAGE_CONTENT.footerText}
        </p>
      </footer>
    </div>
  );
}
