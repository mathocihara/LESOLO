import { apiRequest } from './api.js'

export const CONSULTA_TIMEOUT_MS = 60_000

export class ConsultaTimeoutError extends Error {
  constructor() {
    super('A consulta demorou mais que o esperado. Tente novamente.')
    this.name = 'ConsultaTimeoutError'
  }
}

export async function consultarCoordenada(
  { latitude, longitude },
  { signal, acaoRepeticao, registroId, timeoutMs = CONSULTA_TIMEOUT_MS } = {},
) {
  const controller = new AbortController()
  let expirou = false
  const abortarPeloChamador = () => controller.abort(signal.reason)
  if (signal?.aborted) abortarPeloChamador()
  else signal?.addEventListener('abort', abortarPeloChamador, { once: true })
  const timeoutId = setTimeout(() => {
    expirou = true
    controller.abort()
  }, timeoutMs)

  try {
    return await apiRequest('/api/consultas/consultar', {
      method: 'POST', body: {
        latitude: Number(latitude),
        longitude: Number(longitude),
        ...(acaoRepeticao ? { acao_repeticao: acaoRepeticao } : {}),
        ...(registroId ? { registro_id: registroId } : {}),
      }, signal: controller.signal,
    })
  } catch (error) {
    if (expirou) throw new ConsultaTimeoutError()
    throw error
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', abortarPeloChamador)
  }
}

export function solicitarExplicacao(registroId, { signal } = {}) {
  return apiRequest('/api/explicacao', { method: 'POST', body: { registro_id: registroId }, signal })
}
