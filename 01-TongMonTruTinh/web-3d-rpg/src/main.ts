import './ui/fonts/fonts.css';
import './ui/styles.css';
import { GameApp } from './game/gameApp';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiLayer = document.getElementById('ui-layer') as HTMLElement;

const app = new GameApp(canvas, uiLayer);
if (import.meta.env.DEV) (window as unknown as { __app: GameApp }).__app = app;
void app.init();
if (import.meta.env.DEV && new URLSearchParams(location.search).has('fx')) {
  void import('./dev/effectViewer').then(async ({ openEffectViewer }) => {
    (window as unknown as { __fx: unknown }).__fx = await openEffectViewer(app);
  });
}
if (import.meta.env.DEV && new URLSearchParams(location.search).has('capture')) {
  void import('./dev/zoneCapture').then(async ({ openZoneCapture }) => {
    const label = new URLSearchParams(location.search).get('capture') || 'latest';
    (window as unknown as { __capture: unknown }).__capture = await openZoneCapture(app, label);
  });
}
