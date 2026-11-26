/**
 * Motor de Cálculo de Faturas de Cartão de Crédito em UTC estrito (ADR-004 / RF9).
 *
 * Regras de Competência:
 * - Se o dia da compra/parcela for MENOR que o `dia_fechamento`, a despesa entra no ciclo que fecha no próprio mês.
 * - Se o dia da compra/parcela for MAIOR OU IGUAL ao `dia_fechamento`, a fatura daquele mês já fechou,
 *   então a despesa entra no ciclo que fecha no mês seguinte.
 * - A data de vencimento da fatura ocorre no `dia_vencimento`:
 *   - Se `dia_vencimento > dia_fechamento`, vence no mesmo mês do fechamento.
 *   - Se `dia_vencimento <= dia_fechamento`, vence no mês subsequente ao fechamento.
 * - A `referencia` (`AAAA-MM`) da fatura corresponde ao ano e mês de seu VENCIMENTO.
 */

/**
 * Ajusta um dia (1..31) para não ultrapassar o último dia real daquele mês/ano em UTC.
 *
 * @param {number} ano
 * @param {number} mesOneBased (1..12)
 * @param {number} diaDesejado (1..31)
 * @returns {string} YYYY-MM-DD
 */
function formatarDataSeguraUTC(ano, mesOneBased, diaDesejado) {
  const ultimoDiaMes = new Date(Date.UTC(ano, mesOneBased, 0)).getUTCDate();
  const diaReal = Math.min(Number(diaDesejado), ultimoDiaMes);
  const yyyy = String(ano);
  const mm = String(mesOneBased).padStart(2, '0');
  const dd = String(diaReal).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Soma meses a um par (ano, mesOneBased) e retorna o novo par { ano, mes }.
 *
 * @param {number} ano
 * @param {number} mesOneBased (1..12)
 * @param {number} deltaMeses
 * @returns {{ ano: number, mes: number }}
 */
function adicionarMesAnoUTC(ano, mesOneBased, deltaMeses) {
  const indiceTotal = (ano * 12) + (mesOneBased - 1) + deltaMeses;
  const novoAno = Math.floor(indiceTotal / 12);
  const novoMes = (indiceTotal % 12) + 1;
  return { ano: novoAno, mes: novoMes };
}

/**
 * Calcula a fatura (referência AAAA-MM, dataFechamento e dataVencimento)
 * à qual um lançamento pertence.
 *
 * @param {string} dataLancamentoStr - formato 'YYYY-MM-DD'
 * @param {number} diaFechamento - inteiro 1..31
 * @param {number} diaVencimento - inteiro 1..31
 * @returns {{
 *   referencia: string,
 *   dataFechamento: string,
 *   dataVencimento: string
 * }}
 */
function calcularFatura(dataLancamentoStr, diaFechamento, diaVencimento) {
  const [anoCompra, mesCompra, diaCompra] = String(dataLancamentoStr).split('-').map(Number);

  // 1. Determina o mês/ano em que a fatura desta compra fecha
  let fechamentoAno = anoCompra;
  let fechamentoMes = mesCompra;

  if (diaCompra >= Number(diaFechamento)) {
    const proximo = adicionarMesAnoUTC(anoCompra, mesCompra, 1);
    fechamentoAno = proximo.ano;
    fechamentoMes = proximo.mes;
  }

  const dataFechamento = formatarDataSeguraUTC(fechamentoAno, fechamentoMes, diaFechamento);

  // 2. Determina o mês/ano em que esta fatura vence
  let vencimentoAno = fechamentoAno;
  let vencimentoMes = fechamentoMes;

  if (Number(diaVencimento) <= Number(diaFechamento)) {
    const proximoVenc = adicionarMesAnoUTC(fechamentoAno, fechamentoMes, 1);
    vencimentoAno = proximoVenc.ano;
    vencimentoMes = proximoVenc.mes;
  }

  const dataVencimento = formatarDataSeguraUTC(vencimentoAno, vencimentoMes, diaVencimento);
  const referencia = `${vencimentoAno}-${String(vencimentoMes).padStart(2, '0')}`;

  return {
    referencia,
    dataFechamento,
    dataVencimento,
  };
}

/**
 * Gera a lista de N referências mensais (`AAAA-MM`) a partir de uma referência inicial.
 *
 * @param {string} referenciaInicial - formato 'AAAA-MM'
 * @param {number} quantidadeMeses
 * @returns {string[]}
 */
function gerarReferenciasSubsequentes(referenciaInicial, quantidadeMeses) {
  const [anoBase, mesBase] = referenciaInicial.split('-').map(Number);
  const lista = [];

  for (let i = 0; i < quantidadeMeses; i++) {
    const { ano, mes } = adicionarMesAnoUTC(anoBase, mesBase, i);
    lista.push(`${ano}-${String(mes).padStart(2, '0')}`);
  }

  return lista;
}

/**
 * Calcula as datas exatas de fechamento e vencimento para uma referência (`AAAA-MM`) de um cartão.
 *
 * @param {string} referencia - 'AAAA-MM' (mês/ano do vencimento)
 * @param {number} diaFechamento
 * @param {number} diaVencimento
 * @returns {{ referencia: string, dataFechamento: string, dataVencimento: string }}
 */
function obterDatasDaReferencia(referencia, diaFechamento, diaVencimento) {
  const [vencAno, vencMes] = referencia.split('-').map(Number);
  const dataVencimento = formatarDataSeguraUTC(vencAno, vencMes, diaVencimento);

  let fechAno = vencAno;
  let fechMes = vencMes;

  if (Number(diaVencimento) <= Number(diaFechamento)) {
    const anterior = adicionarMesAnoUTC(vencAno, vencMes, -1);
    fechAno = anterior.ano;
    fechMes = anterior.mes;
  }

  const dataFechamento = formatarDataSeguraUTC(fechAno, fechMes, diaFechamento);

  return {
    referencia,
    dataFechamento,
    dataVencimento,
  };
}

module.exports = {
  calcularFatura,
  gerarReferenciasSubsequentes,
  obterDatasDaReferencia,
  formatarDataSeguraUTC,
  adicionarMesAnoUTC,
};

