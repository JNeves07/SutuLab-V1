import { defineConfig } from 'vite';

// Caminhos relativos funcionam tanto em localhost quanto em GitHub Pages
// (inclusive quando o site fica em https://usuario.github.io/repositorio/).
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
  },
  server: {
    // O ZIP de distribuição é reescrito com frequência; observá-lo derruba o
    // Vite com EBUSY no Windows durante a regeneração.
    watch: { ignored: ['**/*.zip'] },
  },
});
