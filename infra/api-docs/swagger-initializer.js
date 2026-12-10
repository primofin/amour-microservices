/* global window, SwaggerUIBundle, SwaggerUIStandalonePreset */
window.onload = () => {
  window.ui = SwaggerUIBundle({
    url: './openapi.json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    // keep a pasted Bearer token across reloads; the session cookie persists on its own
    persistAuthorization: true,
    // NB: do not set tryItOutEnabled: with swagger-ui-dist 5.36 it breaks request building
    // ("Operation get_products not found"). Users click "Try it out" per operation instead.
    displayRequestDuration: true,
    docExpansion: 'list',
    filter: true,
    presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
    layout: 'StandaloneLayout',
  })
}
