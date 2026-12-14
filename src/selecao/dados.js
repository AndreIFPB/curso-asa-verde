/**
 * Seleção de estagiários: leitura e gravação no Firestore do site (projeto site-asa-verde).
 *
 *   selecao_config/atual        configuração (edital, prazos, unidades e vagas, etapa). Leitura pública.
 *   selecao_inscricoes/{email}  uma inscrição por aluno. O aluno lê e altera só a própria, com
 *                               as inscrições abertas; resultado, ajuste e sorteio são da gestão.
 *   selecao_cre/{matricula}     lista oficial de CRE. Só a gestão lê e grava.
 *
 * Quem pode o quê está nas regras do banco (firestore.rules); as listas daqui só decidem o que a tela mostra.
 */
import { ADMINS, autenticacao, banco } from "../interacao/servicos.js";
import { resultadoDe } from "./regra.js";

/** Contas com o perfil de gestor da seleção. Precisa ser igual à função gestorSelecao() das regras. */
export const GESTORES = [...ADMINS, "andre.silva@ifpb.edu.br"];
export const DOMINIO_ALUNO = "@academico.ifpb.edu.br";

const email = u => (u?.email || "").toLowerCase();
export const contaGoogle = u => !!u && !u.isAnonymous && !!u.email;
export const ehGestor = u => contaGoogle(u) && u.emailVerified && GESTORES.includes(email(u));
export const ehAluno = u => contaGoogle(u) && u.emailVerified && email(u).endsWith(DOMINIO_ALUNO);

const agora = () => new Date().toISOString();
const COLECAO = { config: "selecao_config", inscricoes: "selecao_inscricoes", cre: "selecao_cre" };

/** Grava muitos documentos em lotes (o Firestore aceita até 500 operações por lote). */
async function emLotes(itens, operacao) {
  const { m, db } = await banco();
  for (let i = 0; i < itens.length; i += 400) {
    const lote = m.writeBatch(db);
    for (const item of itens.slice(i, i + 400)) operacao(lote, item, m, db);
    await lote.commit();
  }
}

/* ── Configuração ─────────────────────────────────────────────────────── */

export async function lerSelecao() {
  const { m, db } = await banco();
  const d = await m.getDoc(m.doc(db, COLECAO.config, "atual"));
  return d.exists() ? d.data() : null;
}

const inicioDoDia = data => (data ? Date.parse(data + "T00:00:00-03:00") : 0);
const fimDoDia = data => (data ? Date.parse(data + "T23:59:59-03:00") : 0);

/** Devolve a configuração como ficou gravada (com os prazos convertidos para as regras do banco). */
export async function salvarSelecao(s) {
  const { m, db } = await banco();
  const n = { ...s, abreMs: inicioDoDia(s.abreEm), fechaMs: fimDoDia(s.fechaEm), atualizadoEm: agora() };
  await m.setDoc(m.doc(db, COLECAO.config, "atual"), n);
  return n;
}

/* ── Inscrição do aluno ───────────────────────────────────────────────── */

export async function lerMinhaInscricao(emailDoAluno) {
  const { m, db } = await banco();
  const d = await m.getDoc(m.doc(db, COLECAO.inscricoes, emailDoAluno.toLowerCase()));
  return d.exists() ? d.data() : null;
}

export async function salvarInscricao(dados, nova) {
  const { m, db } = await banco();
  const em = agora();
  const d = nova ? { ...dados, criadoEm: em, atualizadoEm: em } : { ...dados, atualizadoEm: em };
  await m.setDoc(m.doc(db, COLECAO.inscricoes, dados.email), d, { merge: true });
  return d;
}

/* ── Gestão ───────────────────────────────────────────────────────────── */

export async function listarInscricoes() {
  const { m, db } = await banco();
  const r = await m.getDocs(m.collection(db, COLECAO.inscricoes));
  return r.docs.map(d => d.data()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function editarInscricao(emailDoAluno, campos) {
  const { m, db } = await banco();
  await m.updateDoc(m.doc(db, COLECAO.inscricoes, emailDoAluno), campos);
}

export async function excluirInscricao(emailDoAluno) {
  const { m, db } = await banco();
  await m.deleteDoc(m.doc(db, COLECAO.inscricoes, emailDoAluno));
}

export async function listarCre() {
  const { m, db } = await banco();
  const r = await m.getDocs(m.collection(db, COLECAO.cre));
  return r.docs.map(d => d.data());
}

/** Troca a lista de CRE inteira pela nova. */
export async function salvarCre(linhas) {
  const { m, db } = await banco();
  const novas = new Set(linhas.map(l => l.matricula));
  const antigas = (await m.getDocs(m.collection(db, COLECAO.cre))).docs.filter(d => !novas.has(d.id));
  await emLotes(antigas, (lote, d) => lote.delete(d.ref));
  await emLotes(linhas, (lote, l, mm, dd) => lote.set(mm.doc(dd, COLECAO.cre, l.matricula), l));
}

/**
 * Publica o resultado de uma etapa ("preliminar" ou "final"): grava em cada inscrição a situação
 * calculada e encerra as inscrições. Devolve a configuração atualizada.
 */
export async function publicarResultado(etapa, linhas, s) {
  const em = agora();
  await emLotes(linhas, (lote, l, m, db) => lote.update(m.doc(db, COLECAO.inscricoes, l.insc.email), { [etapa]: resultadoDe(l, em) }));
  return salvarSelecao({ ...s, etapa, aberta: false, [etapa === "preliminar" ? "preliminarEm" : "finalEm"]: em });
}

/* ── Sessão ───────────────────────────────────────────────────────────── */

export { entrarComGoogle, observarSessao } from "../interacao/servicos.js";

export async function sair() {
  const { m, auth } = await autenticacao();
  await m.signOut(auth);
}

// Só com os emuladores (npm run dev com VITE_EMULADOR=1): entra com uma conta de teste, sem a janela do Google.
if (import.meta.env?.DEV && import.meta.env?.VITE_EMULADOR === "1" && typeof window !== "undefined") {
  window.__entrarTeste = async emailDeTeste => {
    const { m, auth } = await autenticacao();
    const credencial = m.GoogleAuthProvider.credential(JSON.stringify({ sub: emailDeTeste, email: emailDeTeste, email_verified: true }));
    await m.signInWithCredential(auth, credencial);
  };
}
