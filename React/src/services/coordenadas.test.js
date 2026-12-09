import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatarCoordenadaManual,
  posicaoCursorCoordenadaManual,
  validarCoordenadasManuais,
} from './coordenadas.js'

test('força sinal negativo sem alterar as casas decimais', () => {
  assert.equal(formatarCoordenadaManual('24.724123'), '-24.724123')
  assert.equal(formatarCoordenadaManual('-24.724123'), '-24.724123')
  assert.equal(formatarCoordenadaManual('24.724123789'), '-24.724123789')
  assert.equal(formatarCoordenadaManual(''), '')
})

test('remove sinais repetidos e caracteres inválidos e mantém um separador decimal', () => {
  assert.equal(formatarCoordenadaManual('--24.7-24123'), '-24.724123')
  assert.equal(formatarCoordenadaManual('24..724.123'), '-24.724123')
  assert.equal(formatarCoordenadaManual('24a,724123'), '-24.724123')
  assert.equal(posicaoCursorCoordenadaManual('-24.724123', 5), 5)
})

test('aceita limites inclusivos do hemisfério sul e ocidental', () => {
  assert.deepEqual(validarCoordenadasManuais('-90', '-180'), { latitude: -90, longitude: -180 })
  assert.deepEqual(validarCoordenadasManuais('-0', '-0'), { latitude: -0, longitude: -0 })
})

test('rejeita valores fora dos limites e campos vazios ou inválidos', () => {
  for (const valor of ['-90.0001', '0.0001']) {
    assert.throws(() => validarCoordenadasManuais(valor, '-50'), /latitude deve estar entre -90 e 0/)
  }
  for (const valor of ['-180.0001', '0.0001']) {
    assert.throws(() => validarCoordenadasManuais('-50', valor), /longitude deve estar entre -180 e 0/)
  }
  assert.throws(() => validarCoordenadasManuais('', '-50'), /latitude válida/)
  assert.throws(() => validarCoordenadasManuais('-50', '-'), /longitude válida/)
})

test('preserva quatro, seis e nove casas decimais até a conversão numérica', () => {
  for (const texto of ['24.7241', '24.724123', '24.724123789']) {
    const apresentado = formatarCoordenadaManual(texto)
    assert.equal(apresentado, `-${texto}`)
    assert.equal(String(validarCoordenadasManuais(apresentado, '-49.27').latitude), apresentado)
  }
})

test('a conversão para Number tem a precisão binária esperada em valores muito longos', () => {
  const texto = '-24.724123789123456'
  const numero = validarCoordenadasManuais(texto, '-49.27').latitude
  assert.ok(Math.abs(numero - Number(texto)) <= Number.EPSILON * 32)
  assert.equal(formatarCoordenadaManual(texto), texto)
})
