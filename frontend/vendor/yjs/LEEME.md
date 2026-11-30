yjs-monaco.js: Yjs 13 + y-monaco + y-protocols (licencia MIT) empaquetados con esbuild para «Programar en pareja».
Se importa DESPUÉS de cargar Monaco (usa window.monaco). Para regenerarlo:
  npm i yjs y-monaco y-protocols esbuild
  npx esbuild entrada.js --bundle --format=esm --minify --alias:monaco-editor/esm/vs/editor/editor.api.js=./shim-monaco.js --outfile=yjs-monaco.js
