import './styles.css';
import { BraveSquareApp } from './app/BraveSquareApp.ts';

const container = document.querySelector<HTMLElement>('#app');
if (!container) throw new Error('#app container missing');
new BraveSquareApp(container);
