import {defineConfig} from 'vite';
export default defineConfig({server:{host:'0.0.0.0',proxy:{'/api':{target:'http://localhost:4174',changeOrigin:true,ws:true}}},build:{target:'es2022'}});
