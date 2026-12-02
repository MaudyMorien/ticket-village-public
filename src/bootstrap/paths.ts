import { fileURLToPath } from 'node:url';

// Compiled files run from dist/bootstrap/; the project root is two levels up.
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const STATE_DIR = fileURLToPath(new URL('../../state/', import.meta.url));
/** Your private projects; git-ignored, projects.example.json shows the format. */
export const PROJECTS_FILE = fileURLToPath(new URL('../../projects.json', import.meta.url));
