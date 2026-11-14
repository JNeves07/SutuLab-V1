import { SkinSutApp } from './app.js';

const canvas = document.getElementById('scene');

function showFatal(message) {
  const overlay = document.getElementById('overlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <section class="panel start-panel">
      <header class="start-head">
        <div class="logo">SKINSUT<span>VR</span></div>
        <p class="tagline">Não foi possível iniciar o simulador</p>
      </header>
      <div class="start-copy">
        <h1>Seu navegador não conseguiu criar o contexto 3D</h1>
        <p>${message}</p>
        <ul class="feature-list">
          <li>Use Chrome, Edge ou Firefox atualizados.</li>
          <li>Ative a aceleração de hardware nas configurações do navegador.</li>
          <li>Atualize o driver de vídeo e recarregue a página.</li>
        </ul>
      </div>
    </section>`;
}

try {
  // WebGL é obrigatório para a cena 3D. Falhamos com uma mensagem clara em vez
  // de deixar a tela preta para quem está em um PC modesto.
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) {
    showFatal('O navegador não oferece WebGL. Sem ele, o laboratório 3D não pode ser renderizado.');
  } else {
    window.skinsut = new SkinSutApp({ canvas });
  }
} catch (error) {
  console.error('[SKINSUT] Falha ao iniciar:', error);
  showFatal(`Erro técnico: ${error?.message ?? error}`);
}
