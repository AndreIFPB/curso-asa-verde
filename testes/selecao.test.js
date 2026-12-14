// Testes da regra da seleção. Rodam com o Node, sem instalar nada: npm run test:selecao
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { alocar, arrumarOpcoes, lerListaCre, selecaoPadrao } from "../src/selecao/regra.js";

const expect = valor => ({
  toBe: esperado => assert.equal(valor, esperado),
  toEqual: esperado => assert.deepEqual(valor, esperado),
  toBeNull: () => assert.equal(valor, null),
  toHaveLength: n => assert.equal(valor.length, n),
});

const U = (id, tipo) => ({ id, nome: id, tipo, bairro: "", ativa: true });
const unidades = [U("e1", "escola"), U("e2", "escola"), U("c1", "ciei")];
const s = selecaoPadrao(2027, unidades);
let n = 0;
const I = (nome, over = {}) => ({
  email: nome + "@academico.ifpb.edu.br",
  nome,
  matricula: String(2025e8 + ++n),
  curso: "meio-ambiente",
  ano: 3,
  nascimento: "2009-05-01",
  bairro: "",
  funcao: "ambiental",
  aceitaOutra: true,
  opcoes: ["e1"],
  ciente: true,
  criadoEm: "",
  atualizadoEm: "",
  ...over
});
const rodar = (lista, sel = s) => {
  const cre = new Map();
  for (const [i, c] of lista)
    if (c !== null)
      cre.set(i.matricula, c);
  const r = alocar(lista.map(([i]) => i), cre, sel);
  const de = (nome) => r.linhas.find((l) => l.insc.nome === nome);
  return { ...r, de, onde: (nome) => de(nome).situacao === "alocado" ? `${de(nome).unidadeId}/${de(nome).funcao}` : de(nome).situacao };
};
describe("classificação", () => {
  it("ordena por CRE; desempata a maior idade e depois o sorteio", () => {
    const r = rodar([
      [I("baixo"), 70],
      [I("alto"), 95],
      [I("novo", { nascimento: "2009-09-09" }), 80],
      [I("velho", { nascimento: "2008-01-01" }), 80],
      [I("sorteado2", { nascimento: "2009-03-03", sorteio: 2 }), 60],
      [I("sorteado1", { nascimento: "2009-03-03", sorteio: 1 }), 60]
    ]);
    expect(["alto", "velho", "novo", "baixo", "sorteado1", "sorteado2"].map((x) => r.de(x).classificacao)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.avisos.some((a) => a.startsWith("Empate"))).toBe(false);
  });
  it("avisa quando o empate ainda precisa de sorteio e quando falta CRE", () => {
    const r = rodar([[I("a"), 80], [I("b"), 80], [I("semcre"), null]]);
    expect(r.avisos.some((a) => a.startsWith("Empate entre"))).toBe(true);
    expect(r.de("semcre").situacao).toBe("pendente");
    expect(r.de("semcre").classificacao).toBeNull();
  });
  it("o 3º ano fica na frente do 2º na lista de Meio Ambiente; Informática tem lista própria", () => {
    const r = rodar([[I("segundo", { ano: 2, opcoes: ["c1"] }), 99], [I("terceiro"), 60], [I("info", { curso: "informatica", funcao: "planejamento" }), 50]]);
    expect([r.de("terceiro").classificacao, r.de("segundo").classificacao, r.de("info").classificacao]).toEqual([1, 2, 1]);
  });
});
describe("alocação", () => {
  it("segue a ordem das opções e respeita as 3 vagas de educação ambiental e 1 de mídia", () => {
    const r = rodar([
      [I("a"), 90],
      [I("b"), 89],
      [I("c"), 88],
      [I("d", { opcoes: ["e1", "e2"] }), 87],
      [I("e", { opcoes: ["e1", "e2"] }), 86],
      [I("f", { aceitaOutra: false, funcao: "midia", opcoes: ["e1"] }), 85]
    ]);
    expect(["a", "b", "c", "d", "e", "f"].map(r.onde)).toEqual(["e1/ambiental", "e1/ambiental", "e1/ambiental", "e1/midia", "e2/ambiental", "reserva"]);
    expect(r.de("e").opcao).toBe(2);
  });
  it("a mídia fica com quem chega primeiro na classificação e a aceita; quem a prefere a pega direto", () => {
    let r = rodar([[I("a"), 90], [I("m", { funcao: "midia" }), 50], [I("b"), 89], [I("c"), 88], [I("d"), 87]]);
    expect([r.onde("d"), r.onde("m")]).toEqual(["e1/midia", "reserva"]);
    r = rodar([[I("a"), 90], [I("m", { funcao: "midia" }), 50], [I("b"), 89], [I("c"), 88], [I("d", { aceitaOutra: false }), 87]]);
    expect([r.onde("d"), r.onde("m")]).toEqual(["reserva", "e1/midia"]);
    r = rodar([[I("m", { funcao: "midia" }), 99], [I("a"), 90]]);
    expect([r.onde("m"), r.onde("a")]).toEqual(["e1/midia", "e1/ambiental"]);
  });
  it("ninguém vai para unidade que não escolheu", () => {
    const r = rodar([[I("a"), 90], [I("b"), 89], [I("c"), 88], [I("d"), 87], [I("e"), 86]]);
    expect(r.onde("e")).toBe("reserva");
    expect(r.quadro.find((q) => q.unidade.id === "e2").equipe).toHaveLength(0);
    expect(r.avisos.some((a) => a.includes("vagas abertas"))).toBe(true);
  });
  it("3º ano primeiro nas escolas; 3º que sobra tem preferência no CIEI; 2º ano no CIEI e, por último, na escola que sobrou", () => {
    const r = rodar([
      [I("t1", { opcoes: ["e1", "c1"], aceitaOutra: false }), 90],
      [I("t2", { opcoes: ["e1", "c1"], aceitaOutra: false }), 89],
      [I("t3", { opcoes: ["e1", "c1"], aceitaOutra: false }), 88],
      [I("t4", { opcoes: ["e1", "c1"], aceitaOutra: false }), 87],
      [I("s1", { ano: 2, opcoes: ["c1", "e2"], aceitaOutra: false }), 99],
      [I("s2", { ano: 2, opcoes: ["c1", "e2"], aceitaOutra: false }), 98],
      [I("s3", { ano: 2, opcoes: ["c1", "e2"], aceitaOutra: false }), 97]
    ]);
    expect(["t1", "t4", "s1", "s2", "s3"].map(r.onde)).toEqual(["e1/ambiental", "c1/ambiental", "c1/ambiental", "c1/ambiental", "e2/ambiental"]);
  });
  it("mesmo listando o CIEI antes, o 3º ano concorre primeiro às escolas da sua lista", () => {
    const r = rodar([[I("t", { opcoes: ["c1", "e1"] }), 90]]);
    expect(r.onde("t")).toBe("e1/ambiental");
    expect(arrumarOpcoes(["c1", "e1", "c1"], "meio-ambiente", 3, unidades)).toEqual(["e1", "c1"]);
    expect(arrumarOpcoes(["e1", "c1"], "meio-ambiente", 2, unidades)).toEqual(["c1", "e1"]);
    expect(arrumarOpcoes(["c1", "e1"], "informatica", 3, unidades)).toEqual(["c1", "e1"]);
  });
  it("planejamento é só de Informática; mídia que sobra vai para a lista de espera de Informática que aceitou", () => {
    const inf = (nome, over = {}) => I(nome, { curso: "informatica", funcao: "planejamento", opcoes: ["e1", "e2"], ...over });
    const r = rodar([
      [I("ma"), 90],
      [inf("p1"), 95],
      [inf("p2"), 94],
      [inf("p3", { aceitaOutra: false }), 93],
      [inf("p4"), 92],
      [inf("p5"), 91],
      [inf("p6"), 90]
    ]);
    expect(["p1", "p2", "p3", "p4", "p5", "p6"].map(r.onde)).toEqual(["e1/planejamento", "e2/planejamento", "reserva", "e1/midia", "e2/midia", "reserva"]);
    expect(r.linhas.filter((l) => l.insc.curso === "informatica" && l.funcao === "ambiental")).toHaveLength(0);
    expect(r.linhas.filter((l) => l.insc.curso === "meio-ambiente" && l.funcao === "planejamento")).toHaveLength(0);
  });
  it("a mídia só vai para Informática se nenhum candidato de Meio Ambiente da unidade a quis", () => {
    const r = rodar([
      [I("a"), 90],
      [I("b"), 89],
      [I("c"), 88],
      [I("d"), 60],
      [I("p", { curso: "informatica", funcao: "planejamento", opcoes: ["e1"] }), 99],
      [I("q", { curso: "informatica", funcao: "planejamento", opcoes: ["e1"] }), 98]
    ]);
    expect([r.onde("d"), r.onde("p"), r.onde("q")]).toEqual(["e1/midia", "e1/planejamento", "reserva"]);
  });
  it("ajuste da gestão ocupa a vaga; indeferidos e desistentes ficam fora; vagas e unidades são configuráveis", () => {
    const sel = { ...s, unidades: s.unidades.map(u => u.id === "e1" ? { ...u, vagas: { ambiental: 1, midia: 0, planejamento: 1 } } : u.id === "e2" ? { ...u, ativa: false } : u) };
    const r = rodar([
      [I("excepcional", { ajuste: { unidadeId: "e1", funcao: "ambiental", nota: "vaga remanescente" } }), null],
      [I("a", { opcoes: ["e1", "e2"] }), 90],
      [I("x", { situacao: "indeferida" }), 99],
      [I("y", { situacao: "desistente" }), 98]
    ], sel);
    expect(["excepcional", "a", "x", "y"].map(r.onde)).toEqual(["e1/ambiental", "reserva", "indeferida", "desistente"]);
    expect(r.de("excepcional").manual).toBe(true);
    expect(r.quadro.map((q) => q.unidade.id)).toEqual(["e1", "c1"]);
  });
});
describe("leitura da lista de CRE", () => {
  it("lê PDF colado, planilha colada e CSV, com vírgula ou ponto", () => {
    const { linhas, ignoradas } = lerListaCre([
      "Classificação Geral Matrícula Nome CRE 1ª Opção 2ª Opção Resultado",
      "13 202414610031 Cauã Alexandre da Silva Barros 86,48 Mídia Planejamento Classificado",
      "202414610073,Adeilma Batista do Nascimento,84.76,adeilma batista do nascimento",
      "Maria D'Ávila dos Santos-Lima	202414610099	9,5",
      '"João Leôncio Alves de Lima";"202414610005";"100"',
      "202414610044,96.18,Ismael de Oliveira Melo",
      "Total de alunos: 5",
      "202414610077 trancado"
    ].join("\n"));
    expect(linhas).toEqual([
      { matricula: "202414610031", nome: "Cauã Alexandre da Silva Barros", cre: 86.48 },
      { matricula: "202414610073", nome: "Adeilma Batista do Nascimento", cre: 84.76 },
      { matricula: "202414610099", nome: "Maria D'Ávila dos Santos-Lima", cre: 9.5 },
      { matricula: "202414610005", nome: "João Leôncio Alves de Lima", cre: 100 },
      { matricula: "202414610044", nome: "Ismael de Oliveira Melo", cre: 96.18 }
    ]);
    expect(ignoradas).toEqual(["202414610077 trancado"]);
  });
});
