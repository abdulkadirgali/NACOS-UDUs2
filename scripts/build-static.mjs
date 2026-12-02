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
