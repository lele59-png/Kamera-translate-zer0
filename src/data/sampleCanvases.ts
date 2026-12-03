import type {LangCode} from '../types/translator';

export interface SampleScene {
  id: string;
  title: string;
  subtitle: string;
  sourceLang: LangCode;
  renderToCanvas: () => HTMLCanvasElement;
}

function makeCanvas(width = 1080, height = 760): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export const SAMPLE_SCENES: SampleScene[] = [
  {
    id: 'airport-sign',
    title: 'Papan Bandara',
    subtitle: 'Inggris · Papan petunjuk publik',
    sourceLang: 'en',
    renderToCanvas: () => {
      const [canvas, ctx] = makeCanvas(1080, 760);
      // Dark architectural metal background
      ctx.fillStyle = '#113A2B';
      ctx.fillRect(0, 0, 1080, 760);

      // Subtle border frame
      ctx.strokeStyle = '#E5EFEA';
      ctx.lineWidth = 8;
      ctx.strokeRect(44, 44, 992, 672);

      // Top Emergency Exit bar
      ctx.fillStyle = '#0B281E';
      ctx.fillRect(72, 76, 936, 150);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText('EMERGENCY EXIT', 110, 168);

      // Middle rows
      ctx.fillStyle = '#FCD34D';
      ctx.font = 'bold 50px sans-serif';
      ctx.fillText('DEPARTURES', 110, 315);
      ctx.fillText('BAGGAGE CLAIM', 110, 415);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('DO NOT BLOCK', 110, 525);
      ctx.fillText('FREE WIFI', 110, 625);

      return canvas;
    },
  },
  {
    id: 'cafe-menu',
    title: 'Menu Kafe',
    subtitle: 'Inggris · Daftar makanan & minuman',
    sourceLang: 'en',
    renderToCanvas: () => {
      const [canvas, ctx] = makeCanvas(1080, 760);
      // Clean warm paper menu card
      ctx.fillStyle = '#F7F3EA';
      ctx.fillRect(0, 0, 1080, 760);

      ctx.strokeStyle = '#2B2620';
      ctx.lineWidth = 6;
      ctx.strokeRect(50, 50, 980, 660);

      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 58px sans-serif';
      ctx.fillText('BREAKFAST MENU', 110, 145);

      ctx.fillStyle = '#44403C';
      ctx.fillRect(110, 175, 860, 4);

      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('ICED LATTE', 110, 260);
      ctx.fillText('GREEN TEA', 110, 345);
      ctx.fillText('FRIED RICE', 110, 430);
      ctx.fillText('CHICKEN SOUP', 110, 515);

      ctx.fillStyle = '#991B1B';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText('CASH ONLY', 110, 625);

      return canvas;
    },
  },
  {
    id: 'pharmacy-label',
    title: 'Label Obat',
    subtitle: 'Inggris · Kemasan apotek & dosis',
    sourceLang: 'en',
    renderToCanvas: () => {
      const [canvas, ctx] = makeCanvas(1080, 760);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 1080, 760);

      ctx.fillStyle = '#0F4C81';
      ctx.fillRect(0, 0, 1080, 150);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 56px sans-serif';
      ctx.fillText('PHARMACY', 90, 96);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('TAKE ONE TABLET', 90, 255);
      ctx.fillText('THREE TIMES DAILY', 90, 345);
      ctx.fillText('AFTER MEAL', 90, 435);

      ctx.fillStyle = '#B91C1C';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText('WARNING', 90, 540);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText('KEEP OUT OF REACH OF CHILDREN', 90, 625);

      return canvas;
    },
  },
  {
    id: 'tokyo-station',
    title: 'Stasiun Tokyo',
    subtitle: 'Jepang · Papan arah stasiun',
    sourceLang: 'ja',
    renderToCanvas: () => {
      const [canvas, ctx] = makeCanvas(1080, 760);
      ctx.fillStyle = '#141820';
      ctx.fillRect(0, 0, 1080, 760);

      ctx.fillStyle = '#065F46';
      ctx.fillRect(60, 70, 960, 160);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 72px sans-serif';
      ctx.fillText('非常口', 110, 175);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 68px sans-serif';
      ctx.fillText('出口', 110, 340);
      ctx.fillText('改札口', 110, 460);
      ctx.fillText('お手洗い', 110, 580);

      return canvas;
    },
  },
];
