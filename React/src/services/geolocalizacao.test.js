import test from 'node:test'
import assert from 'node:assert/strict'
import { mensagemErroGeolocalizacao, obterLocalizacaoAtual, validarCoordenadas } from './geolocalizacao.js'

test('valida coordenadas geográficas e seus limites', () => {
  assert.deepEqual(validarCoordenadas('-90', '180'), { latitude: -90, longitude: 180 })
  assert.throws(() => validarCoordenadas(90.01, 0), /coordenadas inválidas/)
  assert.throws(() => validarCoordenadas(0, -180.01), /coordenadas inválidas/)
  assert.throws(() => validarCoordenadas(NaN, 0), /coordenadas inválidas/)
  assert.throws(() => validarCoordenadas(null, 0), /coordenadas inválidas/)
})

test('obtém posição e configura timeout do navegador', async () => {
  let options
  const geolocation = { getCurrentPosition(success, _error, suppliedOptions) {
    options = suppliedOptions
    success({ coords: { latitude: -25.43, longitude: -49.27 } })
  } }
  assert.deepEqual(await obterLocalizacaoAtual(geolocation), { latitude: -25.43, longitude: -49.27 })
  assert.equal(options.timeout, 15000)
})

test('traduz recusas, indisponibilidade e timeout do navegador', async () => {
  for (const [code, expected] of [[1, 'Permissão de localização negada'], [2, 'localização está indisponível'], [3, 'tempo limite']]) {
    await assert.rejects(obterLocalizacaoAtual({ getCurrentPosition(_success, error) { error({ code }) } }), new RegExp(expected))
  }
  await assert.rejects(obterLocalizacaoAtual(null), /não oferece geolocalização/)
  assert.match(mensagemErroGeolocalizacao({ code: 1 }), /manualmente/)
})
