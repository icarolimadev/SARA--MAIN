/* importaçoes dos script de utilidades para atualizar a data e semana da sessão de cardapio*/
import { preencherFiltroDeAno } from "../utils/dataUtils.js";
import { atualizarSemanaCardapio } from "../utils/dataUtils.js";


export function enter(container) {
  const controller = new AbortController();

  preencherFiltroDeAno();
  atualizarSemanaCardapio();




  return () => {
    controller.abort();
  }
}
