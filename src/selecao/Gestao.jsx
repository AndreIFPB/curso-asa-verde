import { useCallback, useEffect, useMemo, useState } from "react";
import {
  contaGoogle, editarInscricao, ehGestor, excluirInscricao, lerSelecao, listarCre, listarInscricoes, publicarResultado, sair, salvarCre, salvarSelecao,
} from "./dados.js";
import {
  alocar, grupoDaLista, inscricoesAbertas, lerListaCre, ROTULO_CURSO, ROTULO_ETAPA, ROTULO_FUNCAO, ROTULO_GRUPO, selecaoPadrao, slug, totalDeVagas, unidadesDaSelecao, VAGAS_PADRAO, vagasDe,
} from "./regra.js";
import { UNIDADES_INICIAIS } from "./unidades.js";
import { Abas, Avisos, Botao, Campo, Folha, Marcar, Vazio } from "./pecas.jsx";
import { useAviso, useEntrar, useGravar, useSessao } from "./ganchos.js";
import { dataBR, horaBR, num } from "./util.js";
import { Topo } from "./Selecao.jsx";
import {
  IcAberto, IcAlerta, IcArquivo, IcBaixar, IcBroto, IcBusca, IcCadeado, IcCamera, IcCertoCirculo, IcCiei, IcCopiar, IcEscola, IcImprimir, IcLista, IcLixo,
  IcMais, IcMegafone, IcOlho, IcPessoas, IcPrancheta, IcRelogio, IcSeta, IcSubir,
} from "./icones.jsx";
import "./selecao.css";

/* Gestão da Seleção (/selecao/gestao): só as contas da lista GESTORES, conferidas também nas regras do banco. */

const FUNCOES = ["ambiental", "midia", "planejamento"];
const ICONE_FUNCAO = { ambiental: IcBroto, midia: IcCamera, planejamento: IcPrancheta };
const ROTULO_SIT = { alocado: "Alocado", reserva: "Reserva", pendente: "Sem CRE", indeferida: "Indeferida", desistente: "Desistente" };
const ANO_PADRAO = 2027;

