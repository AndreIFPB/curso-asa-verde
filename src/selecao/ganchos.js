// Ganchos compartilhados pelas telas da Seleção: sessão, login, avisos e gravação.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { entrarComGoogle, observarSessao } from "./dados.js";

/** undefined enquanto verifica; null sem sessão; depois, o usuário do Firebase. */
export function useSessao() {
  const [usuario, setUsuario] = useState(undefined);
  useEffect(() => {
    let ativo = true;
    let cancelar = null;
    observarSessao(u => ativo && setUsuario(u ?? null))
      .then(f => {
        cancelar = f;
        if (!ativo) f();
      })
      .catch(() => ativo && setUsuario(null));
    return () => {
      ativo = false;
      cancelar?.();
    };
  }, []);
  return usuario;
}

export function useEntrar() {
  const [erro, setErro] = useState("");
  const entrar = async () => {
    setErro("");
    try {
      await entrarComGoogle();
    } catch (e) {
      if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request")
        setErro("Não foi possível entrar. Se o navegador bloqueou a janela de login, permita pop-ups para este site e tente de novo.");
    }
  };
  return [entrar, erro];
}

/* O componente <Avisos> (pecas.jsx) fornece a função de avisar a toda a tela. */
export const AvisoCtx = createContext(() => {});
export const useAviso = () => useContext(AvisoCtx);

const MENSAGEM_DE_ERRO = {
  "permission-denied": "O banco recusou a gravação. Confira se você está na conta certa e se as inscrições estão abertas.",
  unavailable: "Sem conexão com o banco. Confira a internet e tente de novo.",
};

/** Roda uma gravação e mostra o resultado: devolve true se deu certo. */
export function useGravar() {
  const avisar = useAviso();
  return useCallback(async (acao, mensagem) => {
    try {
      await acao();
      if (mensagem) avisar(mensagem);
      return true;
    } catch (erro) {
      console.error(erro);
      avisar(MENSAGEM_DE_ERRO[erro?.code] || "Não foi possível gravar. Tente de novo em instantes.", "erro");
      return false;
    }
  }, [avisar]);
}
