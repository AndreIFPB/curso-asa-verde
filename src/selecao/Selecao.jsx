import { useEffect, useMemo, useState } from "react";
import { contaGoogle, ehAluno, ehGestor, lerMinhaInscricao, lerSelecao, sair, salvarInscricao, DOMINIO_ALUNO } from "./dados.js";
import { arrumarOpcoes, bairrosDasUnidades, grupoDoCandidato, inscricoesAbertas, ROTULO_CURSO, ROTULO_FUNCAO, totalDeVagas, unidadesDaSelecao, vagasDe } from "./regra.js";
import { Avisos, Botao, Campo, Marcar, Vazio } from "./pecas.jsx";
import { useEntrar, useGravar, useSessao } from "./ganchos.js";
import { dataBR, hojeISO, horaBR } from "./util.js";
import {
  IcAgenda, IcAlerta, IcBroto, IcCadeado, IcCamera, IcCapelo, IcCertoCirculo, IcCiei, IcDesce, IcEnviar, IcEscola, IcExterno,
  IcLapis, IcLixo, IcMais, IcPessoa, IcPino, IcPrancheta, IcRelogio, IcSair, IcSeta, IcSobe,
} from "./icones.jsx";
import "./selecao.css";

/* Página pública da Seleção (/selecao): apresentação, vagas, cronograma e a inscrição do aluno. */

const OUTRO = "__outro__";
const ICONE_FUNCAO = { ambiental: IcBroto, midia: IcCamera, planejamento: IcPrancheta };

export function Topo({ navigate, usuario, titulo }) {
  return (
    <header className="sel-topo">
      <a className="sel-marca" href="/" onClick={e => { e.preventDefault(); navigate("/"); }} aria-label="Projeto Asa Verde, início">
        <img width="52" height="34" src="/logos/simbolo_white.webp" alt="" />
        <span><small>PROJETO</small>Asa Verde</span>
      </a>
      <span className="sel-topo-titulo">{titulo}</span>
      {contaGoogle(usuario) && (
        <span className="sel-conta">
          <IcPessoa size={18} /> <span className="sel-conta-email">{usuario.email}</span>
          <button type="button" onClick={() => void sair()}><IcSair size={16} /> Sair</button>
        </span>
      )}
    </header>
  );
}

function situacaoDoPrazo(s, logado) {
  const ver = logado ? "A sua situação está logo abaixo." : "Entre com a sua conta de aluno para ver a sua situação.";
  if (!s) return { tom: "espera", rotulo: "Em breve", texto: "A seleção ainda não foi aberta. Quando o edital for publicado, a inscrição será feita nesta página." };
  if (inscricoesAbertas(s)) return { tom: "aberta", rotulo: "Inscrições abertas", texto: `Até ${dataBR(s.fechaEm)}, às 23h59.` };
  if (s.etapa === "final") return { tom: "fim", rotulo: "Resultado final publicado", texto: ver };
  if (s.etapa === "preliminar") return { tom: "fim", rotulo: "Resultado preliminar publicado", texto: `${ver} Cabe recurso no prazo do edital.` };
  if (s.aberta && s.abreEm && hojeISO() < s.abreEm) return { tom: "espera", rotulo: "Inscrições em breve", texto: `De ${dataBR(s.abreEm)} a ${dataBR(s.fechaEm)}.` };
  if (s.fechaEm && hojeISO() > s.fechaEm) return { tom: "fim", rotulo: "Inscrições encerradas", texto: "O resultado aparece nesta página quando for publicado." };
  return { tom: "espera", rotulo: "Em breve", texto: s.abreEm ? `Inscrições previstas de ${dataBR(s.abreEm)} a ${dataBR(s.fechaEm)}.` : "As datas serão divulgadas no edital." };
}

