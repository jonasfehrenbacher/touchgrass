import App from './app/App.svelte';
import './app/styles.css';
import { mount } from 'svelte';

if (import.meta.env.VITE_WINDOW_BACKGROUND_DEBUG === 'true') {
  document.documentElement.classList.add('touchgrass-debug-window-background');
}

const app = mount(App, {
  target: document.getElementById('app') as HTMLElement,
});

export default app;
