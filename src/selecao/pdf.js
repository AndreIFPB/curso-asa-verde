// Tira o texto de um PDF, linha por linha, no próprio aparelho (o arquivo não sai do navegador).
// O leitor de PDF é pesado e só é baixado quando a gestão realmente importa um PDF.

export async function textoDoPdf(arquivo) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise;
  const linhas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    const { items } = await pagina.getTextContent();
    // Junta os pedaços que estão na mesma altura da página: cada altura é uma linha da tabela.
    const porAltura = new Map();
    for (const it of items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const y = Math.round(it.transform[5] / 3);
      const chave = [y, y - 1, y + 1].find(k => porAltura.has(k)) ?? y;
      if (!porAltura.has(chave)) porAltura.set(chave, []);
      porAltura.get(chave).push({ x: it.transform[4], s: it.str });
    }
    for (const y of [...porAltura.keys()].sort((a, b) => b - a))
      linhas.push(porAltura.get(y).sort((a, b) => a.x - b.x).map(p => p.s).join(" ").replace(/\s+/g, " ").trim());
  }
  return linhas.join("\n");
}
