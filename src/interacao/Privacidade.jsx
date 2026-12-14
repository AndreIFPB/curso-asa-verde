import { LINKS } from "../site/data.js";

// Canal para pedidos de acesso, correção ou remoção de dados.
const CONTATO = { rotulo: "mensagem direta no Instagram @projetoasaverde", href: LINKS.instagram };
const ATUALIZADO = "13 de dezembro de 2026";

const ext = { target: "_blank", rel: "noopener noreferrer" };

function Bloco({ titulo, children }) {
  return (
    <div className="part-bloco priv-bloco">
      <div className="part-intro">
        <h2>{titulo}</h2>
      </div>
      <div className="priv-txt">{children}</div>
    </div>
  );
}

export function Privacidade() {
  return (
    <section className="ch participe privacidade" id="privacidade" aria-labelledby="priv-tit">
      <div className="shell">
        <header className="ab in">
          <p className="ab-run">Privacidade</p>
          <h1 className="ab-tit" id="priv-tit">Como o site trata os seus dados</h1>
          <p className="ab-lead">
            Este site é mantido pela coordenação técnica do Projeto Asa Verde, no IFPB – Campus Santa Rita. Aqui está o que coletamos,
            para que usamos e como pedir correção ou remoção.
          </p>
        </header>

        <Bloco titulo="O que você envia">
          <h3>Depoimento</h3>
          <p>
            O nome como você quer que apareça, a sua relação com o projeto, a unidade (opcional) e o texto. O depoimento só é publicado
            na página Vozes com a sua autorização e depois da revisão da coordenação. De quem tem menos de 18 anos, publicamos apenas o
            primeiro nome.
          </p>
          <h3>“Esta página foi útil?”</h3>
          <p>A sua resposta e, se quiser, um comentário. Não pedimos nome.</p>
          <h3>Pesquisa de percepção</h3>
          <p>
            As respostas e, se quiser, um comentário e a unidade a que você está ligado. Não pedimos nome. Os resultados aparecem só
            somados, nos relatórios do projeto.
          </p>
          <h3>Inscrição na seleção de estagiários</h3>
          <p>
            Quem se inscreve na seleção entra com a conta institucional de aluno do IFPB e informa nome completo, matrícula, curso e
            ano, data de nascimento (critério de desempate), bairro (usado só para mostrar primeiro as unidades mais próximas), a função
            pretendida e as unidades em ordem de preferência. Esses dados servem apenas ao processo seletivo: são vistos pela coordenação
            do projeto, responsável pela seleção, e o resultado oficial é publicado pelo IFPB nos termos do edital. Na página, cada
            candidato vê somente a própria inscrição e o próprio resultado.
          </p>
        </Bloco>

        <Bloco titulo="Identificação anônima e visitas">
          <ul>
            <li>
              Para evitar respostas repetidas, o site cria um identificador anônimo guardado no seu navegador. Ele não contém nome,
              e-mail nem outro dado pessoal.
            </li>
            <li>Contamos as visitas e as páginas mais acessadas com o Vercel Web Analytics, que não usa cookies e não identifica quem visita.</li>
            <li>
              O curso de formação guarda o seu progresso e o nome do certificado apenas no seu navegador. Essas informações não são
              enviadas ao projeto.
            </li>
          </ul>
        </Bloco>

        <Bloco titulo="Onde os dados ficam">
          <ul>
            <li>
              Depoimentos, avaliações das páginas, respostas da pesquisa e inscrições da seleção ficam no Google Firebase, em servidores em São Paulo, com acesso
              restrito à coordenação do projeto.
            </li>
            <li>Os depoimentos publicados ficam no site enquanto ele estiver no ar ou até você pedir a remoção.</li>
            <li>Avaliações e respostas da pesquisa servem à avaliação do projeto e não são publicadas uma a uma.</li>
            <li>Os dados não são vendidos nem usados para outra finalidade.</li>
          </ul>
        </Bloco>

        <Bloco titulo="Fotografias">
          <p>
            As fotos mostram as atividades nas unidades atendidas. Na galeria e nas páginas do site, usamos imagens em que as crianças
            não podem ser identificadas: mãos, costas, planos abertos e os trabalhos produzidos nas atividades.
          </p>
          <p>
            Se você encontrar uma imagem que identifique você ou uma criança sob a sua responsabilidade, peça a retirada pelo contato
            abaixo.
          </p>
        </Bloco>

        <Bloco titulo="Seus direitos">
          <p>
            Pela Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018), você pode pedir acesso, correção ou exclusão dos dados que
            enviou ao site.
          </p>
          <p>
            Para isso, envie uma <a href={CONTATO.href} {...ext}>{CONTATO.rotulo}</a> dizendo qual dado ou imagem deve ser corrigido ou
            retirado.
          </p>
          <p className="priv-data">Atualizado em {ATUALIZADO}.</p>
        </Bloco>
      </div>
    </section>
  );
}
