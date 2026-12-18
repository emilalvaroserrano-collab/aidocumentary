import {defineConfig} from 'vite';
export default defineConfig({base:process.env.GITHUB_PAGES==='true'?'/aidocumentary/':'/',server:{host:'0.0.0.0',proxy:{'/api':{target:'http://localhost:4174',changeOrigin:true,ws:true}}},build:{target:'es2022',rollupOptions:{output:{manualChunks(id){if(id.includes('/node_modules/three/'))return 'three';}}}}});
