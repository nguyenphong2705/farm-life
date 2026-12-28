import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';

export default defineConfig(({mode}) => {
  // Vite embeds VITE_* values into browser assets. Refuse known privileged
  // Supabase credentials before a bundle can expose them.
  const exposed=loadEnv(mode,process.cwd(),'VITE_');
  for(const [name,value] of Object.entries(exposed)){
    let role='';
    try {const payload=value.split('.')[1];if(payload)role=String(JSON.parse(Buffer.from(payload,'base64url').toString('utf8')).role??'');} catch { /* Non-JWT values are normal. */ }
    if(value.startsWith('sb_secret_')||role==='service_role')throw new Error(`Refusing to bundle privileged credential in ${name}; use a publishable/anon key.`);
  }
  return {
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
      },
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /node_modules[\\/]three[\\/]build[\\/]/, priority: 30 },
            { name: 'three-addons', test: /node_modules[\\/]three[\\/]examples[\\/]jsm[\\/]/, priority: 20 },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
            { name: 'vendor', test: /node_modules[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
  };
});
