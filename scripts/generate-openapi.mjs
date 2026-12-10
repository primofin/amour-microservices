// Writes the OpenAPI document served by the api-docs container.
// Run through `npm run docs:openapi` (builds @amour/common first).
import { writeFile } from 'node:fs/promises'
import { openApiSpec } from '../packages/common/dist/openapi.js'

const out = new URL('../infra/api-docs/openapi.json', import.meta.url)
await writeFile(out, `${JSON.stringify(openApiSpec, null, 2)}\n`)
process.stdout.write(`wrote ${out.pathname}\n`)
