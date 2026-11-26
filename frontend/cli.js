require('dotenv').config();
const readline = require('readline');

if (!process.env.PORT && !process.env.API_URL) {
  throw new Error('Defina PORT ou API_URL no arquivo .env.');
}

const BASE_URL = process.env.API_URL || `http://localhost:${process.env.PORT}`;

let sessao = {
  token: null,
  usuario: null,
};

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function perguntar(texto) {
  return new Promise((resolve) => {
    rl.question(texto, (resposta) => {
      resolve(resposta.trim());
    });
  });
}

async function pausar() {
  await perguntar('\nPressione ENTER para continuar...');
}

function cabecalho(titulo) {
  console.log('\n------------------------------------------------------------');
  console.log('FINANCAS API - TERMINAL');
  if (sessao.usuario) {
    console.log(`Usuario: ${sessao.usuario.nome} (${sessao.usuario.email})`);
  } else {
    console.log('Status: Nao autenticado');
  }
  if (titulo) {
    console.log(`Secao: ${titulo}`);
  }
  console.log('------------------------------------------------------------');
}

function formatarMoeda(valor) {
  const num = Number(valor) || 0;
  return `R$ ${num.toFixed(2)}`;
}

async function apiRequest(metodo, rota, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (sessao.token) {
    headers['Authorization'] = `Bearer ${sessao.token}`;
  }

  const options = { method: metodo, headers };
  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const res = await fetch(`${BASE_URL}${rota}`, options);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: {
        erro: `Falha ao conectar em ${BASE_URL}. Verifique se o servidor esta ativo.`,
      },
    };
  }
}

async function garantirServidorAtivo() {
  const check = await apiRequest('GET', '/health');
  if (check.ok) return;

  try {
    require('./server.js');
    await new Promise((r) => setTimeout(r, 400));
  } catch {
    // Servidor ja ativo
  }
}

// 1. AUTENTICACAO

async function menuLoginManual() {
  cabecalho('LOGIN');
  const email = await perguntar('E-mail: ');
  const senha = await perguntar('Senha: ');

  const res = await apiRequest('POST', '/auth/login', { email, senha });
  if (res.ok) {
    sessao.token = res.data.token;
    sessao.usuario = res.data.usuario;
    console.log(`\nLogin efetuado com sucesso. Usuario: ${sessao.usuario.nome}`);
  } else {
    console.log(`\nErro (${res.status}): ${res.data.erro}`);
  }
  await pausar();
}

async function menuCadastroUsuario() {
  cabecalho('CADASTRO DE USUARIO');
  const nome = await perguntar('Nome completo: ');
  const email = await perguntar('E-mail: ');
  const cpf = await perguntar('CPF (11 digitos): ');
  const senha = await perguntar('Senha (min. 6 caracteres): ');

  const res = await apiRequest('POST', '/auth/cadastro', { nome, email, cpf, senha });
  if (res.ok) {
    console.log(`\n${res.data.mensagem}`);
    console.log(`ID: ${res.data.usuario.id} | Nome: ${res.data.usuario.nome} | CPF: ${res.data.usuario.cpf}`);

    const autoLogin = await apiRequest('POST', '/auth/login', { email, senha });
    if (autoLogin.ok) {
      sessao.token = autoLogin.data.token;
      sessao.usuario = autoLogin.data.usuario;
      console.log('Sessao iniciada.');
    }
  } else {
    console.log(`\nErro (${res.status}): ${res.data.erro}`);
  }
  await pausar();
}

async function menuVerPerfil() {
  cabecalho('PERFIL DO USUARIO');
  const res = await apiRequest('GET', '/auth/me');
  if (res.ok) {
    const u = res.data.usuario;
    console.log(`ID:        ${u.id}`);
    console.log(`Nome:      ${u.nome}`);
    console.log(`E-mail:    ${u.email}`);
    console.log(`CPF:       ${u.cpf}`);
    console.log(`Criado em: ${u.criado_em}`);
  } else {
    console.log(`Erro (${res.status}): ${res.data.erro}`);
  }
  await pausar();
}

// 2. CATEGORIAS

