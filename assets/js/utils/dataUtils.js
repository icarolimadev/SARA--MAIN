/* Este arquivo contém funções utilitárias relacionadas a datas, como normalização, formatação e obtenção de semanas.
   Ele é importado e utilizado em outros arquivos, como cardapio.js, para manipular datas de forma consistente em toda a aplicação. */


/* Esta constante define os nomes dos meses em português, que são usados para exibir informações de datas na interface do usuário. */
const MESES_PT = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

/* Esta função normaliza uma data para o início do dia (00:00:00) para evitar problemas de fuso horário e comparações de datas. */

function normalizarDate(date) {
  const novaData = new Date(date);
  novaData.setHours(0, 0, 0, 0);
  return novaData;
}

/* Esta função formata uma data no formato "dd/mm" para exibição na página de cardápio.

function formataDataCurta(date) {
  const dia = String(date.getDate()).padStart(2, '0');
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}`;
}

/* Esta função retorna um array com as datas da semana atual (de segunda a sábado) com base na data fornecida.
   se nenhuma data for fornecida, ela usa a data atual. Ela é importada e chamada no arquivo cardapio.js para atualizar corretamente a semana exibida na página de cardápio. */

export function obterSemanaCardapio(referenceDate = new Date()) {
  const dataBase = normalizarDate(referenceDate);
  const diaSemana = dataBase.getDay();
  const diferencaParaSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;

  const segunda = new Date(dataBase);
  segunda.setDate(dataBase.getDate() + diferencaParaSegunda);

  return Array.from({ length: 6 }, (_, index) => {
    const proximaData = new Date(segunda);
    proximaData.setDate(segunda.getDate() + index);
    return normalizarDate(proximaData);
  });
}

/* Esta função preenche um elemento <select> com opções de anos, começando do ano atual e indo até o ano atual + range.
   Ela é importada e chamada nos arquivos que precisam de um filtro de ano, como cardapio.js. */

export function preencherFiltroDeAno(selectElement, { range = 5 } = {}) {
  if (!selectElement) return;

  const anoAtual = new Date().getFullYear();
  const options = [`<option value="" selected disabled>Ano</option>`];

  for (let ano = anoAtual + range; ano >= anoAtual; ano--) {
    options.push(`<option value="${ano}">${ano}</option>`);
  }

  selectElement.innerHTML = options.join('');
  selectElement.value = String(anoAtual);
}





/* Esta função atualiza os elementos da página com a data da semana atual e os dias correspondentes.
   Ela é importada e chamada no arquivo cardapio.js para garantir que a data seja atualizada sempre que a página for carregada. */
export function atualizarSemanaCardapio(referenceDate = new Date()) {
  if (typeof document === 'undefined') return;

  const semana = obterSemanaCardapio(referenceDate);
  const camposData = document.querySelectorAll('.cardapio-day__date');

  camposData.forEach((campo, index) => {
    const data = semana[index];
    if (data) {
      campo.textContent = formataDataCurta(data);
    }
  });

  const meta = document.querySelector('.cardapio-week__meta');
  if (!meta) return;

  const primeiraData = semana[0];
  const ultimaData = semana[semana.length - 1];
  const nomeMes = MESES_PT[primeiraData.getMonth()];
  const totalRefeicoes = document.querySelectorAll('.meal-card[data-meal-id]').length;
  const textoSingular = totalRefeicoes === 1;

  meta.innerHTML = `
    <strong>Semana de ${primeiraData.getDate()} a ${ultimaData.getDate()} de ${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}</strong>
    <span class="cardapio-week__count">· ${totalRefeicoes} refeiç${textoSingular ? 'ão' : 'ões'} cadastrada${textoSingular ? '' : 's'}</span>
  `;
}




