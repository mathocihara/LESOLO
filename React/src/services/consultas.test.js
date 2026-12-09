import test from 'node:test'
import assert from 'node:assert/strict'
import { consultarCoordenada, CONSULTA_TIMEOUT_MS, ConsultaTimeoutError } from './consultas.js'

test('envia coordenadas manuais com nove casas decimais sem arredondamento antecipado', async () => {
  const fetchOriginal = globalThis.fetch
  let requisicao
  globalThis.fetch = async (url, options) => {
    requisicao = { url, options }
    return { status: 200, ok: true, json: async () => ({}) }
  }
  try {
    await consultarCoordenada({ latitude: -24.724123789, longitude: -49.270123456 })
  } finally {
    globalThis.fetch = fetchOriginal
  }
  assert.match(requisicao.url, /\/api\/consultas\/consultar$/)
  assert.deepEqual(JSON.parse(requisicao.options.body), {
    latitude: -24.724123789,
    longitude: -49.270123456,
  })
})

test('aplica timeout de 60 segundos e aborta a requisição que excede o prazo', async () => {
  const fetchOriginal = globalThis.fetch
  let signal
  globalThis.fetch = (_url, options) => new Promise((_resolve, reject) => {
    signal = options.signal
    const rejeitarPorAbort = () => {
      const erro = new Error('The operation was aborted')
      erro.name = 'AbortError'
      reject(erro)
    }
    if (signal.aborted) rejeitarPorAbort()
    else signal.addEventListener('abort', rejeitarPorAbort, { once: true })
  })
  try {
    await assert.rejects(
      consultarCoordenada({ latitude: -24, longitude: -49 }, { timeoutMs: 10 }),
      (erro) => erro instanceof ConsultaTimeoutError
        && erro.message === 'A consulta demorou mais que o esperado. Tente novamente.',
    )
    assert.equal(signal.aborted, true)
    assert.equal(CONSULTA_TIMEOUT_MS, 60_000)
  } finally {
    globalThis.fetch = fetchOriginal
  }
})

test('permite nova tentativa e preserva resposta parcial antes do timeout', async () => {
  const fetchOriginal = globalThis.fetch
  let chamadas = 0
  globalThis.fetch = async () => {
    chamadas += 1
    if (chamadas === 1) {
      return { status: 200, ok: true, json: async () => ({ status_consulta: 'PARCIAL' }) }
    }
    return { status: 200, ok: true, json: async () => ({ status_consulta: 'COMPLETA' }) }
  }
  try {
    const parcial = await consultarCoordenada({ latitude: -24, longitude: -49 })
    const novaTentativa = await consultarCoordenada({ latitude: -25, longitude: -50 })
    assert.equal(parcial.status_consulta, 'PARCIAL')
    assert.equal(novaTentativa.status_consulta, 'COMPLETA')
    assert.equal(chamadas, 2)
  } finally {
    globalThis.fetch = fetchOriginal
  }
})

test('mantém os tratamentos existentes para falha de conexão e erro HTTP', async () => {
  const fetchOriginal = globalThis.fetch
  try {
    globalThis.fetch = async () => { throw new TypeError('offline') }
    await assert.rejects(
      consultarCoordenada({ latitude: -24, longitude: -49 }),
      /N[aã]o foi poss[ií]vel conectar [àa] API/,
    )

    globalThis.fetch = async () => ({
      status: 422,
      ok: false,
      json: async () => ({ detail: [{ msg: 'Input should be less than or equal to 0' }] }),
    })
    await assert.rejects(consultarCoordenada({ latitude: -24, longitude: -49 }), (erro) => (
      erro.status === 422 && erro.message === 'Input should be less than or equal to 0'
    ))
  } finally {
    globalThis.fetch = fetchOriginal
  }
})
