// Seleção de estagiários: o que se guarda e as regras de classificação e alocação.
// Tudo aqui é função pura, sem banco: dá para conferir e testar a regra sozinha
// (npm run test:selecao).
//
// A regra, como combinada para 2027:
//   • cada unidade tem 3 vagas de educação ambiental, 1 de mídia e 1 de planejamento
//   • educação ambiental e mídia são de Meio Ambiente; planejamento é só de Informática
//   • a classificação é pelo CRE, do maior para o menor; desempata a maior idade e, depois, sorteio
//   • o 3º ano de Meio Ambiente tem prioridade e vai primeiro para as escolas; o 2º ano, para os CIEIs
//   • ninguém é mandado para uma unidade que não escolheu: sem vaga nas opções, fica na reserva
//   • vaga de mídia que nenhum candidato de Meio Ambiente quis vai para a lista de espera de Informática
//
// O que fica no banco (Firestore do site, projeto site-asa-verde):
//   selecao_config/atual      a configuração abaixo (leitura pública: é o que a página mostra)
//   selecao_inscricoes/{email} uma inscrição por aluno; resultado, ajuste e sorteio são da gestão
//   selecao_cre/{matricula}    a lista de CRE (só a gestão lê)

export const ROTULO_CURSO = { "meio-ambiente": "Meio Ambiente", informatica: "Informática" };
export const ROTULO_FUNCAO = { ambiental: "Educação ambiental", midia: "Mídia", planejamento: "Planejamento" };
export const ROTULO_TIPO = { escola: "Escola", ciei: "CIEI" };
export const VAGAS_PADRAO = { ambiental: 3, midia: 1, planejamento: 1 };
export const ROTULO_ETAPA = {
  preparacao: "Em preparação",
  preliminar: "Resultado preliminar publicado",
  final: "Resultado final publicado",
};

