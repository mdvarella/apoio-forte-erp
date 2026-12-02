import type { MetadataRoute } from 'next';

/** Manifesto PWA: permite "Adicionar à Tela de Início" no iPhone e instalar no Android/desktop. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'APOIO FORTE ERP',
    short_name: 'Apoio Forte',
    description: 'Gestão de locação de veículos, máquinas e equipamentos.',
    lang: 'pt-BR',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#0B1F33',
    theme_color: '#0B1F33',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
