// Peças de interface da Seleção (botões, campos, abas, folha de diálogo e avisos).
import { cloneElement, createElement, useCallback, useEffect, useId, useRef, useState } from "react";
import { AvisoCtx } from "./ganchos.js";
import { IcAlerta, IcCerto, IcCertoCirculo, IcFechar } from "./icones.jsx";

export function Botao({ tom = "principal", largo, className = "", type = "button", ...p }) {
  return <button type={type} className={`sel-btn sel-btn-${tom}${largo ? " sel-btn-largo" : ""} ${className}`} {...p} />;
}

/** Rótulo, campo, dica e mensagem de erro, ligados para leitores de tela. */
export function Campo({ rotulo, dica, erro, children }) {
  const id = useId();
  return (
    <div className={"sel-campo" + (erro ? " sel-campo-erro" : "")}>
      <label htmlFor={id}>{rotulo}</label>
      {/* O filho é um único input, select ou textarea: recebe o id do rótulo. */}
      {cloneElement(children, { id })}
      {dica && !erro && <small>{dica}</small>}
      {erro && <small className="sel-campo-msg" role="alert">{erro}</small>}
    </div>
  );
}
export function Marcar({ ligado, onChange, children, disabled }) {
  return (
    <label className={"sel-marcar" + (ligado ? " on" : "")}>
      <input type="checkbox" checked={ligado} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span className="sel-marcar-caixa" aria-hidden="true">{ligado && <IcCerto size={16} />}</span>
      <span>{children}</span>
    </label>
  );
}

export function Abas({ valor, onChange, itens }) {
  return (
    <div className="sel-abas" role="tablist">
      {itens.map(i => (
        <button key={i.v} type="button" role="tab" aria-selected={valor === i.v} className={valor === i.v ? "on" : ""} onClick={() => onChange(i.v)}>
          {i.Icone && <i.Icone size={18} />} {i.rotulo}
          {i.n > 0 && <b className="sel-aba-n">{i.n}</b>}
        </button>
      ))}
    </div>
  );
}

export function Vazio({ titulo, children, Icone = IcCertoCirculo }) {
  return (
    <div className="sel-vazio">
      {createElement(Icone, { size: 30 })}
      <strong>{titulo}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Diálogo em folha: fecha com Esc, com o X ou clicando fora. */
export function Folha({ titulo, onFechar, rodape, children }) {
  const caixa = useRef(null);
  useEffect(() => {
    const anterior = document.activeElement;
    caixa.current?.focus();
    const tecla = e => e.key === "Escape" && onFechar();
    document.addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = "";
      anterior?.focus?.();
    };
  }, [onFechar]);
  return (
    <div className="sel-folha-fundo" onMouseDown={e => e.target === e.currentTarget && onFechar()}>
      <section className="sel-folha" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} ref={caixa}>
        <header>
          <h2>{titulo}</h2>
          <button type="button" className="sel-folha-x" onClick={onFechar} aria-label="Fechar"><IcFechar /></button>
        </header>
        <div className="sel-folha-corpo">{children}</div>
        {rodape && <footer>{rodape}</footer>}
      </section>
    </div>
  );
}

/* ── Avisos (o retorno de cada gravação) ──────────────────────────────── */

export function Avisos({ children }) {
  const [aviso, setAviso] = useState(null);
  const relogio = useRef(0);
  const avisar = useCallback((texto, tipo = "ok") => {
    clearTimeout(relogio.current);
    setAviso({ texto, tipo });
    relogio.current = setTimeout(() => setAviso(null), tipo === "erro" ? 9000 : 4200);
  }, []);
  useEffect(() => () => clearTimeout(relogio.current), []);
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div className="sel-aviso-area" aria-live="polite">
        {aviso && (
          <div className={"sel-aviso sel-aviso-" + aviso.tipo} role={aviso.tipo === "erro" ? "alert" : "status"}>
            {aviso.tipo === "erro" ? <IcAlerta /> : <IcCertoCirculo />}
            <span>{aviso.texto}</span>
            <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso"><IcFechar size={16} /></button>
          </div>
        )}
      </div>
    </AvisoCtx.Provider>
  );
}