export default function Selecao({ navigate }) {
  const usuario = useSessao();
  const [selecao, setSelecao] = useState(undefined);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    document.title = "Seleção de estagiários | Projeto Asa Verde";
    let ativo = true;
    lerSelecao()
      .then(s => ativo && setSelecao(s))
      .catch(() => ativo && (setSelecao(null), setFalhou(true)));
    return () => {
      ativo = false;
    };
  }, []);

  const unidades = useMemo(() => unidadesDaSelecao(selecao), [selecao]);
  const vagas = useMemo(() => totalDeVagas(selecao), [selecao]);
  // Quem já entrou com a conta de aluno vê a própria inscrição logo depois da capa; os demais, no fim da página.
  const aluno = ehAluno(usuario);
  const prazo = situacaoDoPrazo(selecao, aluno);
  const areaDoCandidato = (
    <section className="sel-faixa sel-faixa-inscricao" id="inscricao">
      <div className="sel-miolo sel-bloco sel-estreito">
        <AreaDoCandidato usuario={usuario} selecao={selecao} navigate={navigate} />
      </div>
    </section>
  );
  const ano = selecao?.ano || 2027;
  const mostrarVagas = !!selecao && unidades.length > 0;

  return (
    <div className="sel">
      <Avisos>
        <Topo navigate={navigate} usuario={usuario} titulo="Seleção de estagiários" />
        <main>
          <section className="sel-capa">
            <div className="sel-miolo sel-capa-grade">
              <div>
                <p className="sel-sobre"><IcCapelo size={18} /> Estágio no Projeto Asa Verde</p>
                <h1>Seleção de estagiários <em>{ano}</em></h1>
                <p className="sel-capa-lead">
                  Estudantes dos cursos técnicos de Meio Ambiente e de Informática do IFPB Campus Santa Rita levam educação ambiental
                  às escolas e aos centros de educação infantil do município. A inscrição é feita aqui; o edital, com todas as regras, está no site do IFPB.
                </p>
                <p className="sel-capa-parceiros">Uma parceria entre o IFPB Campus Santa Rita, a Prefeitura Municipal de Santa Rita e o Ministério Público da Paraíba.</p>
              </div>
              <aside className={"sel-placa sel-placa-" + prazo.tom} aria-label="Situação das inscrições">
                <span className="sel-placa-selo">{prazo.tom === "aberta" ? <IcCertoCirculo size={18} /> : <IcRelogio size={18} />} {selecao === undefined ? "Carregando…" : prazo.rotulo}</span>
                {selecao !== undefined && <p>{prazo.texto}</p>}
                {mostrarVagas && (
                  <dl className="sel-placa-numeros">
                    <div><dt>unidades</dt><dd>{unidades.length}</dd></div>
                    <div><dt>vagas</dt><dd>{vagas.total}</dd></div>
                  </dl>
                )}
                <a className="sel-btn sel-btn-citron sel-btn-largo" href="#inscricao">{prazo.tom === "aberta" ? "Fazer minha inscrição" : "Acompanhar minha inscrição"} <IcSeta /></a>
                {selecao?.linkEdital && <a className="sel-sublinhado" href={selecao.linkEdital} target="_blank" rel="noopener noreferrer">Ler o {selecao.edital} <IcExterno size={16} /></a>}
              </aside>
            </div>
          </section>

          {aluno && areaDoCandidato}

          {falhou && <p className="sel-miolo sel-erro-geral" role="alert"><IcAlerta /> Não foi possível carregar os dados da seleção. Confira a internet e recarregue a página.</p>}

          <section className="sel-miolo sel-bloco" aria-labelledby="sel-equipe">
            <h2 id="sel-equipe">Cada unidade recebe uma equipe de cinco estagiários</h2>
            <div className="sel-equipe">
              <article className="sel-f-ambiental">
                <div className="sel-assentos" aria-hidden="true"><IcBroto size={26} /><IcBroto size={26} /><IcBroto size={26} /></div>
                <h3>3 de Educação ambiental</h3>
                <p>Oficinas, palestras, gincanas, plantios e campanhas com as turmas.</p>
                <span className="sel-quem">Curso Técnico em Meio Ambiente</span>
              </article>
              <article className="sel-f-midia">
                <div className="sel-assentos" aria-hidden="true"><IcCamera size={26} /></div>
                <h3>1 de Mídia</h3>
                <p>Escolhe as melhores fotos, propõe publicações e registra as saídas em rádio e TV.</p>
                <span className="sel-quem">Meio Ambiente. Informática também pode concorrer, conforme o edital</span>
              </article>
              <article className="sel-f-planejamento">
                <div className="sel-assentos" aria-hidden="true"><IcPrancheta size={26} /></div>
                <h3>1 de Planejamento</h3>
                <p>Confere as ações registradas pela equipe e fecha o relatório do mês.</p>
                <span className="sel-quem">Curso Técnico em Informática</span>
              </article>
            </div>
          </section>

          <section className="sel-faixa">
            <div className="sel-miolo sel-bloco" aria-labelledby="sel-como">
              <h2 id="sel-como">Como a seleção funciona</h2>
              <ol className="sel-passos-publicos">
                <li><strong>Inscrição</strong><p>Você entra com a conta de aluno do IFPB, informa seus dados e monta a lista de unidades na ordem da sua preferência.</p></li>
                <li><strong>Classificação</strong><p>Pelo CRE, do maior para o menor. Se houver empate, vem antes quem tem mais idade; persistindo, sorteio.</p></li>
                <li><strong>Alocação</strong><p>Seguindo a classificação, cada candidato vai para a primeira unidade da própria lista que ainda tem vaga. O 3º ano de Meio Ambiente tem prioridade nas escolas e o 2º ano, nos CIEIs.</p></li>
                <li><strong>Resultado</strong><p>Sai o resultado preliminar, abre o prazo de recurso e depois o resultado final. Você acompanha a sua situação nesta página.</p></li>
              </ol>
              <p className="sel-nota">Ninguém é enviado para uma unidade que não escolheu: quem não consegue vaga nas próprias opções fica no cadastro de reserva. Vale o que está no edital.</p>
            </div>
          </section>

          {selecao && <Cronograma s={selecao} />}

          {mostrarVagas && (
            <section className="sel-miolo sel-bloco" aria-labelledby="sel-unidades">
              <h2 id="sel-unidades">Unidades e vagas</h2>
              <div className="sel-colunas">
                {["escola", "ciei"].map(tipo => {
                  const lista = unidades.filter(u => u.tipo === tipo);
                  if (!lista.length) return null;
                  return (
                    <div key={tipo}>
                      <h3 className={"sel-tipo-titulo sel-" + tipo}>{tipo === "escola" ? <IcEscola /> : <IcCiei />} {tipo === "escola" ? "Escolas" : "Centros de educação infantil (CIEIs)"} <small>{lista.length}</small></h3>
                      <p className="sel-nota">{tipo === "escola" ? "Prioridade para o 3º ano de Meio Ambiente." : "Prioridade para o 2º ano de Meio Ambiente."}</p>
                      <ul className="sel-unidades">
                        {lista.map(u => {
                          const v = vagasDe(u);
                          return (
                            <li key={u.id}>
                              <strong>{u.nome}</strong>
                              <small><IcPino size={14} /> {u.bairro || "Santa Rita"}</small>
                              <span className="sel-vagas-linha" aria-label={`${v.ambiental} de educação ambiental, ${v.midia} de mídia e ${v.planejamento} de planejamento`}>
                                <b className="sel-f-ambiental"><IcBroto size={15} /> {v.ambiental}</b>
                                <b className="sel-f-midia"><IcCamera size={15} /> {v.midia}</b>
                                <b className="sel-f-planejamento"><IcPrancheta size={15} /> {v.planejamento}</b>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {!aluno && areaDoCandidato}
        </main>
        <footer className="sel-rodape">
          <div className="sel-miolo">
            <p>Projeto Asa Verde · Santa Rita – PB</p>
            <p>
              <a href="/#privacidade">Privacidade e uso de dados</a>
              <a href="/selecao/gestao" onClick={e => { e.preventDefault(); navigate("/selecao/gestao"); }}><IcCadeado size={15} /> Área da gestão</a>
            </p>
          </div>
        </footer>
      </Avisos>
    </div>
  );
}

function Cronograma({ s }) {
  const d = s.datas || {};
  const itens = [
    s.abreEm || s.fechaEm ? ["Inscrições", s.abreEm && s.fechaEm ? `${dataBR(s.abreEm)} a ${dataBR(s.fechaEm)}` : dataBR(s.fechaEm || s.abreEm), s.fechaEm] : null,
    d.homologadas ? ["Inscrições homologadas", dataBR(d.homologadas), d.homologadas] : null,
    d.preliminar ? ["Resultado preliminar", dataBR(d.preliminar), d.preliminar] : null,
    d.recurso ? ["Prazo de recurso", dataBR(d.recurso), d.recurso] : null,
    d.final ? ["Resultado final", dataBR(d.final), d.final] : null,
  ].filter(Boolean);
  if (!itens.length) return null;
  const hoje = hojeISO();
  return (
    <section className="sel-miolo sel-bloco" aria-labelledby="sel-crono">
      <h2 id="sel-crono"><IcAgenda size={26} /> Cronograma</h2>
      <ol className="sel-crono">
        {itens.map(([rotulo, quando, fim]) => (
          <li key={rotulo} className={fim && hoje > fim ? "passou" : ""}>
            <span className="sel-crono-data">{quando}</span>
            <strong>{rotulo}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── Área do candidato ────────────────────────────────────────────────── */

function AreaDoCandidato({ usuario, selecao, navigate }) {
  const [entrar, erroLogin] = useEntrar();
  if (usuario === undefined || selecao === undefined) return <p className="sel-nota">Carregando…</p>;

  if (!contaGoogle(usuario))
    return (
      <div className="sel-cartao sel-entrada">
        <span className="sel-entrada-icone"><IcPessoa size={28} /></span>
        <div>
          <h2>Minha inscrição</h2>
          <p>Para se inscrever ou acompanhar o resultado, entre com a sua conta de aluno do IFPB, a que termina em <b>{DOMINIO_ALUNO}</b>.</p>
          <Botao onClick={entrar}>Entrar com a conta do IFPB <IcSeta /></Botao>
          {erroLogin && <p className="sel-campo-msg" role="alert">{erroLogin}</p>}
        </div>
      </div>
    );

  if (ehGestor(usuario))
    return (
      <>
        <div className="sel-cartao sel-entrada sel-entrada-gestao">
          <span className="sel-entrada-icone"><IcCadeado size={28} /></span>
          <div>
            <h2>Você está no perfil de gestor</h2>
            <p>Abaixo está o formulário como o candidato vê, só para conferência: o envio fica desligado nesta conta.</p>
            <Botao onClick={() => navigate("/selecao/gestao")}>Abrir a gestão da seleção <IcSeta /></Botao>
          </div>
        </div>
        {selecao ? <Inscricao email={usuario.email.toLowerCase()} selecao={selecao} previa /> : <Vazio titulo="A seleção ainda não foi criada" Icone={IcRelogio}>Abra a gestão para configurar o edital, as unidades e as vagas.</Vazio>}
      </>
    );

  if (!ehAluno(usuario))
    return (
      <div className="sel-cartao sel-entrada">
        <span className="sel-entrada-icone sel-entrada-alerta"><IcAlerta size={28} /></span>
        <div>
          <h2>Esta não é uma conta de aluno</h2>
          <p>Você entrou com <b>{usuario.email}</b>. A inscrição é feita com a conta institucional de aluno, a que termina em <b>{DOMINIO_ALUNO}</b>.</p>
          <Botao onClick={() => void sair()}>Trocar de conta</Botao>
        </div>
      </div>
    );

  if (!selecao) return <Vazio titulo="A seleção ainda não foi aberta" Icone={IcRelogio}>Quando o edital for publicado, a inscrição será feita nesta página, com esta mesma conta.</Vazio>;
  return <Inscricao email={usuario.email.toLowerCase()} selecao={selecao} />;
}

function CartaoResultado({ r, etapa, unidades, motivo }) {
  const u = unidades.find(x => x.id === r.unidadeId);
  const Icone = r.funcao ? ICONE_FUNCAO[r.funcao] : IcCertoCirculo;
  return (
    <div className={"sel-resultado sel-resultado-" + r.situacao}>
      <span className="sel-resultado-etapa">{etapa === "final" ? "Resultado final" : "Resultado preliminar"}</span>
      {r.situacao === "alocado" ? (
        <>
          <strong>Você foi selecionado(a)!</strong>
          <dl>
            <div><dt>Unidade</dt><dd>{u?.nome || "a confirmar"}</dd></div>
            <div><dt>Função</dt><dd><Icone size={18} /> {ROTULO_FUNCAO[r.funcao]}{r.opcao ? ` (sua ${r.opcao}ª opção)` : ""}</dd></div>
          </dl>
        </>
      ) : r.situacao === "reserva" ? (
        <>
          <strong>Você está no cadastro de reserva</strong>
          <p>Não houve vaga nas unidades que você escolheu. Em caso de desistência ou vaga nova, a convocação segue a ordem de classificação.</p>
        </>
      ) : r.situacao === "pendente" ? (
        <>
          <strong>Inscrição com pendência</strong>
          <p>O seu CRE não foi localizado pela matrícula informada. Procure a coordenação do projeto.</p>
        </>
      ) : (
        <>
          <strong>{r.situacao === "indeferida" ? "Inscrição indeferida" : "Inscrição encerrada por desistência"}</strong>
          {motivo && <p>{motivo}</p>}
        </>
      )}
      {r.classificacao !== null && r.classificacao !== undefined && (
        <p className="sel-resultado-num">Classificação: <b>{r.classificacao}º</b> · CRE: <b>{r.cre?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</b></p>
      )}
      {etapa === "preliminar" && <p className="sel-nota">Cabe recurso contra este resultado, no prazo e na forma do edital.</p>}
    </div>
  );
}

function Inscricao({ email, selecao, previa }) {
  const gravar = useGravar();
  const [minha, setMinha] = useState(previa ? null : undefined);
  const [f, setF] = useState({ nome: "", matricula: "", curso: "", ano: 0, nascimento: "", bairroSel: "", bairroOutro: "", funcao: "ambiental", aceitaOutra: true, ciente: false });
  const [opcoes, setOpcoes] = useState([]);
  const [erros, setErros] = useState({});
  const [editando, setEditando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const semErro = chaves => setErros(e => (chaves.some(k => e[k]) ? Object.fromEntries(Object.entries(e).filter(([k]) => !chaves.includes(k))) : e));
  // Ao mexer num campo, a mensagem de erro dele sai.
  const mudar = campos => {
    setF(a => ({ ...a, ...campos }));
    semErro(Object.keys(campos).map(k => (k.startsWith("bairro") ? "bairro" : k)));
  };

  const unidades = useMemo(() => unidadesDaSelecao(selecao), [selecao]);
  const bairros = useMemo(() => bairrosDasUnidades(unidades), [unidades]);

  useEffect(() => {
    if (previa) return;
    let ativo = true;
    lerMinhaInscricao(email)
      .then(i => ativo && setMinha(i))
      .catch(() => ativo && setMinha(null));
    return () => {
      ativo = false;
    };
  }, [email, previa]);

  // Ao abrir (ou depois de salvar), o formulário parte do que está gravado.
  useEffect(() => {
    if (!minha) return;
    const conhecido = bairros.includes(minha.bairro);
    setF({
      nome: minha.nome, matricula: minha.matricula, curso: minha.curso, ano: minha.ano, nascimento: minha.nascimento,
      bairroSel: conhecido ? minha.bairro : minha.bairro ? OUTRO : "", bairroOutro: conhecido ? "" : minha.bairro || "",
      funcao: minha.funcao, aceitaOutra: minha.aceitaOutra, ciente: minha.ciente,
    });
    setOpcoes(minha.opcoes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minha?.atualizadoEm]);

  const { curso, ano, funcao, aceitaOutra } = f;
  const bairro = f.bairroSel === OUTRO ? f.bairroOutro.trim() : f.bairroSel;
  const informatica = curso === "informatica";
  const grupo = curso && ano ? grupoDoCandidato(curso, ano) : null;

  useEffect(() => {
    if (informatica) mudar({ funcao: "planejamento" });
    else if (funcao === "planejamento") mudar({ funcao: "ambiental" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [informatica]);

  // A regra pede as unidades do grupo do candidato primeiro: a lista se arruma sozinha.
  useEffect(() => {
    if (!curso || !ano || !unidades.length) return;
    setOpcoes(o => {
      const n = arrumarOpcoes(o, curso, ano, unidades);
      return n.join() === o.join() ? o : n;
    });
  }, [curso, ano, unidades]);

  if (minha === undefined) return <p className="sel-nota">Carregando a sua inscrição…</p>;

  const abertas = inscricoesAbertas(selecao);
  const publicado = minha?.final ? "final" : minha?.preliminar ? "preliminar" : null;
  const formulario = previa || (abertas && (!minha || editando));

  const noBairro = u => !!bairro && (u.bairro || "").trim() === bairro;
  const porPerto = (a, b) => Number(noBairro(b)) - Number(noBairro(a)) || a.nome.localeCompare(b.nome, "pt-BR");
  const livres = unidades.filter(u => !opcoes.includes(u.id)).sort(porPerto);
  const tipoDe = id => unidades.find(u => u.id === id)?.tipo;
  const adicionar = id => {
    setOpcoes(o => (curso && ano ? arrumarOpcoes([...o, id], curso, ano, unidades) : [...o, id]));
    semErro(["opcoes"]);
  };
  const mover = (i, d) => setOpcoes(o => {
    const n = [...o];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    return n;
  });
  const podeMover = (i, d) => i + d >= 0 && i + d < opcoes.length && (!grupo || tipoDe(opcoes[i]) === tipoDe(opcoes[i + d]));

  const enviar = async () => {
    const e = {};
    const nome = f.nome.trim().replace(/\s+/g, " ");
    if (nome.split(" ").length < 2 || nome.length < 5) e.nome = "Escreva o nome completo, como está na matrícula.";
    if (!/^\d{6,14}$/.test(f.matricula.trim())) e.matricula = "A matrícula tem só números. Confira no SUAP.";
    if (!curso) e.curso = "Escolha o curso.";
    if (!ano) e.ano = "Escolha o ano.";
    const anoNasc = Number(f.nascimento.slice(0, 4));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.nascimento) || anoNasc < 1990 || anoNasc > new Date().getFullYear() - 12) e.nascimento = "Informe a data de nascimento.";
    if (!bairro) e.bairro = "Informe o bairro onde você mora.";
    if (!opcoes.length) e.opcoes = "Escolha pelo menos uma unidade.";
    if (!f.ciente) e.ciente = "Marque a declaração para enviar.";
    setErros(e);
    if (Object.keys(e).length) {
      requestAnimationFrame(() => document.querySelector(".sel-campo-erro, .sel-com-erro")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    const d = { email, nome, matricula: f.matricula.trim(), curso, ano, nascimento: f.nascimento, bairro, funcao, aceitaOutra, opcoes: arrumarOpcoes(opcoes, curso, ano, unidades), ciente: true };
    setEnviando(true);
    let gravada;
    const ok = await gravar(async () => void (gravada = await salvarInscricao(d, !minha)), minha ? "Inscrição atualizada." : "Inscrição enviada. Boa sorte!");
    setEnviando(false);
    if (ok) {
      setMinha({ ...(minha || {}), ...gravada });
      setEditando(false);
      document.getElementById("inscricao")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const linhaUnidade = u => {
    const v = vagasDe(u);
    return (
      <li key={u.id} className={"sel-opcao sel-" + u.tipo}>
        <span className="sel-opcao-icone">{u.tipo === "escola" ? <IcEscola /> : <IcCiei />}</span>
        <span className="sel-opcao-texto">
          <strong>{u.nome}</strong>
          <small><IcPino size={14} /> {u.bairro || "bairro não informado"}{noBairro(u) && <b className="sel-perto">no seu bairro</b>}</small>
          <small>{informatica ? `${v.planejamento} vaga de planejamento` : `${v.ambiental} de educação ambiental · ${v.midia} de mídia`}</small>
        </span>
        <Botao tom="claro" onClick={() => adicionar(u.id)} aria-label={`Adicionar ${u.nome}`}><IcMais size={18} /> Adicionar</Botao>
      </li>
    );
  };

  const resumo = i => (
    <dl className="sel-ficha">
      <div><dt>Candidato</dt><dd>{i.nome}<small>Matrícula {i.matricula} · {ROTULO_CURSO[i.curso]}, {i.ano}º ano</small></dd></div>
      <div>
        <dt>Função pretendida</dt>
        <dd>{ROTULO_FUNCAO[i.funcao]}<small>{i.curso === "informatica" ? (i.aceitaOutra ? "Também concorre a vaga de mídia" : "Só planejamento") : i.aceitaOutra ? "Aceita também a outra função" : "Só esta função"}</small></dd>
      </div>
      <div>
        <dt>Unidades, em ordem de preferência</dt>
        <dd><ol className="sel-ordem-lida">{i.opcoes.map(id => <li key={id}>{selecao.unidades?.find(u => u.id === id)?.nome || id}</li>)}</ol></dd>
      </div>
    </dl>
  );

  return (
    <div className="sel-inscricao">
      {!previa && <p className="sel-conta-linha"><IcPessoa size={18} /> Inscrição de <b>{email}</b></p>}
      {minha && publicado && <CartaoResultado r={minha[publicado]} etapa={publicado} unidades={selecao.unidades || []} motivo={minha.motivo} />}

      {minha && !formulario && (
        <section className="sel-cartao sel-comprovante">
          <h2><IcCertoCirculo size={28} /> Inscrição recebida</h2>
          <p className="sel-nota">
            Enviada em {horaBR(minha.criadoEm)}{minha.atualizadoEm !== minha.criadoEm ? `, atualizada em ${horaBR(minha.atualizadoEm)}` : ""}. Guarde uma captura desta tela como comprovante.
          </p>
          {resumo(minha)}
          {abertas && !publicado ? (
            <Botao tom="claro" onClick={() => setEditando(true)}><IcLapis size={18} /> Alterar a inscrição</Botao>
          ) : !publicado && <p className="sel-nota"><IcRelogio size={16} /> As inscrições estão encerradas. O resultado aparece nesta página quando for publicado.</p>}
        </section>
      )}

      {!minha && !abertas && !previa && <Vazio titulo="Não há inscrições abertas agora" Icone={IcRelogio}>Acompanhe o edital. Se você já se inscreveu com outra conta, entre com ela.</Vazio>}

      {formulario && (
        <>
          <h2 className="sel-passo-titulo"><span>1</span> Seus dados</h2>
          <div className="sel-cartao sel-form">
            <Campo rotulo="Nome completo" erro={erros.nome}><input value={f.nome} onChange={e => mudar({ nome: e.target.value })} maxLength={110} autoComplete="name" placeholder="Como está na sua matrícula" /></Campo>
            <div className="sel-form-linha">
              <Campo rotulo="Matrícula" erro={erros.matricula} dica="Só os números."><input value={f.matricula} onChange={e => mudar({ matricula: e.target.value.replace(/\D/g, "") })} inputMode="numeric" maxLength={14} /></Campo>
              <Campo rotulo="Data de nascimento" erro={erros.nascimento} dica="Usada só como critério de desempate."><input type="date" value={f.nascimento} onChange={e => mudar({ nascimento: e.target.value })} /></Campo>
            </div>
            <div className="sel-form-linha">
              <Campo rotulo="Curso" erro={erros.curso}>
                <select value={curso} onChange={e => mudar({ curso: e.target.value })}>
                  <option value="">Escolha</option>
                  <option value="meio-ambiente">Técnico em Meio Ambiente</option>
                  <option value="informatica">Técnico em Informática</option>
                </select>
              </Campo>
              <Campo rotulo={`Ano que você cursa em ${selecao.ano}`} erro={erros.ano}>
                <select value={ano ? String(ano) : ""} onChange={e => mudar({ ano: Number(e.target.value) })}>
                  <option value="">Escolha</option>
                  <option value="2">2º ano</option>
                  <option value="3">3º ano</option>
                </select>
              </Campo>
            </div>
            <Campo rotulo="Bairro onde você mora" erro={erros.bairro} dica="Serve para mostrar primeiro as unidades do seu bairro. Não entra na classificação.">
              <select value={f.bairroSel} onChange={e => mudar({ bairroSel: e.target.value })}>
                <option value="">Escolha</option>
                {bairros.map(b => <option key={b} value={b}>{b}</option>)}
                <option value={OUTRO}>Outro bairro ou outra cidade</option>
              </select>
            </Campo>
            {f.bairroSel === OUTRO && <Campo rotulo="Qual bairro ou cidade?"><input value={f.bairroOutro} onChange={e => mudar({ bairroOutro: e.target.value })} maxLength={70} /></Campo>}
          </div>

          <h2 className="sel-passo-titulo"><span>2</span> Função</h2>
          <div className="sel-cartao sel-form">
            {!curso ? <p className="sel-nota">Escolha o curso para ver as funções.</p> : informatica ? (
              <>
                <div className="sel-funcoes">
                  <div className="sel-funcao sel-f-planejamento on"><IcPrancheta size={28} /><strong>Planejamento</strong><span>Confere as ações registradas pela equipe da unidade e fecha o relatório do mês. 1 vaga por unidade.</span></div>
                </div>
                <Marcar ligado={aceitaOutra} onChange={v => mudar({ aceitaOutra: v })}>Também quero concorrer a vaga de <b>mídia</b> nas minhas unidades, conforme o edital.</Marcar>
              </>
            ) : (
              <>
                <div className="sel-funcoes" role="radiogroup" aria-label="Função pretendida">
                  <button type="button" role="radio" aria-checked={funcao === "ambiental"} className={"sel-funcao sel-f-ambiental" + (funcao === "ambiental" ? " on" : "")} onClick={() => mudar({ funcao: "ambiental" })}>
                    <IcBroto size={28} /><strong>Educação ambiental</strong><span>Oficinas, palestras, gincanas, plantios e campanhas com as turmas. 3 vagas por unidade.</span>
                  </button>
                  <button type="button" role="radio" aria-checked={funcao === "midia"} className={"sel-funcao sel-f-midia" + (funcao === "midia" ? " on" : "")} onClick={() => mudar({ funcao: "midia" })}>
                    <IcCamera size={28} /><strong>Mídia</strong><span>Escolhe as melhores fotos, propõe publicações e registra as saídas em rádio e TV. 1 vaga por unidade.</span>
                  </button>
                </div>
                <Marcar ligado={aceitaOutra} onChange={v => mudar({ aceitaOutra: v })}>Se não houver vaga na função que escolhi, aceito a outra ({funcao === "midia" ? "educação ambiental" : "mídia"}) na mesma unidade.</Marcar>
              </>
            )}
          </div>

          <h2 className="sel-passo-titulo"><span>3</span> Onde você quer estagiar</h2>
          <p className="sel-nota">
            Monte a lista na ordem da sua preferência; a primeira é a que você mais quer. Você só é alocado em unidade que estiver na lista, então pense no trajeto de casa até lá.
            {grupo === "escola" && " O 3º ano tem prioridade nas escolas. Os CIEIs podem entrar no fim da lista e só valem se sobrar vaga."}
            {grupo === "ciei" && " O 2º ano concorre primeiro aos CIEIs. As escolas podem entrar no fim da lista e só valem se sobrar vaga depois do 3º ano."}
          </p>
          <div className={"sel-cartao sel-escolhas" + (erros.opcoes ? " sel-com-erro" : "")}>
            <h3>Sua lista</h3>
            {opcoes.length === 0 ? <p className="sel-nota">Nenhuma unidade ainda. Adicione a partir das disponíveis.</p> : (
              <ol className="sel-ordem">
                {opcoes.map((id, i) => {
                  const u = unidades.find(x => x.id === id);
                  const virou = grupo && i > 0 && tipoDe(id) !== tipoDe(opcoes[i - 1]);
                  return (
                    <li key={id} className={"sel-" + (u?.tipo || "escola")}>
                      {virou && <span className="sel-divisa">Daqui para baixo, só se sobrar vaga</span>}
                      <span className="sel-pos">{i + 1}ª</span>
                      <span className="sel-opcao-texto">
                        <strong>{u?.nome || id}</strong>
                        <small><IcPino size={14} /> {u?.bairro || ""}{u && noBairro(u) && <b className="sel-perto">no seu bairro</b>}</small>
                      </span>
                      <span className="sel-mexer">
                        <button type="button" disabled={!podeMover(i, -1)} onClick={() => mover(i, -1)} aria-label="Subir na lista"><IcSobe size={18} /></button>
                        <button type="button" disabled={!podeMover(i, 1)} onClick={() => mover(i, 1)} aria-label="Descer na lista"><IcDesce size={18} /></button>
                        <button type="button" onClick={() => setOpcoes(o => o.filter(x => x !== id))} aria-label={`Tirar ${u?.nome || ""} da lista`}><IcLixo size={18} /></button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {erros.opcoes && <p className="sel-campo-msg" role="alert">{erros.opcoes}</p>}
            <h3>Unidades disponíveis{bairro && livres.some(noBairro) ? ", com as do seu bairro primeiro" : ""}</h3>
            {!curso || !ano ? <p className="sel-nota">Informe o curso e o ano para ver as unidades.</p> : livres.length === 0 ? <p className="sel-nota">Todas as unidades já estão na sua lista.</p> : grupo ? (
              <>
                <h4>{grupo === "escola" ? "Escolas" : "CIEIs"} (seu grupo tem prioridade aqui)</h4>
                <ul className="sel-lista">{livres.filter(u => u.tipo === grupo).map(linhaUnidade)}</ul>
                <h4>{grupo === "escola" ? "CIEIs" : "Escolas"} (opcional: só se sobrar vaga)</h4>
                <ul className="sel-lista">{livres.filter(u => u.tipo !== grupo).map(linhaUnidade)}</ul>
              </>
            ) : <ul className="sel-lista">{livres.map(linhaUnidade)}</ul>}
          </div>

          <h2 className="sel-passo-titulo"><span>4</span> Declaração e envio</h2>
          <div className={"sel-cartao sel-form" + (erros.ciente ? " sel-com-erro" : "")}>
            <Marcar ligado={f.ciente} onChange={v => mudar({ ciente: v })}>Li o {selecao.edital}, tenho disponibilidade para a carga horária do estágio e declaro que as informações acima são verdadeiras.</Marcar>
            {erros.ciente && <p className="sel-campo-msg" role="alert">{erros.ciente}</p>}
            <p className="sel-nota">
              A classificação é pelo CRE, conferido pela coordenação no sistema acadêmico. Seus dados são usados só nesta seleção e vistos apenas pela coordenação do projeto.
              {selecao.fechaEm ? ` Você pode alterar a inscrição até ${dataBR(selecao.fechaEm)}.` : ""}
            </p>
            {previa ? <p className="sel-nota"><IcCadeado size={16} /> Pré-visualização: o envio fica desligado no perfil de gestor.</p> : (
              <Botao largo className="sel-btn-grande" disabled={enviando} onClick={() => void enviar()}><IcEnviar /> {enviando ? "Enviando…" : minha ? "Salvar as alterações" : "Enviar a inscrição"}</Botao>
            )}
            {minha && !previa && <Botao tom="texto" onClick={() => setEditando(false)}>Cancelar</Botao>}
          </div>
        </>
      )}
    </div>
  );
}
