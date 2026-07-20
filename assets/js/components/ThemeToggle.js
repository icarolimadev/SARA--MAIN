/* ============================================
   THEME TOGGLE
   Alterna entre modo claro e escuro.
   Usa localStorage para lembrar a escolha do usuário
   mesmo depois de fechar o navegador.
   ============================================ */
export function initThemeToggle(){
    console.log ("foi chamada ")
const initThemeToggle = 'sara_tema';

function aplicarTemaSalvo() {
  const temaSalvo = localStorage.getItem(initThemeToggle);
  if (temaSalvo === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
}

function alternarTema() {
  const temaAtual = document.documentElement.getAttribute('data-theme');

  if (temaAtual === 'dark') {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem(initThemeToggle, 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem(initThemeToggle, 'dark');
  }
}

aplicarTemaSalvo();

  const botaoTema = document.getElementById('botao-tema');
  console.log ("foi chamado ")
  if (botaoTema) {
    botaoTema.addEventListener('click', alternarTema);
    console.log ("foi chamado ")
  }}