export default function Gestao({ navigate }) {
  const usuario = useSessao();
  const [entrar, erroLogin] = useEntrar();

  useEffect(() => {
    document.title = "Gestão da seleção | Projeto Asa Verde";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <div className="sel sel-gestao">
      <Avisos>
        <Topo navigate={navigate} usuario={usuario} titulo="Gestão da seleção" />
        <main className="sel-miolo sel-gestao-corpo">
          {usuario === undefined && <p className="sel-nota">Verificando o acesso…</p>}
          {usuario !== undefined && !contaGoogle(usuario) && (
            <div className="sel-cartao sel-entrada">
              <span className="sel-entrada-icone"><IcCadeado size={28} /></span>
              <div>
                <h1>Gestão da seleção</h1>
                <p>Entre com a conta de gestor para configurar o edital e as vagas, acompanhar as inscrições, importar o CRE e publicar os resultados.</p>
                <Botao onClick={entrar}>Entrar com Google <IcSeta /></Botao>
                {erroLogin && <p className="sel-campo-msg" role="alert">{erroLogin}</p>}
              </div>
            </div>
          )}
          {contaGoogle(usuario) && !ehGestor(usuario) && (
            <div className="sel-cartao sel-entrada">
              <span className="sel-entrada-icone sel-entrada-alerta"><IcAlerta size={28} /></span>
              <div>
                <h1>Acesso não autorizado</h1>
                <p>A conta {usuario.email} não tem o perfil de gestor da seleção.</p>
                <Botao onClick={() => void sair()}>Trocar de conta</Botao>
                <Botao tom="texto" onClick={() => navigate("/selecao")}>Ir para a página da seleção</Botao>
              </div>
            </div>
          )}
          {ehGestor(usuario) && <Painel navigate={navigate} />}
        </main>
      </Avisos>
    </div>
  );
}

function Painel({ navigate }) {
  const avisar = useAviso();
  const [dados, setDados] = useState(null);
  const [lidoEm, setLidoEm] = useState("");
  const [aba, setAba] = useState("edital");

  const carregar = useCallback(async () => {
    try {
      const [salva, inscricoes, listaCre] = await Promise.all([lerSelecao(), listarInscricoes(), listarCre()]);
      setDados({ salva, inscricoes, listaCre });
      setLidoEm(new Date().toISOString());
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível ler os dados da seleção. Confira a internet e se as regras do banco foram publicadas.", "erro");
      setDados(d => (d && !d.falhou ? d : { salva: null, inscricoes: [], listaCre: [], falhou: true }));
    }
  }, [avisar]);

  useEffect(() => {
    // Primeira leitura ao abrir o painel; depois, a cada gravação e no botão "Atualizar agora".
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  const s = useMemo(() => dados?.salva || selecaoPadrao(ANO_PADRAO, UNIDADES_INICIAIS), [dados?.salva]);
  const cre = useMemo(() => new Map((dados?.listaCre || []).map(l => [l.matricula, l.cre])), [dados?.listaCre]);
  const resultado = useMemo(() => alocar(dados?.inscricoes || [], cre, s), [dados?.inscricoes, cre, s]);

  if (!dados) return <p className="sel-nota">Carregando a seleção…</p>;
  // Sem conseguir ler o banco, o painel não abre: salvar por cima do que não foi lido poderia apagar a seleção.
  if (dados.falhou)
    return (
      <Vazio titulo="Não foi possível ler os dados da seleção" Icone={IcAlerta}>
        Confira a internet e tente de novo. Se continuar, as regras do banco do site podem não ter sido publicadas.
        <br />
        <Botao onClick={() => { setDados(null); void carregar(); }}>Tentar de novo</Botao>
      </Vazio>
    );
  const { salva, inscricoes, listaCre } = dados;
  const vagas = totalDeVagas(s);
  const alocados = resultado.linhas.filter(l => l.situacao === "alocado").length;
  const semCre = resultado.linhas.filter(l => l.situacao === "pendente").length;
  const abertas = inscricoesAbertas(s);
  const passos = [
    { rotulo: "Edital e vagas", feito: !!salva && !!s.fechaEm, detalhe: `${unidadesDaSelecao(s).length} unidades · ${vagas.total} vagas` },
    { rotulo: "Inscrições", feito: inscricoes.length > 0 && !abertas, detalhe: abertas ? `abertas · ${inscricoes.length}` : `${inscricoes.length} recebidas` },
    { rotulo: "CRE", feito: listaCre.length > 0 && semCre === 0 && inscricoes.length > 0, detalhe: listaCre.length ? `${listaCre.length} alunos na lista` : "falta importar" },
    { rotulo: "Preliminar", feito: s.etapa !== "preparacao", detalhe: s.preliminarEm ? dataBR(s.preliminarEm) : `${alocados} alocados na prévia` },
    { rotulo: "Final", feito: s.etapa === "final", detalhe: s.finalEm ? dataBR(s.finalEm) : "depois dos recursos" },
  ];

  return (
    <>
      <div className="sel-gestao-cab">
        <div>
          <h1>Seleção de estagiários {s.ano}</h1>
          <p className="sel-nota">Lido às {horaBR(lidoEm).slice(-5)}. <button type="button" className="sel-link" onClick={() => void carregar()}>Atualizar agora</button></p>
        </div>
        <span className={"sel-selo " + (abertas ? "sel-selo-aberta" : s.etapa === "final" ? "sel-selo-fim" : "")}>{abertas ? "Inscrições abertas" : ROTULO_ETAPA[s.etapa]}</span>
      </div>
      <ol className="sel-etapas">
        {passos.map((p, i) => (
          <li key={p.rotulo} className={p.feito ? "feito" : ""}>
            <span className="sel-etapa-n">{p.feito ? <IcCertoCirculo size={20} /> : i + 1}</span>
            <strong>{p.rotulo}</strong>
            <small>{p.detalhe}</small>
          </li>
        ))}
      </ol>
      <Abas valor={aba} onChange={setAba} itens={[
        { v: "edital", rotulo: "Edital e vagas", Icone: IcArquivo },
        { v: "inscricoes", rotulo: `Inscrições (${inscricoes.length})`, Icone: IcPessoas },
        { v: "cre", rotulo: "CRE", Icone: IcSubir, n: semCre },
        { v: "resultado", rotulo: "Classificação e alocação", Icone: IcLista },
        { v: "documentos", rotulo: "Documentos", Icone: IcImprimir },
      ]} />
      <div className="sel-pilha">
        {aba === "edital" && <Edital key={salva?.atualizadoEm || "nova"} s={s} nova={!salva} abertas={abertas} inscricoes={inscricoes} navigate={navigate} aoSalvar={carregar} />}
        {aba === "inscricoes" && <Inscricoes inscricoes={inscricoes} resultado={resultado} unidades={unidadesDaSelecao(s)} aoMudar={carregar} />}
        {aba === "cre" && <Cre lista={listaCre} resultado={resultado} aoMudar={carregar} />}
        {aba === "resultado" && <Resultado s={s} inscricoes={inscricoes} resultado={resultado} aoMudar={carregar} />}
        {aba === "documentos" && <Documentos s={s} inscricoes={inscricoes} resultado={resultado} />}
      </div>
    </>
  );
}

/* ── Edital e vagas ───────────────────────────────────────────────────── */

function Edital({ s, nova, abertas, inscricoes, navigate, aoSalvar }) {
  const gravar = useGravar();
  const avisar = useAviso();
  const [f, setF] = useState(s);
  const [sujo, setSujo] = useState(nova);
  const [aoAbrir] = useState(() => Date.now());
  const mudar = campos => {
    setF(a => ({ ...a, ...campos }));
    setSujo(true);
  };
  const mudarData = (k, v) => mudar({ datas: { ...(f.datas || {}), [k]: v } });
  const mudarUnidade = (i, campos) => mudar({ unidades: f.unidades.map((u, j) => (j === i ? { ...u, ...campos } : u)) });
  const total = totalDeVagas(f);
  const link = `${window.location.origin}/selecao`;
  const emUso = id => inscricoes.some(i => i.opcoes?.includes(id));

  const salvar = async (extra = {}, msg = "Seleção salva.") => {
    const n = { ...f, ...extra };
    // Unidade nova ganha o identificador a partir do nome; o das existentes nunca muda.
    const usados = new Set(n.unidades.filter(u => u.id).map(u => u.id));
    n.unidades = n.unidades.filter(u => u.nome.trim()).map(u => {
      if (u.id) return { ...u, nome: u.nome.trim(), bairro: (u.bairro || "").trim() };
      let id = slug(u.nome) || "unidade";
      while (usados.has(id)) id += "-2";
      usados.add(id);
      return { ...u, id, nome: u.nome.trim(), bairro: (u.bairro || "").trim() };
    });
    const ok = await gravar(() => salvarSelecao(n), msg);
    if (ok) await aoSalvar();
    return ok;
  };
  const abrir = () => {
    const fim = f.fechaEm ? Date.parse(f.fechaEm + "T23:59:59-03:00") : 0;
    if (!fim || fim < Date.now()) return avisar("Informe a data de encerramento das inscrições (de hoje em diante).", "erro");
    if (!unidadesDaSelecao(f).length) return avisar("Marque pelo menos uma unidade para esta seleção.", "erro");
    void salvar({ aberta: true }, "Inscrições abertas.");
  };

  return (
    <>
      <div className={"sel-cartao sel-porta" + (abertas ? " sel-porta-aberta" : "")}>
        <span className="sel-porta-icone">{abertas ? <IcAberto size={30} /> : <IcCadeado size={30} />}</span>
        <div>
          <strong>{abertas ? `Inscrições abertas até ${dataBR(s.fechaEm)}` : s.aberta && s.abreMs > aoAbrir ? `Inscrições programadas para ${dataBR(s.abreEm)}` : s.aberta ? "O prazo de inscrição terminou" : "Inscrições fechadas"}</strong>
          <p className="sel-nota">O candidato entra com a conta @academico.ifpb.edu.br neste endereço, que é o que vai no edital:</p>
          <p className="sel-endereco">
            <code>{link}</code>
            <Botao tom="claro" onClick={() => void navigator.clipboard?.writeText(link).then(() => avisar("Endereço copiado."))}><IcCopiar size={16} /> Copiar</Botao>
            <Botao tom="claro" onClick={() => navigate("/selecao")}><IcOlho size={16} /> Ver a página</Botao>
          </p>
        </div>
        {s.etapa === "preparacao" && (s.aberta
          ? <Botao tom="alerta" onClick={() => void salvar({ aberta: false }, "Inscrições encerradas.")}>Encerrar inscrições</Botao>
          : <Botao tom="citron" onClick={abrir}>Abrir inscrições</Botao>)}
      </div>

      <div className="sel-cartao sel-form">
        <h3>Edital</h3>
        <div className="sel-form-linha">
          <Campo rotulo="Como o edital é citado" dica="Aparece na página do candidato e nos documentos."><input value={f.edital} onChange={e => mudar({ edital: e.target.value })} maxLength={90} /></Campo>
          <Campo rotulo="Ano da seleção"><input type="number" value={f.ano} onChange={e => mudar({ ano: Number(e.target.value) })} min={2026} max={2040} /></Campo>
        </div>
        <Campo rotulo="Endereço do edital no site do IFPB" dica="A página da seleção mostra um botão para o candidato ler o edital."><input type="url" value={f.linkEdital || ""} onChange={e => mudar({ linkEdital: e.target.value.trim() })} maxLength={300} placeholder="https://www.ifpb.edu.br/..." /></Campo>
        <h3>Cronograma</h3>
        <div className="sel-form-linha">
          <Campo rotulo="Inscrições a partir de"><input type="date" value={f.abreEm} onChange={e => mudar({ abreEm: e.target.value })} /></Campo>
          <Campo rotulo="Inscrições até" dica="Vale até as 23h59 deste dia."><input type="date" value={f.fechaEm} onChange={e => mudar({ fechaEm: e.target.value })} /></Campo>
        </div>
        <div className="sel-form-linha sel-form-4">
          <Campo rotulo="Inscrições homologadas"><input type="date" value={f.datas?.homologadas || ""} onChange={e => mudarData("homologadas", e.target.value)} /></Campo>
          <Campo rotulo="Resultado preliminar"><input type="date" value={f.datas?.preliminar || ""} onChange={e => mudarData("preliminar", e.target.value)} /></Campo>
          <Campo rotulo="Prazo de recurso"><input type="date" value={f.datas?.recurso || ""} onChange={e => mudarData("recurso", e.target.value)} /></Campo>
          <Campo rotulo="Resultado final"><input type="date" value={f.datas?.final || ""} onChange={e => mudarData("final", e.target.value)} /></Campo>
        </div>
        <h3>Quem assina os documentos</h3>
        <div className="sel-form-linha">
          <Campo rotulo="Nome"><input value={f.assinaNome} onChange={e => mudar({ assinaNome: e.target.value })} maxLength={90} /></Campo>
          <Campo rotulo="Cargo"><input value={f.assinaCargo} onChange={e => mudar({ assinaCargo: e.target.value })} maxLength={90} /></Campo>
        </div>
        <Campo rotulo="Portaria de nomeação (opcional)"><input value={f.assinaPortaria} onChange={e => mudar({ assinaPortaria: e.target.value })} maxLength={90} placeholder="Portaria nº ..." /></Campo>
      </div>

      <div className="sel-cartao">
        <h3>Unidades e vagas</h3>
        <p className="sel-nota">
          O padrão é {VAGAS_PADRAO.ambiental} de educação ambiental, {VAGAS_PADRAO.midia} de mídia e {VAGAS_PADRAO.planejamento} de planejamento.
          Desmarque a unidade que não entra nesta seleção. O tipo decide a prioridade: escola para o 3º ano de Meio Ambiente, CIEI para o 2º.
        </p>
        <div className="sel-tabela-rolavel">
          <table className="sel-tabela sel-tabela-vagas">
            <thead>
              <tr><th>Na seleção</th><th>Unidade</th><th>Tipo</th><th>Bairro</th>{FUNCOES.map(k => <th key={k} className="num">{ROTULO_FUNCAO[k]}</th>)}<th /></tr>
            </thead>
            <tbody>
              {f.unidades.map((u, i) => {
                const dentro = u.ativa !== false;
                const v = vagasDe(u);
                return (
                  <tr key={u.id || "nova-" + i} className={dentro ? "" : "sel-fora"}>
                    <td><Marcar ligado={dentro} onChange={on => mudarUnidade(i, { ativa: on })}><span className="sel-so-leitor">{u.nome || "Unidade nova"}</span></Marcar></td>
                    <td><input value={u.nome} onChange={e => mudarUnidade(i, { nome: e.target.value })} maxLength={90} placeholder="Nome da unidade" aria-label="Nome da unidade" /></td>
                    <td>
                      <select value={u.tipo} onChange={e => mudarUnidade(i, { tipo: e.target.value })} aria-label={`Tipo de ${u.nome}`}>
                        <option value="escola">Escola</option>
                        <option value="ciei">CIEI</option>
                      </select>
                    </td>
                    <td><input value={u.bairro || ""} onChange={e => mudarUnidade(i, { bairro: e.target.value })} maxLength={60} aria-label={`Bairro de ${u.nome}`} /></td>
                    {FUNCOES.map(k => (
                      <td key={k} className="num"><input type="number" min={0} max={20} value={v[k]} disabled={!dentro} onChange={e => mudarUnidade(i, { vagas: { ...v, [k]: Math.max(0, Math.min(20, Number(e.target.value) || 0)) } })} aria-label={`${ROTULO_FUNCAO[k]} em ${u.nome}`} /></td>
                    ))}
                    <td>
                      {(!u.id || !emUso(u.id)) && <button type="button" className="sel-icone-btn" onClick={() => mudar({ unidades: f.unidades.filter((_, j) => j !== i) })} aria-label={`Remover ${u.nome || "a unidade nova"}`}><IcLixo size={18} /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4}><strong>{unidadesDaSelecao(f).length} unidades · {total.total} vagas</strong></td>
                {FUNCOES.map(k => <td key={k} className="num"><strong>{total[k]}</strong></td>)}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <Botao tom="claro" onClick={() => mudar({ unidades: [...f.unidades, { id: "", nome: "", tipo: "escola", bairro: "", vagas: { ...VAGAS_PADRAO }, ativa: true }] })}><IcMais size={18} /> Acrescentar unidade</Botao>
        <p className="sel-nota">Unidade que já foi escolhida por algum candidato não pode ser removida, só desmarcada.</p>
      </div>
      {sujo && <div className="sel-barra-salvar"><Botao onClick={() => void salvar()}>{nova ? "Criar a seleção" : "Salvar as alterações"}</Botao></div>}
    </>
  );
}

/* ── Inscrições ───────────────────────────────────────────────────────── */

function Inscricoes({ inscricoes, resultado, unidades, aoMudar }) {
  const [grupo, setGrupo] = useState("");
  const [busca, setBusca] = useState("");
  const [aberta, setAberta] = useState(null);
  const conta = g => inscricoes.filter(i => grupoDaLista(i) === g).length;
  const termo = busca.trim().toLowerCase();
  const linhas = resultado.linhas.filter(l => (!grupo || l.grupo === grupo) && (!termo || l.insc.nome.toLowerCase().includes(termo) || l.insc.matricula.includes(termo) || l.insc.email.includes(termo)));
  const sel = resultado.linhas.find(l => l.insc.email === aberta);
  const fechar = useCallback(() => setAberta(null), []);
  if (!inscricoes.length) return <Vazio titulo="Nenhuma inscrição ainda" Icone={IcPessoas}>Abra as inscrições na aba Edital e vagas e divulgue o endereço. Use "Atualizar agora" para ver as que chegarem.</Vazio>;
  return (
    <>
      <div className="sel-filtros">
        <button type="button" className={grupo === "" ? "on" : ""} onClick={() => setGrupo("")}>Todas ({inscricoes.length})</button>
        {["ma3", "ma2", "inf"].map(g => <button key={g} type="button" className={grupo === g ? "on" : ""} onClick={() => setGrupo(g)}>{ROTULO_GRUPO[g]} ({conta(g)})</button>)}
      </div>
      <label className="sel-busca"><IcBusca size={18} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome, matrícula ou e-mail" aria-label="Buscar inscrição" /></label>
      <div className="sel-cartao sel-tabela-rolavel">
        <table className="sel-tabela">
          <thead><tr><th>Candidato</th><th>Curso</th><th className="num">CRE</th><th>Função</th><th className="num">Opções</th><th>Na prévia</th></tr></thead>
          <tbody>
            {linhas.map(l => (
              <tr key={l.insc.email}>
                <td><button type="button" className="sel-link" onClick={() => setAberta(l.insc.email)}>{l.insc.nome}</button><small>{l.insc.matricula}</small></td>
                <td>{ROTULO_GRUPO[l.grupo]}</td>
                <td className="num">{l.cre === null ? <span className="sel-falta">sem CRE</span> : num(l.cre)}</td>
                <td>{ROTULO_FUNCAO[l.insc.funcao]}{l.insc.aceitaOutra ? " +" : ""}</td>
                <td className="num">{l.insc.opcoes.length}</td>
                <td><span className={"sel-sit sel-sit-" + l.situacao}>{ROTULO_SIT[l.situacao]}</span>{l.manual && <small>ajuste</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sel-nota">O sinal + ao lado da função indica que o candidato aceita a outra função (ou, em Informática, a mídia remanescente).</p>
      {sel && <FichaInscricao l={sel} unidades={unidades} onFechar={fechar} aoMudar={aoMudar} />}
    </>
  );
}

function FichaInscricao({ l, unidades, onFechar, aoMudar }) {
  const gravar = useGravar();
  const i = l.insc;
  const [motivo, setMotivo] = useState(i.motivo || "");
  const [sorteio, setSorteio] = useState(i.sorteio ? String(i.sorteio) : "");
  const [aj, setAj] = useState({ unidadeId: i.ajuste?.unidadeId || "", funcao: i.ajuste?.funcao || i.funcao, nota: i.ajuste?.nota || "" });
  const [apagar, setApagar] = useState(false);
  const nomeU = id => unidades.find(u => u.id === id)?.nome || id || "";
  const mudar = async (campos, msg) => {
    if (await gravar(() => editarInscricao(i.email, campos), msg)) await aoMudar();
  };
  return (
    <Folha titulo={i.nome} onFechar={onFechar}>
      <dl className="sel-ficha">
        <div><dt>Curso</dt><dd>{ROTULO_CURSO[i.curso]}, {i.ano}º ano · matrícula {i.matricula}</dd></div>
        <div><dt>Contato</dt><dd>{i.email}</dd></div>
        <div><dt>Nascimento e bairro</dt><dd>{dataBR(i.nascimento)} · {i.bairro}</dd></div>
        <div><dt>CRE e classificação</dt><dd>{l.cre === null ? "Sem CRE na lista importada" : `${num(l.cre)} · ${l.classificacao}º em ${ROTULO_GRUPO[l.grupo]}`}</dd></div>
        <div><dt>Função pretendida</dt><dd>{ROTULO_FUNCAO[i.funcao]} {i.aceitaOutra ? (i.curso === "informatica" ? "(aceita mídia remanescente)" : "(aceita a outra função)") : "(só esta)"}</dd></div>
        <div><dt>Na prévia</dt><dd>{ROTULO_SIT[l.situacao]}{l.situacao === "alocado" && ` · ${nomeU(l.unidadeId)} · ${ROTULO_FUNCAO[l.funcao]}${l.opcao ? ` · ${l.opcao}ª opção` : ""}`}</dd></div>
      </dl>
      <h3>Unidades, na ordem do candidato</h3>
      <ol className="sel-ordem-lida">{i.opcoes.map(id => <li key={id}>{nomeU(id)}</li>)}</ol>

      <h3>Sorteio de desempate</h3>
      <p className="sel-nota">Só quando CRE e data de nascimento empatam. Registre a ordem tirada no sorteio (1 vem antes de 2).</p>
      <div className="sel-barra-linha">
        <input className="sel-curto" type="number" min={1} value={sorteio} onChange={e => setSorteio(e.target.value)} aria-label="Ordem no sorteio" />
        <Botao tom="claro" onClick={() => void mudar({ sorteio: sorteio ? Number(sorteio) : null }, "Sorteio registrado.")}>Registrar</Botao>
      </div>

      <h3>Alocação pela coordenação</h3>
      <p className="sel-nota">Para vaga remanescente aceita pelo candidato ou admissão excepcional. A alocação feita aqui passa na frente da regra e sai marcada no resultado.</p>
      <div className="sel-form-linha">
        <select value={aj.unidadeId} onChange={e => setAj({ ...aj, unidadeId: e.target.value })} aria-label="Unidade">
          <option value="">Unidade</option>
          {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
        <select value={aj.funcao} onChange={e => setAj({ ...aj, funcao: e.target.value })} aria-label="Função">{FUNCOES.map(k => <option key={k} value={k}>{ROTULO_FUNCAO[k]}</option>)}</select>
      </div>
      <Campo rotulo="Justificativa (sai no documento)"><input value={aj.nota} onChange={e => setAj({ ...aj, nota: e.target.value })} maxLength={160} placeholder="Ex.: vaga remanescente oferecida e aceita em 02/03" /></Campo>
      <div className="sel-barra-linha">
        <Botao tom="claro" disabled={!aj.unidadeId || aj.nota.trim().length < 5} onClick={() => void mudar({ ajuste: { ...aj, nota: aj.nota.trim() } }, "Alocação registrada.")}>Registrar alocação</Botao>
        {i.ajuste && <Botao tom="texto" onClick={() => void mudar({ ajuste: null }, "Alocação manual retirada.")}>Retirar</Botao>}
      </div>

      <h3>Indeferimento ou desistência</h3>
      <Campo rotulo="Motivo (o candidato vê)"><input value={motivo} onChange={e => setMotivo(e.target.value)} maxLength={200} /></Campo>
      <div className="sel-barra-linha">
        {i.situacao ? <Botao tom="claro" onClick={() => void mudar({ situacao: null, motivo: "" }, "Inscrição voltou a concorrer.")}>Voltar a concorrer</Botao> : (
          <>
            <Botao tom="alerta" disabled={motivo.trim().length < 5} onClick={() => void mudar({ situacao: "indeferida", motivo: motivo.trim() }, "Inscrição indeferida.")}>Indeferir</Botao>
            <Botao tom="claro" onClick={() => void mudar({ situacao: "desistente", motivo: motivo.trim() }, "Desistência registrada.")}>Registrar desistência</Botao>
          </>
        )}
        {apagar ? (
          <span className="sel-confirmar">Apagar de vez?
            <Botao tom="alerta" onClick={async () => { if (await gravar(() => excluirInscricao(i.email), "Inscrição apagada.")) { onFechar(); await aoMudar(); } }}>Sim, apagar</Botao>
            <Botao tom="texto" onClick={() => setApagar(false)}>Não</Botao>
          </span>
        ) : <Botao tom="texto" onClick={() => setApagar(true)}><IcLixo size={16} /> Apagar (teste ou duplicada)</Botao>}
      </div>
    </Folha>
  );
}

/* ── CRE ──────────────────────────────────────────────────────────────── */

function Cre({ lista, resultado, aoMudar }) {
  const gravar = useGravar();
  const avisar = useAviso();
  const [texto, setTexto] = useState("");
  const [lendo, setLendo] = useState(false);
  const [trocar, setTrocar] = useState(false);
  const lido = useMemo(() => lerListaCre(texto), [texto]);
  const semCre = resultado.linhas.filter(l => l.situacao === "pendente");
  const arquivo = async a => {
    if (!a) return;
    setLendo(true);
    try {
      const t = /\.pdf$/i.test(a.name) || a.type === "application/pdf" ? await (await import("./pdf.js")).textoDoPdf(a) : await a.text();
      setTexto(t);
      if (!lerListaCre(t).linhas.length) avisar("Não encontrei linhas com matrícula, nome e CRE neste arquivo. Se for um PDF digitalizado (imagem), copie a tabela da planilha e cole abaixo.", "erro");
    } catch (erro) {
      console.error(erro);
      avisar("Não consegui abrir este arquivo. Tente colar o conteúdo no campo abaixo.", "erro");
    } finally {
      setLendo(false);
    }
  };
  const gravarLista = async () => {
    setTrocar(false);
    if (await gravar(() => salvarCre(lido.linhas), "Lista de CRE gravada.")) {
      setTexto("");
      await aoMudar();
    }
  };
  return (
    <>
      <div className="sel-cartao sel-form">
        <h3>Importar a lista oficial de CRE</h3>
        <p className="sel-nota">Envie o PDF ou o CSV emitido pelo sistema acadêmico, ou copie a tabela (do PDF ou da planilha) e cole no campo. Cada linha precisa ter matrícula, nome e CRE, em qualquer ordem. O arquivo é lido neste computador e só a lista vai para o banco, visível apenas para a gestão.</p>
        <label className="sel-btn sel-btn-claro sel-arquivo">
          <IcSubir size={18} /> {lendo ? "Lendo o arquivo…" : "Escolher PDF, CSV ou TXT"}
          <input type="file" accept=".pdf,.csv,.txt,application/pdf,text/csv,text/plain" hidden onChange={e => void arquivo(e.target.files?.[0]).then(() => (e.target.value = ""))} />
        </label>
        <Campo rotulo="Ou cole a tabela aqui"><textarea rows={6} value={texto} onChange={e => setTexto(e.target.value)} placeholder={"202514610001  Fulano de Tal  87,50\n202514610002  Beltrana da Silva  91,20"} /></Campo>
        {texto.trim() && (
          <>
            <p className={"sel-retorno " + (lido.linhas.length ? "sel-retorno-ok" : "sel-retorno-alerta")}>
              <strong>{lido.linhas.length === 1 ? "1 aluno lido" : `${lido.linhas.length} alunos lidos`}</strong>
              {lido.ignoradas.length > 0 && <span> · {lido.ignoradas.length} linhas com matrícula não puderam ser lidas (veja abaixo)</span>}
            </p>
            {lido.linhas.length > 0 && (
              <div className="sel-tabela-rolavel sel-previa">
                <table className="sel-tabela">
                  <thead><tr><th>Matrícula</th><th>Nome</th><th className="num">CRE</th></tr></thead>
                  <tbody>{lido.linhas.slice(0, 8).map(l => <tr key={l.matricula}><td>{l.matricula}</td><td>{l.nome}</td><td className="num">{num(l.cre)}</td></tr>)}</tbody>
                </table>
                {lido.linhas.length > 8 && <p className="sel-nota">… e mais {lido.linhas.length - 8}.</p>}
              </div>
            )}
            {lido.ignoradas.length > 0 && <pre className="sel-ignoradas">{lido.ignoradas.slice(0, 12).join("\n")}</pre>}
            {trocar ? (
              <span className="sel-confirmar">A lista atual ({lista.length} alunos) será trocada pela nova ({lido.linhas.length}).
                <Botao onClick={() => void gravarLista()}>Trocar a lista</Botao>
                <Botao tom="texto" onClick={() => setTrocar(false)}>Cancelar</Botao>
              </span>
            ) : <Botao disabled={!lido.linhas.length} onClick={() => (lista.length ? setTrocar(true) : void gravarLista())}>Gravar a lista ({lido.linhas.length})</Botao>}
          </>
        )}
      </div>
      <div className="sel-cartao">
        <h3>Situação</h3>
        <p><strong>{lista.length}</strong> {lista.length === 1 ? "aluno" : "alunos"} na lista gravada. <strong>{resultado.linhas.length - semCre.length}</strong> de {resultado.linhas.length} inscrições têm CRE.</p>
        {semCre.length > 0 && (
          <>
            <p className="sel-retorno sel-retorno-alerta"><strong>Inscrições sem CRE</strong><span> A matrícula não está na lista. Pode ser erro de digitação do candidato (corrija com ele) ou aluno fora da lista importada.</span></p>
            <ul className="sel-pendentes">{semCre.map(l => <li key={l.insc.email}>{l.insc.nome} · matrícula {l.insc.matricula} · {ROTULO_GRUPO[l.grupo]}</li>)}</ul>
          </>
        )}
      </div>
    </>
  );
}

/* ── Classificação, alocação e publicação ─────────────────────────────── */

function linhasDaEtapa(etapa, inscricoes, previa) {
  const pub = inscricoes.filter(i => i[etapa]);
  if (!pub.length) return { linhas: previa, publicada: false };
  return {
    publicada: true,
    linhas: pub.map(i => {
      const r = i[etapa];
      return { insc: i, grupo: grupoDaLista(i), cre: r.cre, classificacao: r.classificacao, situacao: r.situacao, unidadeId: r.unidadeId, funcao: r.funcao, opcao: r.opcao, manual: r.manual };
    }),
  };
}

function baixar(nomeArquivo, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Arquivo que o app de relatórios importa em Cadastros para criar a equipe de cada unidade. */
function arquivoParaOApp(linhas, s) {
  const unidades = s.unidades || [];
  return JSON.stringify({
    tipo: "asa-verde-selecao",
    versao: 1,
    ano: s.ano,
    edital: s.edital,
    geradoEm: new Date().toISOString(),
    unidades: unidadesDaSelecao(s).map(u => ({ id: u.id, nome: u.nome, tipo: u.tipo, bairro: u.bairro || "" })),
    selecionados: linhas.filter(l => l.situacao === "alocado" && l.unidadeId && l.funcao).map(l => ({
      email: l.insc.email, nome: l.insc.nome, matricula: l.insc.matricula, curso: l.insc.curso, ano: l.insc.ano,
      unidadeId: l.unidadeId, unidadeNome: unidades.find(u => u.id === l.unidadeId)?.nome || "", funcao: l.funcao,
    })),
  }, null, 2);
}

/** Planilha com todas as inscrições e o resultado: CSV com ";" e BOM, que abre direto no Excel e no Power BI. */
function planilhaDoResultado(linhas, s) {
  const nomeU = id => s.unidades?.find(u => u.id === id)?.nome || "";
  const celula = v => {
    const t = v === null || v === undefined ? "" : String(v);
    return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const cab = ["Nome", "E-mail", "Matrícula", "Curso", "Ano", "CRE", "Classificação", "Situação", "Unidade", "Função", "Opção atendida", "Função pretendida", "Bairro"];
  const corpo = linhas.map(l => [l.insc.nome, l.insc.email, l.insc.matricula, ROTULO_CURSO[l.insc.curso], l.insc.ano, l.cre === null ? "" : String(l.cre).replace(".", ","), l.classificacao ?? "", ROTULO_SIT[l.situacao], nomeU(l.unidadeId), l.funcao ? ROTULO_FUNCAO[l.funcao] : "", l.opcao ?? "", ROTULO_FUNCAO[l.insc.funcao], l.insc.bairro]);
  return "﻿" + [cab, ...corpo].map(l => l.map(celula).join(";")).join("\r\n");
}

function Resultado({ s, inscricoes, resultado, aoMudar }) {
  const gravar = useGravar();
  const [confirma, setConfirma] = useState(null);
  const { linhas, quadro, avisos } = resultado;
  const alocados = linhas.filter(l => l.situacao === "alocado");
  const reserva = g => linhas.filter(l => l.grupo === g && l.situacao === "reserva");
  const maReserva = [...reserva("ma3"), ...reserva("ma2")];
  const abertas = inscricoesAbertas(s);
  const cancelar = useCallback(() => setConfirma(null), []);
  if (!linhas.length) return <Vazio titulo="Ainda não há o que classificar" Icone={IcLista}>A classificação aparece aqui assim que houver inscrições e a lista de CRE.</Vazio>;

  const publicar = async () => {
    const qual = confirma;
    setConfirma(null);
    if (await gravar(() => publicarResultado(qual, linhas, s), qual === "final" ? "Resultado final publicado." : "Resultado preliminar publicado.")) await aoMudar();
  };
  const final = linhasDaEtapa("final", inscricoes, linhas);
  const prefixo = `asa-verde-selecao-${s.ano}`;

  return (
    <>
      <p className="sel-nota">
        Esta é a aplicação da regra do edital sobre as inscrições e o CRE de agora; refaz sozinha a cada mudança. O candidato só vê o resultado depois de publicado.
        {s.preliminarEm && ` Preliminar publicado em ${dataBR(s.preliminarEm)}.`}{s.finalEm && ` Final publicado em ${dataBR(s.finalEm)}.`}
      </p>
      {avisos.length > 0 && (
        <div className="sel-retorno sel-retorno-alerta sel-retorno-bloco">
          <IcAlerta size={24} />
          <div><strong>Para conferir antes de publicar</strong><ul>{avisos.map(a => <li key={a}>{a}</li>)}</ul></div>
        </div>
      )}
      <div className="sel-quadro">
        {quadro.map(q => {
          const totalU = q.vagas.ambiental + q.vagas.midia + q.vagas.planejamento;
          return (
            <section key={q.unidade.id} className={"sel-cartao sel-unidade sel-" + q.unidade.tipo}>
              <header>
                <span className="sel-unidade-icone">{q.unidade.tipo === "escola" ? <IcEscola /> : <IcCiei />}</span>
                <div><strong>{q.unidade.nome}</strong><small>{q.unidade.tipo === "escola" ? "Escola" : "CIEI"}{q.unidade.bairro ? ` · ${q.unidade.bairro}` : ""}</small></div>
                <b className={q.equipe.length >= totalU ? "cheia" : ""}>{q.equipe.length}/{totalU}</b>
              </header>
              {FUNCOES.map(k => {
                const Icone = ICONE_FUNCAO[k];
                const gente = q.equipe.filter(l => l.funcao === k);
                return (
                  <div key={k} className={"sel-funcao-linha sel-f-" + k}>
                    <span className="sel-funcao-nome"><Icone size={16} /> {ROTULO_FUNCAO[k]}</span>
                    {gente.map(l => (
                      <span key={l.insc.email} className="sel-pessoa" title={l.insc.ajuste?.nota || ""}>
                        {l.insc.nome}
                        <small>{l.cre !== null ? num(l.cre) : "sem CRE"} · {l.grupo === "inf" ? "Inf." : `${l.insc.ano}º MA`}{l.opcao ? ` · ${l.opcao}ª opção` : ""}{l.manual ? " · ajuste" : ""}</small>
                      </span>
                    ))}
                    {Array.from({ length: Math.max(0, q.livres[k]) }, (_, i) => <span key={i} className="sel-pessoa sel-vaga">vaga aberta</span>)}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      {[{ titulo: "Reserva de Meio Ambiente", l: maReserva }, { titulo: "Reserva de Informática", l: reserva("inf") }].map(b => b.l.length > 0 && (
        <details key={b.titulo} className="sel-cartao sel-reserva-bloco">
          <summary><IcPessoas size={22} /><span><strong>{b.titulo}</strong><small>{b.l.length} na ordem de classificação</small></span></summary>
          <ol className="sel-reserva">
            {b.l.map(l => (
              <li key={l.insc.email}><b>{l.classificacao}º</b> {l.insc.nome} <small>{num(l.cre)} · {ROTULO_GRUPO[l.grupo]} · quer {ROTULO_FUNCAO[l.insc.funcao].toLowerCase()}{l.insc.aceitaOutra ? " +" : ""} · {l.insc.opcoes.length} {l.insc.opcoes.length === 1 ? "opção" : "opções"}</small></li>
            ))}
          </ol>
        </details>
      ))}

      <div className="sel-cartao sel-publicar">
        <h3><IcMegafone size={22} /> Publicação</h3>
        <p className="sel-nota">Publicar grava para cada candidato a situação que está nesta tela e encerra as inscrições. O preliminar abre o prazo de recurso; depois dos ajustes, publique o final.</p>
        <div className="sel-barra-linha">
          <Botao tom={s.etapa === "preparacao" ? "principal" : "claro"} onClick={() => setConfirma("preliminar")}>{s.preliminarEm ? "Republicar o preliminar" : "Publicar resultado preliminar"}</Botao>
          <Botao tom={s.etapa === "preliminar" ? "principal" : "claro"} disabled={s.etapa === "preparacao"} onClick={() => setConfirma("final")}>{s.finalEm ? "Republicar o final" : "Publicar resultado final"}</Botao>
        </div>
      </div>

      <div className="sel-cartao sel-publicar">
        <h3><IcBaixar size={22} /> Levar o resultado</h3>
        <p className="sel-nota">
          O arquivo para o app de relatórios leva os selecionados do resultado final, cada um com a unidade e a função. No app, ele é importado em Cadastros e cria a equipe de cada unidade.
          {!final.publicada && " Fica disponível depois da publicação do resultado final."}
        </p>
        <div className="sel-barra-linha">
          <Botao tom={final.publicada ? "citron" : "claro"} disabled={!final.publicada} onClick={() => baixar(`${prefixo}-para-o-app.json`, arquivoParaOApp(final.linhas, s), "application/json")}><IcBaixar size={18} /> Arquivo para o app de relatórios</Botao>
          <Botao tom="claro" onClick={() => baixar(`${prefixo}-${final.publicada ? "resultado-final" : "previa"}.csv`, planilhaDoResultado(final.publicada ? final.linhas : linhas, s), "text/csv;charset=utf-8")}><IcBaixar size={18} /> Planilha ({final.publicada ? "resultado final" : "prévia"})</Botao>
        </div>
      </div>

      {confirma && (
        <Folha titulo={confirma === "final" ? "Publicar o resultado final?" : "Publicar o resultado preliminar?"} onFechar={cancelar} rodape={<><Botao tom="claro" onClick={cancelar}>Ainda não</Botao><Botao onClick={() => void publicar()}>Publicar</Botao></>}>
          <div className="sel-numeros">
            <div><b>{alocados.length}</b><span>alocados</span></div>
            <div><b>{maReserva.length + reserva("inf").length}</b><span>na reserva</span></div>
            <div><b>{linhas.filter(l => l.situacao === "pendente").length}</b><span>sem CRE</span></div>
            <div><b>{quadro.reduce((n, q) => n + FUNCOES.reduce((m, k) => m + Math.max(0, q.livres[k]), 0), 0)}</b><span>vagas abertas</span></div>
          </div>
          {abertas && <p className="sel-nota sel-nota-erro">As inscrições ainda estão abertas. Publicar encerra as inscrições.</p>}
          {avisos.map(a => <p key={a} className="sel-nota sel-nota-erro">{a}</p>)}
          <p className="sel-nota">Cada candidato verá a própria situação ao entrar na página da seleção com a conta de aluno. Os documentos para assinatura ficam na aba Documentos.</p>
        </Folha>
      )}
    </>
  );
}

/* ── Documentos (prontos para imprimir ou salvar em PDF) ──────────────── */

const DOCS = [
  { v: "homologadas", titulo: "Inscrições homologadas", sobre: "Lista de quem se inscreveu, com as indeferidas e o motivo", Icone: IcLista },
  { v: "preliminar", titulo: "Resultado preliminar", sobre: "Classificação e alocação, para abrir o prazo de recurso", Icone: IcArquivo },
  { v: "final", titulo: "Resultado final", sobre: "Classificação e alocação definitivas", Icone: IcCertoCirculo },
  { v: "reserva", titulo: "Cadastro de reserva", sobre: "Classificados sem vaga, na ordem de convocação", Icone: IcPessoas },
];

function Documentos({ s, inscricoes, resultado }) {
  const [tipo, setTipo] = useState(null);
  return (
    <>
      <div className="sel-docs sel-sem-imprimir">
        {DOCS.map(d => (
          <button key={d.v} type="button" className={"sel-cartao sel-doc" + (tipo === d.v ? " on" : "")} aria-pressed={tipo === d.v} onClick={() => setTipo(d.v)}>
            <d.Icone size={26} /><strong>{d.titulo}</strong><span>{d.sobre}</span>
          </button>
        ))}
      </div>
      {!tipo ? <p className="sel-nota">Escolha o documento. Ele abre pronto para imprimir ou salvar em PDF, no modelo do edital, para a assinatura eletrônica e a publicação no site do IFPB.</p> : (
        <>
          <div className="sel-barra-linha sel-sem-imprimir"><Botao onClick={() => window.print()}><IcImprimir size={18} /> Imprimir ou salvar em PDF</Botao></div>
          <Papel tipo={tipo} s={s} inscricoes={inscricoes} previa={resultado.linhas} />
        </>
      )}
    </>
  );
}

function Papel({ tipo, s, inscricoes, previa }) {
  const unidades = s.unidades || [];
  const nomeU = id => unidades.find(u => u.id === id)?.nome || "";
  const etapa = tipo === "preliminar" ? "preliminar" : "final";
  const { linhas, publicada } = tipo === "homologadas" ? { linhas: previa, publicada: true } : linhasDaEtapa(etapa, inscricoes, previa);
  const hoje = new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const titulo = { homologadas: "INSCRIÇÕES HOMOLOGADAS", preliminar: "RESULTADO PRELIMINAR DA CLASSIFICAÇÃO E DA ALOCAÇÃO", final: "RESULTADO FINAL DA CLASSIFICAÇÃO E DA ALOCAÇÃO", reserva: "LISTA DE CLASSIFICAÇÃO PARA POSSÍVEL CONVOCAÇÃO" }[tipo];
  const alocados = linhas.filter(l => l.situacao === "alocado");
  const ordemU = l => unidades.findIndex(u => u.id === l.unidadeId);
  const porUnidade = (a, b) => ordemU(a) - ordemU(b) || FUNCOES.indexOf(a.funcao) - FUNCOES.indexOf(b.funcao) || (b.cre ?? -1) - (a.cre ?? -1);
  const manuais = alocados.filter(l => l.manual);
  const porClass = (a, b) => (a.classificacao ?? 9999) - (b.classificacao ?? 9999);
  const ma = l => l.grupo !== "inf";
  const reserva = linhas.filter(l => l.situacao === "reserva");
  const tabelaAlocados = l => (
    <table>
      <thead><tr><th>Nome</th><th>Curso e ano</th><th>CRE</th><th>Unidade designada</th><th>Função</th></tr></thead>
      <tbody>{[...l].sort(porUnidade).map(x => <tr key={x.insc.email}><td>{x.insc.nome}{x.manual ? " *" : ""}</td><td>{ROTULO_GRUPO[x.grupo]}</td><td>{x.cre === null ? "*" : num(x.cre)}</td><td>{nomeU(x.unidadeId)}</td><td>{ROTULO_FUNCAO[x.funcao]}</td></tr>)}</tbody>
    </table>
  );
  const tabelaReserva = l => (
    <table>
      <thead><tr><th>Classificação</th><th>Matrícula</th><th>Nome</th><th>Curso e ano</th><th>CRE</th><th>1ª opção</th><th>Resultado</th></tr></thead>
      <tbody>{[...l].sort(porClass).map(x => <tr key={x.insc.email}><td>{x.classificacao}</td><td>{x.insc.matricula}</td><td>{x.insc.nome}</td><td>{ROTULO_GRUPO[x.grupo]}</td><td>{num(x.cre)}</td><td>{nomeU(x.insc.opcoes[0])}</td><td>Classificado</td></tr>)}</tbody>
    </table>
  );
  return (
    <article className="sel-papel">
      {!publicada && <p className="sel-papel-previa sel-sem-imprimir">Prévia: esta etapa ainda não foi publicada. O documento reflete as inscrições e o CRE de agora.</p>}
      <header>
        <p>MINISTÉRIO DA EDUCAÇÃO</p>
        <p>SECRETARIA DE EDUCAÇÃO PROFISSIONAL E TECNOLÓGICA</p>
        <p>INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DA PARAÍBA – CAMPUS SANTA RITA</p>
      </header>
      <h1>{titulo}</h1>
      <h2>{s.edital.toUpperCase()}<br />SELEÇÃO DE DISCENTES PARA ESTÁGIO NO ÂMBITO DO PROJETO ASA VERDE {s.ano}</h2>
      {tipo === "homologadas" && (
        <>
          <p>O Instituto Federal de Educação, Ciência e Tecnologia da Paraíba – Campus Santa Rita torna pública a relação das inscrições recebidas no processo seletivo regido pelo {s.edital}, referente ao Projeto Asa Verde {s.ano}.</p>
          <table>
            <thead><tr><th>Nome</th><th>Matrícula</th><th>Curso e ano</th><th>Função pretendida</th><th>Situação</th></tr></thead>
            <tbody>
              {[...linhas].sort((a, b) => a.insc.nome.localeCompare(b.insc.nome, "pt-BR")).map(x => (
                <tr key={x.insc.email}><td>{x.insc.nome}</td><td>{x.insc.matricula}</td><td>{ROTULO_GRUPO[x.grupo]}</td><td>{ROTULO_FUNCAO[x.insc.funcao]}</td><td>{x.situacao === "indeferida" ? `Indeferida: ${x.insc.motivo || ""}` : x.situacao === "desistente" ? "Desistência" : "Homologada"}</td></tr>
              ))}
            </tbody>
          </table>
          <p>Total: {linhas.length} inscrições.</p>
        </>
      )}
      {(tipo === "preliminar" || tipo === "final") && (
        <>
          <p>O Instituto Federal de Educação, Ciência e Tecnologia da Paraíba – Campus Santa Rita, no uso de suas atribuições, torna público o {tipo === "final" ? "Resultado Final" : "Resultado Preliminar"} da Classificação e da Alocação dos candidatos inscritos no processo seletivo regido pelo {s.edital}, referente ao Projeto Asa Verde {s.ano}.</p>
          <h3>Discentes do Curso Técnico em Meio Ambiente: educação ambiental e mídia</h3>
          {tabelaAlocados(alocados.filter(ma))}
          <h3>Discentes do Curso Técnico em Informática: planejamento e mídia</h3>
          {tabelaAlocados(alocados.filter(l => !ma(l)))}
          {manuais.length > 0 && <p className="sel-papel-nota">* Alocação registrada pela coordenação: {manuais.map(l => `${l.insc.nome} (${l.insc.ajuste?.nota || "vaga remanescente"})`).join("; ")}.</p>}
          <p>
            Este resultado foi elaborado em conformidade com os critérios estabelecidos no {s.edital} e {tipo === "final" ? "consolida a classificação e a alocação definitiva" : "apresenta a classificação e a alocação preliminar"} dos {alocados.length} discentes selecionados para atuação no Projeto Asa Verde {s.ano}.
            {tipo === "preliminar" ? " Cabe recurso no prazo e na forma previstos no edital." : " Em caso de desistência, desligamento ou vacância, poderá haver o aproveitamento de candidatos classificados, observada a ordem de classificação e a necessidade do projeto, nos termos do edital."}
          </p>
        </>
      )}
      {tipo === "reserva" && (
        <>
          <p>O Instituto Federal de Educação, Ciência e Tecnologia da Paraíba – Campus Santa Rita torna pública a Lista de Classificação para Possível Convocação dos candidatos classificados e não alocados no processo seletivo regido pelo {s.edital}. Os discentes relacionados poderão ser convocados em caso de desistência, vacância ou desligamento, observadas a ordem de classificação de cada curso e a necessidade do projeto.</p>
          <h3>Curso Técnico em Meio Ambiente</h3>
          {tabelaReserva(reserva.filter(ma))}
          <h3>Curso Técnico em Informática</h3>
          {tabelaReserva(reserva.filter(l => !ma(l)))}
          <p className="sel-papel-nota">Observação: a presente lista tem caráter de cadastro de reserva e não gera direito automático à convocação.</p>
        </>
      )}
      <p className="sel-papel-data">Santa Rita – PB, {hoje}.</p>
      <footer>
        <p>(assinado eletronicamente)</p>
        <p><strong>{s.assinaNome ? s.assinaNome.toUpperCase() : "________________________________"}</strong></p>
        <p>{s.assinaCargo}</p>
        {s.assinaPortaria && <p>{s.assinaPortaria}</p>}
      </footer>
    </article>
  );
}
