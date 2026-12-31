export async function readNotice(file: File) {
  if (file.size > 3 * 1024 * 1024) throw Error();
  if (/\.txt$/i.test(file.name)) {
    const text = await file.text();
    if (text.length > 60000) throw Error();
    return text;
  }
  if (!/\.pdf$/i.test(file.name)) throw Error();
  const { getDocument } = await import("unpdf/pdfjs");
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWorkerFetch: false,
    disableFontFace: true,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 12) throw Error();
    let text = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      for (const item of content.items)
        if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
      text += "\n";
      if (text.length > 60000) throw Error();
    }
    return text;
  } finally {
    await task.destroy();
  }
}
