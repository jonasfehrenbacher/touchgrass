import App from './app/App.svelte';
import SettingsView from './app/views/default/SettingsView.svelte';
import './app/styles.css';
import { mount } from 'svelte';

if (import.meta.env.VITE_WINDOW_BACKGROUND_DEBUG === 'true') {
  document.documentElement.classList.add('touchgrass-debug-window-background');
}

const isSettingsWindow = new URLSearchParams(location.search).get('touchgrass_window') === 'settings';
const app = mount(isSettingsWindow ? SettingsView : App, {
  target: document.getElementById('app') as HTMLElement,
});

export default app;
