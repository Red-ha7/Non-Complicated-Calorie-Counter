// Serve the barcode decoder from our own site instead of a public CDN, so the security policy can stay strict.
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { setZXingModuleOverrides } from "barcode-detector/ponyfill";

setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? wasmUrl : prefix + path),
});
