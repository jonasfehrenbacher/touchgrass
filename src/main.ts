import App from './app/App.svelte';
import './app/styles.css';
import { mount } from 'svelte';

const app = mount(App, {
  target: document.getElementById('app') as HTMLElement,
});

export default app;
