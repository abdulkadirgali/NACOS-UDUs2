import { cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = path.join(projectRoot, 'dist');

rmSync(outputDirectory, { recursive: true, force: true });
mkdirSync(outputDirectory, { recursive: true });

copyFileSync(path.join(projectRoot, 'index.html'), path.join(outputDirectory, 'index.html'));
copyFileSync(path.join(projectRoot, 'styles.css'), path.join(outputDirectory, 'styles.css'));
cpSync(path.join(projectRoot, 'js'), path.join(outputDirectory, 'js'), { recursive: true });
cpSync(path.join(projectRoot, 'public'), path.join(outputDirectory, 'public'), { recursive: true });

const pdfJsOutput = path.join(outputDirectory, 'public', 'vendor', 'pdfjs');
mkdirSync(pdfJsOutput, { recursive: true });
copyFileSync(path.join(projectRoot, 'node_modules', 'pdfjs-dist', 'build', 'pdf.min.mjs'), path.join(pdfJsOutput, 'pdf.min.mjs'));
copyFileSync(path.join(projectRoot, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs'), path.join(pdfJsOutput, 'pdf.worker.min.mjs'));
