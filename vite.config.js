import {defineConfig} from 'vite';
import {oneColorPerTheme} from './theme-shades.js';

export default defineConfig({css:{postcss:{plugins:[oneColorPerTheme]}}});