async function menuCategorias() {
  while (true) {
    cabecalho('CATEGORIAS');
    console.log('1 - Listar todas as categorias');
    console.log('2 - Filtrar categorias por tipo (entrada / saida)');
    console.log('3 - Criar categoria');
    console.log('4 - Editar categoria');
    console.log('5 - Excluir categoria');
    console.log('0 - Voltar\n');

    const op = await perguntar('Opcao: ');
    if (op === '0') break;

    if (op === '1' || op === '2') {
      let query = '';
      if (op === '2') {
        const tipo = await perguntar('Tipo (entrada / saida): ');
        query = `?tipo=${encodeURIComponent(tipo)}`;
      }
      const res = await apiRequest('GET', `/categorias${query}`);
      if (res.ok) {
        console.log('');
        if (res.data.categorias.length === 0) {
          console.log('Nenhuma categoria encontrada.');
        } else {
          for (const c of res.data.categorias) {
            console.log(`ID: ${c.id} | Nome: ${c.nome} | Tipo: ${c.tipo}`);
          }
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '3') {
      const nome = await perguntar('Nome da categoria: ');
      const tipo = await perguntar('Tipo (entrada / saida): ');
      const res = await apiRequest('POST', '/categorias', { nome, tipo });
      if (res.ok) {
        console.log(`\n${res.data.mensagem} (ID: ${res.data.categoria.id})`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '4') {
      const id = await perguntar('ID da categoria: ');
      const nome = await perguntar('Novo nome: ');
      const tipo = await perguntar('Novo tipo (entrada / saida): ');
      const res = await apiRequest('PUT', `/categorias/${id}`, { nome, tipo });
      if (res.ok) {
        console.log(`\n${res.data.mensagem}`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '5') {
      const id = await perguntar('ID da categoria a excluir: ');
      const res = await apiRequest('DELETE', `/categorias/${id}`);
      if (res.ok) {
        console.log(`\n${res.data.mensagem}`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    }
  }
}

// 3. FONTES E DESTINOS

async function menuFontesDestinos() {
  while (true) {
    cabecalho('FONTES E DESTINOS');
    console.log('1 - Listar fontes e cartoes');
    console.log('2 - Criar Conta / Dinheiro / Outros');
    console.log('3 - Criar Cartao de Credito');
    console.log('4 - Editar Fonte/Destino');
    console.log('5 - Excluir Fonte/Destino');
    console.log('0 - Voltar\n');

    const op = await perguntar('Opcao: ');
    if (op === '0') break;

    if (op === '1') {
      const res = await apiRequest('GET', '/fontes-destinos');
      if (res.ok) {
        console.log('');
        if (res.data.fontesDestinos.length === 0) {
          console.log('Nenhuma fonte/destino encontrada.');
        } else {
          for (const f of res.data.fontesDestinos) {
            const extra =
              f.tipo === 'cartao_credito'
                ? ` | Fechamento: ${f.dia_fechamento} | Vencimento: ${f.dia_vencimento} | Limite: ${formatarMoeda(f.limite)}`
                : '';
            console.log(`ID: ${f.id} | Nome: ${f.nome} | Tipo: ${f.tipo}${extra}`);
          }
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '2') {
      const nome = await perguntar('Nome da Fonte: ');
      const tipo = await perguntar('Tipo (conta / dinheiro / outros): ');
      const res = await apiRequest('POST', '/fontes-destinos', { nome, tipo });
      if (res.ok) {
        console.log(`\n${res.data.mensagem} (ID: ${res.data.fonteDestino.id})`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '3') {
      const nome = await perguntar('Nome do Cartao: ');
      const dia_fechamento = Number(await perguntar('Dia de Fechamento (1 a 31): '));
      const dia_vencimento = Number(await perguntar('Dia de Vencimento (1 a 31): '));
      const limite = Number(await perguntar('Limite Total: '));

      const res = await apiRequest('POST', '/fontes-destinos', {
        nome,
        tipo: 'cartao_credito',
        dia_fechamento,
        dia_vencimento,
        limite,
      });

      if (res.ok) {
        console.log(`\n${res.data.mensagem} (ID: ${res.data.fonteDestino.id})`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '4') {
      const id = await perguntar('ID da Fonte/Destino: ');
      const nome = await perguntar('Novo Nome: ');
      const tipo = await perguntar('Tipo (conta / cartao_credito / dinheiro / outros): ');
      const body = { nome, tipo };

      if (tipo === 'cartao_credito') {
        body.dia_fechamento = Number(await perguntar('Dia de Fechamento (1 a 31): '));
        body.dia_vencimento = Number(await perguntar('Dia de Vencimento (1 a 31): '));
        body.limite = Number(await perguntar('Limite Total: '));
      }

      const res = await apiRequest('PUT', `/fontes-destinos/${id}`, body);
      if (res.ok) {
        console.log(`\n${res.data.mensagem}`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '5') {
      const id = await perguntar('ID da Fonte/Destino a excluir: ');
      const res = await apiRequest('DELETE', `/fontes-destinos/${id}`);
      if (res.ok) {
        console.log(`\n${res.data.mensagem}`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    }
  }
}

// 4. LANCAMENTOS

async function menuLancamentos() {
  while (true) {
    cabecalho('LANCAMENTOS FINANCEIROS');
    console.log('1 - Listar lancamentos');
    console.log('2 - Criar lancamento a vista');
    console.log('3 - Criar compra parcelada (Cartao de Credito)');
    console.log('4 - Editar lancamento');
    console.log('5 - Excluir lancamento');
    console.log('0 - Voltar\n');

    const op = await perguntar('Opcao: ');
    if (op === '0') break;

    if (op === '1') {
      const inicio = await perguntar('Data inicio [YYYY-MM-DD] (vazio = padrao): ');
      const fim = await perguntar('Data fim [YYYY-MM-DD] (vazio = padrao): ');
      const tipo = await perguntar('Tipo [entrada/saida] (vazio = todos): ');
      const pagina = await perguntar('Pagina (vazio = 1): ');

      const params = new URLSearchParams();
      if (inicio) params.set('inicio', inicio);
      if (fim) params.set('fim', fim);
      if (tipo) params.set('tipo', tipo);
      if (pagina) params.set('pagina', pagina);

      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest('GET', `/lancamentos${qs}`);

      if (res.ok) {
        const { lancamentos, paginacao, resumo, periodo } = res.data;
        console.log(`\nPeriodo: ${periodo.inicio} a ${periodo.fim}`);
        console.log(
          `Entradas: ${formatarMoeda(resumo.entradas)} | Saidas: ${formatarMoeda(resumo.saidas)} | Saldo: ${formatarMoeda(resumo.saldo)}`
        );
        console.log(
          `Pagina ${paginacao.pagina} de ${paginacao.totalPaginas} (Total: ${paginacao.totalRegistros} registros)\n`
        );

        if (lancamentos.length === 0) {
          console.log('Nenhum lancamento encontrado.');
        } else {
          for (const l of lancamentos) {
            console.log(
              `ID: ${l.id} | Data: ${l.data} | Tipo: ${l.tipo} | Desc: ${l.descricao} | Cat: ${l.categoria_nome} | Fonte: ${l.fonte_destino_nome} | Parc: ${l.parcela_atual}/${l.total_parcelas} | Valor: ${formatarMoeda(l.valor)}`
            );
          }
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '2' || op === '3') {
      const parcelado = op === '3';

      const [resCat, resFontes] = await Promise.all([
        apiRequest('GET', '/categorias'),
        apiRequest('GET', '/fontes-destinos'),
      ]);

      if (resCat.ok && resFontes.ok) {
        console.log('\nCategorias:');
        console.log(resCat.data.categorias.map((c) => `[${c.id}] ${c.nome} (${c.tipo})`).join(' | '));
        console.log('\nFontes/Destinos:');
        console.log(resFontes.data.fontesDestinos.map((f) => `[${f.id}] ${f.nome} (${f.tipo})`).join(' | '));
        console.log('');
      }

      const tipo = parcelado ? 'saida' : await perguntar('Tipo (entrada / saida): ');
      const categoriaId = Number(await perguntar('ID da Categoria: '));
      const fonteDestinoId = Number(await perguntar('ID da Fonte/Destino: '));
      const descricao = await perguntar('Descricao: ');
      const valor = Number(await perguntar('Valor Total: '));
      const data = await perguntar('Data [YYYY-MM-DD]: ');
      const parcelas = parcelado ? Number(await perguntar('Quantidade de Parcelas (2 a 120): ')) : 1;

      const res = await apiRequest('POST', '/lancamentos', {
        categoriaId,
        fonteDestinoId,
        tipo,
        descricao,
        valor,
        data,
        parcelas,
      });

      if (res.ok) {
        console.log(`\n${res.data.mensagem}`);
        for (const l of res.data.lancamentos) {
          console.log(
            `ID: ${l.id} | Data: ${l.data} | Parcela: ${l.parcela_atual}/${l.total_parcelas} | Valor: ${formatarMoeda(l.valor)} | Grupo: ${l.grupo_parcelamento || '-'}`
          );
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '4') {
      const id = await perguntar('ID do lancamento: ');
      const categoriaId = Number(await perguntar('Novo ID da Categoria: '));
      const fonteDestinoId = Number(await perguntar('Novo ID da Fonte/Destino: '));
      const tipo = await perguntar('Tipo (entrada / saida): ');
      const descricao = await perguntar('Nova Descricao: ');
      const valor = Number(await perguntar('Novo Valor: '));
      const data = await perguntar('Nova Data [YYYY-MM-DD]: ');

      const res = await apiRequest('PUT', `/lancamentos/${id}`, {
        categoriaId,
        fonteDestinoId,
        tipo,
        descricao,
        valor,
        data,
      });

      if (res.ok) {
        console.log(`\n${res.data.mensagem}`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '5') {
      const id = await perguntar('ID do lancamento a excluir: ');
      const todas = await perguntar('Excluir todas as parcelas do grupo? (s/N): ');
      const query = todas.toLowerCase() === 's' ? '?todasParcelas=true' : '';

      const res = await apiRequest('DELETE', `/lancamentos/${id}${query}`);
      if (res.ok) {
        console.log(`\n${res.data.mensagem} (Excluidos: ${res.data.excluidos})`);
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    }
  }
}

// 5. RELATORIOS E FATURAS

async function menuRelatorios() {
  while (true) {
    cabecalho('RELATORIOS E FATURAS');
    console.log('1 - Relatorio por Categoria');
    console.log('2 - Relatorio por Fonte/Destino');
    console.log('3 - Previsao de Faturas de Cartao');
    console.log('0 - Voltar\n');

    const op = await perguntar('Opcao: ');
    if (op === '0') break;

    if (op === '1') {
      const inicio = await perguntar('Data inicio [YYYY-MM-DD] (vazio = padrao): ');
      const fim = await perguntar('Data fim [YYYY-MM-DD] (vazio = padrao): ');

      const params = new URLSearchParams();
      if (inicio) params.set('inicio', inicio);
      if (fim) params.set('fim', fim);
      const qs = params.toString() ? `?${params.toString()}` : '';

      const res = await apiRequest('GET', `/relatorios/por-categoria${qs}`);

      if (res.ok) {
        const d = res.data;
        console.log(`\nPeriodo Atual: ${d.periodo.inicio} a ${d.periodo.fim} (${d.periodo.dias} dias)`);
        console.log(`Periodo Anterior: ${d.periodo_anterior_comparado.inicio} a ${d.periodo_anterior_comparado.fim}`);
        console.log(
          `Entradas: ${formatarMoeda(d.totais.entradas)} | Saidas: ${formatarMoeda(d.totais.saidas)} | Saldo: ${formatarMoeda(d.totais.saldo)}\n`
        );

        if (d.categorias.length === 0) {
          console.log('Nenhuma movimentacao encontrada.');
        } else {
          for (const c of d.categorias) {
            console.log(
              `Categoria: ${c.categoria_nome} (${c.tipo}) | Qtd: ${c.quantidade_lancamentos} | Total: ${formatarMoeda(c.total)} (${c.percentual_do_tipo}%) | Anterior: ${formatarMoeda(c.periodo_anterior.total)} | Variacao: ${c.periodo_anterior.variacao_percentual}%`
            );
          }
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '2') {
      const inicio = await perguntar('Data inicio [YYYY-MM-DD] (vazio = padrao): ');
      const fim = await perguntar('Data fim [YYYY-MM-DD] (vazio = padrao): ');

      const params = new URLSearchParams();
      if (inicio) params.set('inicio', inicio);
      if (fim) params.set('fim', fim);
      const qs = params.toString() ? `?${params.toString()}` : '';

      const res = await apiRequest('GET', `/relatorios/por-fonte-destino${qs}`);

      if (res.ok) {
        console.log('');
        for (const f of res.data.fontesDestinos) {
          console.log(
            `ID: ${f.fonte_destino_id} | Nome: ${f.nome} (${f.tipo}) | Qtd: ${f.quantidade_lancamentos} | Entradas: ${formatarMoeda(f.entradas)} | Saidas: ${formatarMoeda(f.saidas)} | Saldo: ${formatarMoeda(f.saldo)}`
          );
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    } else if (op === '3') {
      const meses = await perguntar('Meses a projetar [1-24] (vazio = 3): ');
      const qs = meses ? `?meses=${encodeURIComponent(meses)}` : '';
      const res = await apiRequest('GET', `/relatorios/faturas${qs}`);

      if (res.ok) {
        if (res.data.cartoes.length === 0) {
          console.log('\nNenhum cartao de credito cadastrado.');
        }
        for (const cartao of res.data.cartoes) {
          console.log(
            `\nCartao: ${cartao.nome} (Fechamento: dia ${cartao.dia_fechamento} | Vencimento: dia ${cartao.dia_vencimento})`
          );
          console.log(
            `Limite: ${formatarMoeda(cartao.limite)} | Utilizado: ${formatarMoeda(cartao.limiteUtilizado)} | Disponivel: ${formatarMoeda(cartao.limiteDisponivel)}`
          );
          for (const f of cartao.faturas) {
            console.log(
              `  Fatura ${f.referencia} | Fecha: ${f.dataFechamento} | Vence: ${f.dataVencimento} | Status: ${f.status} | Itens: ${f.itens.length} | Total: ${formatarMoeda(f.total)}`
            );
          }
        }
      } else {
        console.log(`\nErro (${res.status}): ${res.data.erro}`);
      }
      await pausar();
    }
  }
}

// 6. SAUDE FINANCEIRA

async function menuSaudeFinanceira() {
  cabecalho('SAUDE FINANCEIRA');
  const mes = await perguntar('Competencia [AAAA-MM] (vazio = mes atual): ');
  const qs = mes ? `?mes=${encodeURIComponent(mes)}` : '';

  const res = await apiRequest('GET', `/saude-financeira${qs}`);
  if (res.ok) {
    const d = res.data;
    const ind = d.indicadores;

    console.log(`\nCompetencia: ${d.competenciaAnalisada} | Score: ${d.scoreSaudeFinanceira}/100`);
    console.log(
      `Taxa de Poupanca: Renda ${formatarMoeda(ind.taxaPoupanca.rendaTotal)} | Despesas ${formatarMoeda(ind.taxaPoupanca.despesasTotais)} | Poupado ${formatarMoeda(ind.taxaPoupanca.saldoPoupado)} (${ind.taxaPoupanca.percentual}% - ${ind.taxaPoupanca.classificacao})`
    );
    console.log(
      `Cartoes: Limite Total ${formatarMoeda(ind.comprometimentoCartoes.limiteTotal)} | Em aberto ${formatarMoeda(ind.comprometimentoCartoes.totalFaturasNaoVencidas)} (${ind.comprometimentoCartoes.percentualLimiteUtilizado}%)`
    );
    console.log('Regra 50/30/20:');
    console.log(
      `  Necessidades (meta <= 50%): ${formatarMoeda(ind.distribuicao503020.necessidades.valor)} (${ind.distribuicao503020.necessidades.percentualRenda}%)`
    );
    console.log(
      `  Desejos      (meta <= 30%): ${formatarMoeda(ind.distribuicao503020.desejos.valor)} (${ind.distribuicao503020.desejos.percentualRenda}%)`
    );
    console.log(
      `  Poupanca     (meta >= 20%): ${formatarMoeda(ind.distribuicao503020.poupancaEInvestimentos.valor)} (${ind.distribuicao503020.poupancaEInvestimentos.percentualRenda}%)`
    );

    console.log('\nAlertas:');
    for (const a of d.alertas) {
      console.log(`- [${a.nivel.toUpperCase()}] (${a.indicador}): ${a.mensagem}`);
    }
  } else {
    console.log(`\nErro (${res.status}): ${res.data.erro}`);
  }
  await pausar();
}

// LOOP PRINCIPAL

async function iniciarMenuPrincipal() {
  await garantirServidorAtivo();

  while (true) {
    cabecalho('MENU PRINCIPAL');

    if (!sessao.token) {
      console.log('1 - Cadastrar usuario');
      console.log('2 - Login');
      console.log('0 - Sair\n');

      const op = await perguntar('Opcao: ');
      if (op === '1') await menuCadastroUsuario();
      else if (op === '2') await menuLoginManual();
      else if (op === '0') {
        rl.close();
        process.exit(0);
      }
    } else {
      console.log('1 - Categorias');
      console.log('2 - Fontes e Cartoes de Credito');
      console.log('3 - Lancamentos e Parcelamento');
      console.log('4 - Relatorios e Faturas');
      console.log('5 - Saude Financeira');
      console.log('6 - Perfil do Usuario');
      console.log('7 - Logout');
      console.log('0 - Sair\n');

      const op = await perguntar('Opcao: ');
      if (op === '1') await menuCategorias();
      else if (op === '2') await menuFontesDestinos();
      else if (op === '3') await menuLancamentos();
      else if (op === '4') await menuRelatorios();
      else if (op === '5') await menuSaudeFinanceira();
      else if (op === '6') await menuVerPerfil();
      else if (op === '7') {
        sessao = { token: null, usuario: null };
      } else if (op === '0') {
        rl.close();
        process.exit(0);
      }
    }
  }
}

iniciarMenuPrincipal();
