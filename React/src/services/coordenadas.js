function limparMagnitudeCoordenada(valor) {
  const caracteres = String(valor ?? '').replace(',', '.').replace(/[^\d.]/g, '')
  const ponto = caracteres.indexOf('.')
  if (ponto === -1) return caracteres
  return `${caracteres.slice(0, ponto)}.${caracteres.slice(ponto + 1).replace(/\./g, '')}`
}

export function formatarCoordenadaManual(valor) {
  const magnitude = limparMagnitudeCoordenada(valor)
  return magnitude ? `-${magnitude}` : ''
}

export function posicaoCursorCoordenadaManual(valor, posicaoOriginal) {
  const trechoAntesDoCursor = String(valor ?? '').slice(0, posicaoOriginal)
  return 1 + limparMagnitudeCoordenada(trechoAntesDoCursor).length
}

export function validarCoordenadasManuais(latitude, longitude) {
  const parsear = (valor, campo) => {
    if (typeof valor !== 'string' || !/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(valor)) {
      throw new Error(`Informe uma ${campo} válida.`)
    }
    const numero = Number(valor)
    if (!Number.isFinite(numero)) throw new Error(`Informe uma ${campo} válida.`)
    return numero
  }

  const lat = parsear(latitude, 'latitude')
  const lon = parsear(longitude, 'longitude')
  if (lat < -90 || lat > 0) throw new Error('A latitude deve estar entre -90 e 0.')
  if (lon < -180 || lon > 0) throw new Error('A longitude deve estar entre -180 e 0.')
  return { latitude: lat, longitude: lon }
}
