/**
 * Configurações principais da Landing Page.
 * Edite as variáveis abaixo para conectar seu vídeo e o checkout da Kiwify.
 */

// Link direto para o checkout do curso na Kiwify
export const KIWIFY_CHECKOUT_URL = 'https://pay.kiwify.com.br/8I5z9Qk';

// URL do vídeo vertical (9:16) do curso
export const COURSE_VIDEO_URL = '/assets/aistudio/anuncio_renda_extra_62ec43e0.mp4';

// Capa opcional exibida antes da reprodução (vazio usa o próprio primeiro frame do vídeo)
export const COURSE_VIDEO_POSTER = '';

// Textos da página
export const PAGE_CONTENT = {
  title: 'Aprenda a criar animações incríveis',
  subtitle: 'Descubra como transformar suas ideias em vídeos animados.',
  ctaLabel: 'QUERO ACESSAR O CURSO',
  footerText: '© 2026 - Todos os direitos reservados.',
} as const;
