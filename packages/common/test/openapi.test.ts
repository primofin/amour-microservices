import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import SwaggerParser from '@apidevtools/swagger-parser'
import { openApiSpec, specOperations } from '../src/openapi.js'

type Json = Record<string, unknown>
const operations = () =>
  Object.entries(openApiSpec.paths as Record<string, Record<string, Json>>).flatMap(
    ([path, item]) => Object.entries(item).map(([method, op]) => ({ path, method, op })),
  )

describe('OpenAPI document', () => {
  it('is a valid OpenAPI 3.1 document with resolvable references', async () => {
    // validate() dereferences in place, so give it a copy
    await expect(
      SwaggerParser.validate(structuredClone(openApiSpec) as never),
    ).resolves.toBeDefined()
  })

  it('has unique operation ids, tags and a summary on every operation', () => {
    const ids = operations().map((o) => o.op.operationId)
    expect(new Set(ids).size).toBe(ids.length)
    for (const { path, method, op } of operations()) {
      expect(op.summary, `${method} ${path} summary`).toBeTruthy()
      expect(op.tags, `${method} ${path} tags`).toHaveLength(1)
    }
  })

  it('documents 401 on every protected operation and a body on every write', () => {
    // writes that legitimately take no body
    const noBody = ['/auth/logout', '/orders/{id}/confirm', '/orders/{id}/cancel']
    for (const { path, method, op } of operations()) {
      const responses = op.responses as Json
      if (op.security) expect(responses['401'], `${method} ${path} 401`).toBeDefined()
      if ((method === 'post' || method === 'patch') && !noBody.includes(path)) {
        expect(op.requestBody, `${method} ${path} body`).toBeDefined()
      }
    }
  })

  it('generates request bodies from the real validation schemas', () => {
    const schemas = (openApiSpec.components as { schemas: Record<string, Json> }).schemas
    const register = schemas.RegisterRequest as { required: string[]; properties: Json }
    expect(register.required).toEqual(['username', 'email', 'password'])
    expect(register.properties).toHaveProperty('email.format', 'email')
    expect(schemas.ProductInput).toHaveProperty('properties.originalPrice')
    expect(schemas.ProductPatch).toHaveProperty('properties.originalPrice.anyOf') // nullable on PATCH
    expect(specOperations()).toContain('GET /products/{id}')
  })

  it('matches the committed infra/api-docs/openapi.json (run `npm run docs:openapi`)', () => {
    const committed = JSON.parse(
      readFileSync(
        new URL('../../../infra/api-docs/openapi.json', import.meta.url),
        'utf8',
      ),
    )
    expect(committed).toEqual(JSON.parse(JSON.stringify(openApiSpec)))
  })
})
