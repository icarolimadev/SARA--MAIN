/* ============================================
   LAYOUT LOADER
   Busca os arquivos universais de sidebar e topbar
   (views/html/layout/) e injeta dentro dos placeholders
   de qualquer página que os utilize.

   IMPORTANTE: fetch() só funciona com a página rodando
   num servidor local (ex: Live Server do VS Code).
   Abrir o HTML direto no navegador (file://) não funciona
   por causa da política de segurança CORS.
   ============================================ */

export function initlayout() {

  async function carregarLayout() {
    const sidebarPlaceholder = document.getElementById('sidebar-placeholder');
    const topbarPlaceholder = document.getElementById('topbar-placeholder');

    try {
      const [respostaSidebar, respostaTopbar] = await Promise.all([
        fetch('../layout/sidebar.html'),
        fetch('../layout/topbar.html')
      ]);

      const htmlSidebar = await respostaSidebar.text();
      const htmlTopbar = await respostaTopbar.text();

      if (sidebarPlaceholder) sidebarPlaceholder.innerHTML = htmlSidebar;
      if (topbarPlaceholder) topbarPlaceholder.innerHTML = htmlTopbar;

      // Avisa o resto do sistema que a sidebar/topbar já existem no DOM.
      // sidebar.js e themeToggle.js escutam esse evento.
      document.dispatchEvent(new Event('layoutCarregado'));

    } catch (erro) {
      console.error('[layoutLoader] Não foi possível carregar o layout (sidebar/topbar):', erro);
    }
  }

  
  carregarLayout();
}