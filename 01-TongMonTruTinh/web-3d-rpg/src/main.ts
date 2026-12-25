import './ui/fonts/fonts.css';
import './ui/styles.css';
import { GameApp } from './game/gameApp';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiLayer = document.getElementById('ui-layer') as HTMLElement;

const app = new GameApp(canvas, uiLayer);
if (import.meta.env.DEV) (window as unknown as { __app: GameApp }).__app = app;
void app.init();
