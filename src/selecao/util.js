// Formatação de datas e números usada nas telas da Seleção.
export const dataBR = iso => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
export const horaBR = iso => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
export const num = n => (n === null || n === undefined ? "" : n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const hojeISO = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
