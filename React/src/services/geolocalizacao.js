export function validarCoordenadas(latitude, longitude) {
  if (latitude === null || latitude === undefined || latitude === '' || longitude === null || longitude === undefined || longitude === '') {
    throw new Error('O dispositivo retornou coordenadas inválidas. Informe latitude e longitude manualmente.')
  }
  const lat = Number(latitude)
  const lon = Number(longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    throw new Error('O dispositivo retornou coordenadas inválidas. Informe latitude e longitude manualmente.')
  }
  return { latitude: lat, longitude: lon }
}

export function mensagemErroGeolocalizacao(error) {
  switch (error?.code) {
    case 1:
      return 'Permissão de localização negada. Libere o acesso à localização no navegador ou informe as coordenadas manualmente.'
    case 2:
      return 'A localização está indisponível. Verifique o GPS ou a conexão do dispositivo e tente novamente, ou informe as coordenadas manualmente.'
    case 3:
      return 'A obtenção da localização excedeu o tempo limite. Tente novamente ou informe as coordenadas manualmente.'
    default:
      return error?.message || 'Não foi possível obter a localização. Informe as coordenadas manualmente.'
  }
}

export function obterLocalizacaoAtual(geolocation = globalThis.navigator?.geolocation) {
  if (!geolocation?.getCurrentPosition) {
    return Promise.reject(new Error('Este navegador não oferece geolocalização. Informe as coordenadas manualmente.'))
  }
  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) => {
        try {
          resolve(validarCoordenadas(coords?.latitude, coords?.longitude))
        } catch (error) {
          reject(error)
        }
      },
      (error) => reject(new Error(mensagemErroGeolocalizacao(error))),
      { enableHighAccuracy: false, maximumAge: 0, timeout: 15000 },
    )
  })
}
