import ts from "typescript";
import path from "node:path";

const root = process.cwd();
const configPath = ts.findConfigFile(root, ts.sys.fileExists, "tsconfig.json");
if (!configPath) throw new Error("Project tsconfig.json required");
const config = ts.readConfigFile(configPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root, undefined, configPath);
const host = {
  getScriptFileNames: () => parsed.fileNames,
  getScriptVersion: () => "0",
  getScriptSnapshot: (file) => {
    const source = ts.sys.readFile(file);
    return source === undefined ? undefined : ts.ScriptSnapshot.fromString(source);
  },
  getCurrentDirectory: () => root,
  getCompilationSettings: () => parsed.options,
  getDefaultLibFileName: ts.getDefaultLibFilePath,
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
};
const service = ts.createLanguageService(host);
const files = parsed.fileNames.filter(file => {
  const relative = path.relative(root, file).split(path.sep).join("/");
  return !relative.startsWith(".next/") && !relative.startsWith("node_modules/");
});
const diagnostics = [
  ...(config.error ? [config.error] : []),
  ...parsed.errors,
  ...service.getCompilerOptionsDiagnostics(),
];
for (const file of files)
  diagnostics.push(
    ...service.getSyntacticDiagnostics(file),
    ...service.getSemanticDiagnostics(file),
    ...service.getSuggestionDiagnostics(file),
  );
const unique = new Map(diagnostics.map(item => [
  `${item.file?.fileName}:${item.start}:${item.code}:${ts.flattenDiagnosticMessageText(item.messageText, " ")}`,
  item,
]));
const format = {
  getCanonicalFileName: file => file,
  getCurrentDirectory: () => root,
  getNewLine: () => "\n",
};
if (unique.size) console.error(ts.formatDiagnostics([...unique.values()], format));
console.log(JSON.stringify({typescript: ts.version, files: files.length, diagnostics: unique.size}));
service.dispose();
process.exitCode = unique.size ? 1 : 0;
