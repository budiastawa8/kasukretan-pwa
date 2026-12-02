export type ReadFileFilter = { name: string; extensions: string[] };

export type ReadBytesResult = {
  bytes: Uint8Array;
  filename: string;
};

/** Buka berkas lewat input file browser. */
export async function readBytes(
  filters: ReadFileFilter[] = [{ name: "Excel", extensions: ["xlsx", "xls"] }]
): Promise<ReadBytesResult | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = filters
      .flatMap((f) => f.extensions.map((ext) => `.${ext}`))
      .join(",");
    input.style.display = "none";
    document.body.appendChild(input);

    const cleanup = () => {
      input.remove();
    };

    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      const buf = await file.arrayBuffer();
      resolve({ bytes: new Uint8Array(buf), filename: file.name });
    });

    input.addEventListener("cancel", () => {
      cleanup();
      resolve(null);
    });

    input.click();
  });
}