/** Identificador estável a partir do nome (o mesmo formato usado no app de relatórios). */
export function slug(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

/**
 * Configuração da seleção. As unidades e as vagas ficam aqui dentro, para a gestão
 * acrescentar ou tirar unidades sem mexer no código.
 * unidade: { id, nome, tipo: "escola" | "ciei", bairro, vagas: { ambiental, midia, planejamento }, ativa }
 */
export function selecaoPadrao(ano, unidades = []) {
  return {
    ano,
    edital: `Edital nº __/${ano} – Direção-Geral`,
    linkEdital: "",
    aberta: false,
    abreEm: "",
    fechaEm: "",
    /** Início e fim das inscrições em milissegundos: é o que as regras do banco conferem. */
    abreMs: 0,
    fechaMs: 0,
    /** Datas do cronograma mostradas na página (texto livre no formato AAAA-MM-DD). */
    datas: { homologadas: "", preliminar: "", recurso: "", final: "" },
    unidades: unidades.map(u => ({ ...u, vagas: { ...VAGAS_PADRAO, ...(u.vagas || {}) }, ativa: u.ativa !== false })),
    etapa: "preparacao",
    assinaNome: "",
    assinaCargo: "Diretor-Geral – IFPB/Campus Santa Rita",
    assinaPortaria: "",
  };
}

// ── Vagas ────────────────────────────────────────────────────────────────────

export const unidadesDaSelecao = s => (s?.unidades || []).filter(u => u.ativa !== false);
export const vagasDe = u => ({ ...VAGAS_PADRAO, ...(u?.vagas || {}) });

export function totalDeVagas(s) {
  const t = { ambiental: 0, midia: 0, planejamento: 0, total: 0 };
  for (const u of unidadesDaSelecao(s)) {
    const v = vagasDe(u);
    t.ambiental += v.ambiental;
    t.midia += v.midia;
    t.planejamento += v.planejamento;
  }
  t.total = t.ambiental + t.midia + t.planejamento;
  return t;
}

/** As inscrições estão abertas agora? (a mesma conta que as regras do banco fazem) */
export function inscricoesAbertas(s, agora = Date.now()) {
  return !!s && s.aberta === true && (!s.abreMs || agora >= s.abreMs) && agora <= (s.fechaMs || 0);
}

/** Grupo de unidades onde o candidato tem prioridade: 3º ano nas escolas, 2º ano nos CIEIs. Informática não tem grupo. */
export function grupoDoCandidato(curso, ano) {
  if (curso !== "meio-ambiente") return null;
  return ano === 3 ? "escola" : "ciei";
}

/** Deixa as opções na ordem que a regra pede: primeiro as do grupo do candidato, depois as demais, sem repetir. */
export function arrumarOpcoes(opcoes, curso, ano, unidades) {
  const unicas = [...new Set(opcoes)].filter(id => unidades.some(u => u.id === id));
  const grupo = grupoDoCandidato(curso, ano);
  if (!grupo) return unicas;
  const tipo = id => unidades.find(u => u.id === id).tipo;
  return [...unicas.filter(id => tipo(id) === grupo), ...unicas.filter(id => tipo(id) !== grupo)];
}

/** Bairros onde há unidade, para o candidato marcar o seu (ajuda a ordenar; não entra na classificação). */
export const bairrosDasUnidades = unidades => [...new Set(unidades.map(u => (u.bairro || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

// ── Leitura da lista de CRE (texto copiado de PDF ou planilha, CSV) ──────────
// Lê linhas com matrícula, nome e CRE em qualquer ordem e com qualquer separador.

const numero = (t) => Number(t.replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
export function lerListaCre(texto) {
  const linhas = new Map();
  const ignoradas = [];
  for (const bruta of texto.split(/\r?\n/)) {
    const l = bruta.replace(/"/g, " ").trim();
    if (!l)
      continue;
    const mat = l.match(/(?<!\d)\d{9,14}(?!\d)/);
    if (!mat)
      continue;
    const resto = (l.slice(0, mat.index) + " ".repeat(mat[0].length) + l.slice(mat.index + mat[0].length)).replace(/[;\t|]/g, " ").replace(/(?<!\d),|,(?!\d)/g, " ");
    const m = resto.match(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[ .'’-]+[A-Za-zÀ-ÖØ-öø-ÿ]+)+/);
    const nome = m ? m[0] : "";
    const fimNome = m ? m.index + m[0].length : 0;
    const nums = [...resto.matchAll(/(?<![\d.,])\d{1,3}(?:[.,]\d{1,3})?(?![\d.,])/g)].map((m2) => ({ v: numero(m2[0]), i: m2.index, dec: /[.,]/.test(m2[0]) })).filter((n) => n.v >= 0 && n.v <= 100);
    const depois = nums.filter((n) => n.i >= fimNome);
    const cre = (depois.find((n) => n.dec) || depois[0] || nums.filter((n) => n.dec).pop() || nums.pop())?.v;
    if (!nome || cre === void 0) {
      ignoradas.push(bruta.trim());
      continue;
    }
    linhas.set(mat[0], { matricula: mat[0], nome: nome.replace(/\s+/g, " ").trim(), cre });
  }
  return { linhas: [...linhas.values()], ignoradas };
}
export const ROTULO_GRUPO = { ma3: "Meio Ambiente, 3º ano", ma2: "Meio Ambiente, 2º ano", inf: "Informática" };
export const grupoDaLista = (i) => i.curso === "informatica" ? "inf" : i.ano === 3 ? "ma3" : "ma2";
const FUNCOES = ["ambiental", "midia", "planejamento"];
const cmpNome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR");
// ── Classificação e alocação ─────────────────────────────────────────────────

export function alocar(inscricoes, cre, s) {
  const participam = unidadesDaSelecao(s);
  const tipoDe = new Map(participam.map((u) => [u.id, u.tipo]));
  const livres = new Map(participam.map((u) => [u.id, { ...vagasDe(u) }]));
  const avisos = [];
  const linhas = inscricoes.map((insc) => ({
    insc,
    grupo: grupoDaLista(insc),
    cre: cre.get(insc.matricula) ?? null,
    classificacao: null,
    situacao: insc.situacao === "indeferida" ? "indeferida" : insc.situacao === "desistente" ? "desistente" : "pendente"
  }));
  const concorrem = linhas.filter((l) => l.situacao === "pendente" && l.cre !== null);
  const ordem = (a, b) => b.cre - a.cre || (a.insc.nascimento || "9999").localeCompare(b.insc.nascimento || "9999") || (a.insc.sorteio ?? Infinity) - (b.insc.sorteio ?? Infinity) || cmpNome(a.insc, b.insc);
  const lista = { ma3: [], ma2: [], inf: [] };
  for (const l of concorrem)
    lista[l.grupo].push(l);
  for (const g of ["ma3", "ma2", "inf"]) {
    lista[g].sort(ordem);
    lista[g].forEach((l, i) => {
      const ant = lista[g][i - 1];
      if (ant && ant.cre === l.cre && ant.insc.nascimento === l.insc.nascimento && (ant.insc.sorteio ?? null) === (l.insc.sorteio ?? null))
        avisos.push(`Empate entre ${ant.insc.nome} e ${l.insc.nome} (${ROTULO_GRUPO[g]}): mesmo CRE e mesma data de nascimento. Registre a ordem do sorteio.`);
    });
  }
  [...lista.ma3, ...lista.ma2].forEach((l, i) => l.classificacao = i + 1);
  lista.inf.forEach((l, i) => l.classificacao = i + 1);
  for (const l of concorrem)
    l.situacao = "reserva";
  const semCre = linhas.filter((l) => l.situacao === "pendente");
  if (semCre.length)
    avisos.push(`${semCre.length === 1 ? "1 inscrição está" : semCre.length + " inscrições estão"} sem CRE: confira a matrícula ou importe a lista.`);
  const por = (l, unidadeId, funcao, manual = false) => {
    l.situacao = "alocado";
    l.unidadeId = unidadeId;
    l.funcao = funcao;
    l.manual = manual || void 0;
    const i = l.insc.opcoes.indexOf(unidadeId);
    l.opcao = i >= 0 ? i + 1 : void 0;
    const v = livres.get(unidadeId);
    if (v)
      v[funcao] -= 1;
  };
  for (const l of linhas) {
    const a = l.insc.ajuste;
    if (!a || l.situacao === "indeferida" || l.situacao === "desistente")
      continue;
    if (!livres.has(a.unidadeId)) {
      avisos.push(`O ajuste de ${l.insc.nome} aponta para uma unidade que não está nesta seleção.`);
      continue;
    }
    por(l, a.unidadeId, a.funcao, true);
    if (livres.get(a.unidadeId)[a.funcao] < 0)
      avisos.push(`O ajuste de ${l.insc.nome} passou do número de vagas da unidade.`);
  }
  const tentar = (l, unidadeId, funcoes) => {
    const v = livres.get(unidadeId);
    if (!v)
      return false;
    for (const f of funcoes)
      if (v[f] > 0) {
        por(l, unidadeId, f);
        return true;
      }
    return false;
  };
  const rodada = (fila, filtro, funcoes) => {
    for (const l of fila) {
      if (l.situacao !== "reserva")
        continue;
      for (const id of l.insc.opcoes)
        if (filtro(id) && tentar(l, id, funcoes(l)))
          break;
    }
  };
  const doMeioAmbiente = (l) => {
    const pref = l.insc.funcao === "midia" ? "midia" : "ambiental";
    return l.insc.aceitaOutra ? [pref, pref === "midia" ? "ambiental" : "midia"] : [pref];
  };
  const escola = (id) => tipoDe.get(id) === "escola";
  const ciei = (id) => tipoDe.get(id) === "ciei";
  rodada(lista.ma3, escola, doMeioAmbiente);
  rodada(lista.ma3, ciei, doMeioAmbiente);
  rodada(lista.ma2, ciei, doMeioAmbiente);
  rodada(lista.ma2, escola, doMeioAmbiente);
  rodada(lista.inf, () => true, () => ["planejamento"]);
  rodada(lista.inf.filter((l) => l.insc.aceitaOutra), () => true, () => ["midia"]);
  const quadro = participam.map((u) => ({
    unidade: u,
    vagas: vagasDe(u),
    equipe: linhas.filter((l) => l.situacao === "alocado" && l.unidadeId === u.id).sort((a, b) => FUNCOES.indexOf(a.funcao) - FUNCOES.indexOf(b.funcao) || (b.cre ?? -1) - (a.cre ?? -1)),
    livres: livres.get(u.id)
  }));
  const abertas = quadro.reduce((n, q) => n + FUNCOES.reduce((m, f) => m + Math.max(0, q.livres[f]), 0), 0);
  if (abertas && concorrem.length)
    avisos.push(`${abertas === 1 ? "Ficou 1 vaga aberta" : `Ficaram ${abertas} vagas abertas`}: nenhum candidato da reserva escolheu essas unidades. A coordenação pode oferecê-las e registrar o aceite como ajuste.`);
  const peso = { alocado: 0, reserva: 1, pendente: 2, indeferida: 3, desistente: 4 };
  linhas.sort((a, b) => (a.grupo === b.grupo ? 0 : a.grupo === "inf" ? 1 : b.grupo === "inf" ? -1 : 0) || (a.classificacao ?? 9999) - (b.classificacao ?? 9999) || peso[a.situacao] - peso[b.situacao] || cmpNome(a.insc, b.insc));
  return { linhas, quadro, avisos };
}
/** O que vai gravado na inscrição quando o resultado é publicado. */
export function resultadoDe(l, em) {
  const r = { classificacao: l.classificacao, cre: l.cre, situacao: l.situacao, em };
  if (l.unidadeId)
    r.unidadeId = l.unidadeId;
  if (l.funcao)
    r.funcao = l.funcao;
  if (l.opcao)
    r.opcao = l.opcao;
  if (l.manual)
    r.manual = true;
  return r;
}
