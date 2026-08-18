declare module "pandoc-wasm" {
  type PandocFiles = Record<string, string | Blob>;

  type ConvertResult = {
    stdout: string;
    stderr: string;
    warnings: unknown[];
    files: PandocFiles;
    mediaFiles: PandocFiles;
  };

  export function convert(
    options: Record<string, unknown>,
    stdin: string | null,
    files: PandocFiles,
  ): Promise<ConvertResult>;
}
