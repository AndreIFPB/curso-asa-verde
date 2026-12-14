// Unidades de partida da seleção (as 17 do ciclo 2026). Depois de criada a seleção, a lista
// vive no banco e é a gestão que acrescenta, edita ou desativa unidades na aba "Edital e vagas".
// Os identificadores são os mesmos do app de relatórios: é por eles que o resultado é importado lá.
export const UNIDADES_INICIAIS = [
  ["anibal-limeira", "EMEF e EJA Aníbal Limeira", "escola", "Jardim Europa"],
  ["indio-piragibe", "EMEF Índio Piragibe", "escola", "Popular"],
  ["odilon-ribeiro-coutinho", "EMEF Odilon Ribeiro Coutinho", "escola", "Tibiri II"],
  ["estevao-carneiro-da-cunha", "EMEF Estevão José Carneiro da Cunha", "escola", "Várzea Nova"],
  ["emilia-cavalcante", "EMEF Emília Cavalcante de Morais Neta", "escola", "Lerolândia"],
  ["antonio-pereira-de-almeida", "EMEIF e EJA Dr. Antônio Pereira de Almeida", "escola", "Marcos Moura"],
  ["monsenhor-rafael-de-barros", "EMEF e EJA Monsenhor Rafael de Barros", "escola", "Liberdade"],
  ["jaime-lacet", "EMEIF e EJA Jaime Lacet", "escola", "Popular"],
  ["carlos-arnobio", "EMEF Prof. Carlos Arnóbio Maroja Di Pace", "escola", "Várzea Nova"],
  ["flavio-maroja-filho", "EMEIF e EJA Dr. Flávio Maroja Filho", "escola", "Tibiri II"],
  ["ciei-elias-herckmans", "CIEI Elias Herckmans", "ciei", "Popular"],
  ["ciei-heitel-santiago", "CIEI Heitel Santiago", "ciei", "Várzea Nova"],
  ["emeif-tiradentes", "EMEIF Tiradentes", "ciei", "Várzea Nova"],
  ["ciei-lourdes-serejo", "CIEI Lourdes Serejo", "ciei", "Heitel Santiago"],
  ["ciei-maria-carmelita", "CIEI Maria Carmelita Maroja Pedroza", "ciei", "Tibiri II"],
  ["ciei-carmelita-anexo", "CIEI Carmelita Maroja (Anexo)", "ciei", "Tibiri II"],
  ["ciei-nenzinha-ribeiro", "CIEI Nenzinha Ribeiro", "ciei", "Popular"],
].map(([id, nome, tipo, bairro]) => ({ id, nome, tipo, bairro, ativa: true }));
