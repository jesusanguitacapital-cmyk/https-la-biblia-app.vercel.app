export const json = (body, status = 200, headers = {}) => new Response(
  JSON.stringify(body),
  {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  },
)

export const sendJson = (response, body, status = 200, headers = {}) => {
  if (response && typeof response.status === 'function' && typeof response.json === 'function') {
    const responseHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    }

    for (const [name, value] of Object.entries(responseHeaders)) {
      response.setHeader?.(name, value)
    }

    return response.status(status).json(body)
  }

  return json(body, status, headers)
}

export const readJsonBody = async (request) => {
  if (request?.body && typeof request.body === 'object') {
    return request.body
  }

  if (typeof request?.json === 'function') {
    return request.json()
  }

  if (typeof request?.body === 'string') {
    return JSON.parse(request.body)
  }

  return null
}
