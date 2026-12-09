import { useEffect, useState } from 'react'
import SideMenu from '../components/SideMenu.jsx'
import BottomMenu from '../components/BottomMenu.jsx'
import Button from '../components/Button.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Acessibilidade from './Acessibilidade.jsx'
import Registros from './Registros.jsx'
import EditarConta from './EditarConta.jsx'
import FecharConta from './FecharConta.jsx'
import Perfil from './Perfil.jsx'
import { consultarCoordenada, solicitarExplicacao } from '../services/consultas.js'
import { listarHistorico, obterRegistro, salvarRegistro, excluirRegistro, obterPreferencias, atualizarPreferencias, excluirHistorico, enviarRelato } from '../services/api.js'
import { obterLocalizacaoAtual } from '../services/geolocalizacao.js'
import { formatarCoordenadaManual, posicaoCursorCoordenadaManual, validarCoordenadasManuais } from '../services/coordenadas.js'
import { baixarRelatorioPDF, compartilharRelatorioPDF, estadoPdfAposInterpretacao, gerarRelatorioPDF } from '../services/relatorio.js'

const metricFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

function formatMetric(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return metricFormatter.format(value)
}

function valueWithFreshness(result, field, value) {
  if (value === null || value === undefined || value === '') return value
  return (result.dados_desatualizados || []).includes(field)
    ? `Dado anterior: ${value} (não atualizado nesta consulta)`
    : value
}

const geographicLabels = {
  altitude_m: 'altitude',
  declividade_percentual: 'declividade',
  tipo_solo: 'tipo de solo',
  aptidao_agricola: 'aptidão agrícola',
}

function buildExplanationSummary(result, explanation) {
  const content = explanation?.explicacao || {}
  const parts = []
  const declividade = formatMetric(result?.declividade_percentual)
  const altitude = formatMetric(result?.altitude_m)
  const tipoSolo = typeof result?.tipo_solo === 'string' ? result.tipo_solo.trim() : ''
  const aptidao = typeof result?.aptidao_agricola === 'string'
    ? result.aptidao_agricola.trim()
    : ''

  if (declividade !== null) {
    parts.push((result?.dados_desatualizados || []).includes('declividade_percentual')
      ? `A declividade ${declividade}% é um valor anterior, não confirmado nesta consulta.`
      : `A declividade registrada é ${declividade}%.`)
  }
  if (tipoSolo) {
    parts.push((result?.dados_desatualizados || []).includes('tipo_solo')
      ? `O tipo de solo "${tipoSolo}" é um valor anterior, não confirmado nesta consulta.`
      : `O tipo de solo informado é "${tipoSolo}".`)
  }
  if (altitude !== null) {
    parts.push((result?.dados_desatualizados || []).includes('altitude_m')
      ? `A altitude ${altitude} m é um valor anterior, não confirmado nesta consulta.`
      : `A altitude registrada é ${altitude} m.`)
  }

  if (content.interpretacao_aptidao && !(result?.dados_desatualizados || []).includes('aptidao_agricola')) {
    parts.push(content.interpretacao_aptidao)
  } else if (aptidao) {
    parts.push((result?.dados_desatualizados || []).includes('aptidao_agricola')
      ? `A aptidão agrícola "${aptidao}" é um valor anterior, não confirmado nesta consulta.`
      : `A aptidão agrícola retornada pelo sistema é "${aptidao}".`)
  } else {
    parts.push('A consulta não retornou uma classificação de aptidão agrícola.')
  }

  if (tipoSolo || declividade !== null || altitude !== null) {
    parts.push(
      aptidao
        ? 'Esses dados complementam a consulta e não alteram a aptidão agrícola retornada.'
        : 'Esses dados complementam a consulta, mas não permitem deduzir a aptidão agrícola.',
    )
  }

  const fechamento = explanation?.status === 'parcial'
    ? content.implicacoes_praticas
    : content.limitacoes
  if (fechamento) {
    parts.push(fechamento)
  }

  return parts.join(' ')
}

function ResultIcon({ name }) {
  return (
    <svg
      className="result-card__svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'altitude' && (
        <>
          <path d="M3 20h18L14 7l-4 6-2-3-5 10Z" />
          <path d="M18 3v6m-2.5-3.5L18 3l2.5 2.5" />
        </>
      )}
      {name === 'slope' && (
        <>
          <path d="M4 19h16L4 5v14Z" />
          <path d="M8 19v-4h4" />
        </>
      )}
      {name === 'soil' && (
        <>
          <path d="M4 6c2 2 4-2 8 0s6 2 8 0" />
          <path d="M4 12c2 2 4-2 8 0s6 2 8 0" />
          <path d="M4 18c2 2 4-2 8 0s6 2 8 0" />
        </>
      )}
      {name === 'agriculture' && (
        <>
          <path d="M12 21v-9" />
          <path d="M12 13c0-5-3-7-8-7 0 5 2 8 8 8" />
          <path d="M12 11c0-4 2-6 7-6 0 4-2 7-7 8" />
          <path d="M5 21h14" />
        </>
      )}
    </svg>
  )
}

function ResultCard({ label, value, unit, icon }) {
  const hasValue = value !== null && value !== undefined && value !== ''

  return (
    <article className="result-card">
      <span className="result-card__icon">
        <ResultIcon name={icon} />
      </span>
      <div className="result-card__content">
        <h2 className="result-card__title">{label}</h2>
        <p className={`result-card__value${hasValue ? '' : ' result-card__value--empty'}`}>
          <span>{hasValue ? value : 'Sem dados'}</span>
          {hasValue && unit && <span className="result-card__unit">{unit}</span>}
        </p>
      </div>
    </article>
  )
}

function handleManualCoordinateChange(event, setCoordinate) {
  const input = event.currentTarget
  const value = input.value
  const cursor = input.selectionStart ?? value.length
  const formatted = formatarCoordenadaManual(value)
  setCoordinate(formatted)
  requestAnimationFrame(() => {
    input.setSelectionRange(posicaoCursorCoordenadaManual(value, cursor), posicaoCursorCoordenadaManual(value, cursor))
  })
}

const A11Y_STORAGE_KEY = 'lesolo:acessibilidade'
function loadAccessibility() {
  try { return { ampliadores: false, leitores: false, teclado: false, ...JSON.parse(localStorage.getItem(A11Y_STORAGE_KEY) || '{}') } }
  catch { return { ampliadores: false, leitores: false, teclado: false } }
}

export default function Home({ user, onLogout, onUserUpdate }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [sideSelected, setSideSelected] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [loading, setLoading] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [explanationLoading, setExplanationLoading] = useState(false)
  const [explanationError, setExplanationError] = useState('')
  const [explanation, setExplanation] = useState(null)
  const [history, setHistory] = useState([])
  const [preferences, setPreferences] = useState(null)
  const [panelError, setPanelError] = useState('')
  const [temporaryRecord, setTemporaryRecord] = useState(null)
  const [duplicatePrompt, setDuplicatePrompt] = useState(null)
  const [accessibility, setAccessibility] = useState(loadAccessibility)
  const [online, setOnline] = useState(navigator.onLine)
  const [reportCategory, setReportCategory] = useState('bug')
  const [reportDescription, setReportDescription] = useState('')
  const [reportSending, setReportSending] = useState(false)
  const [reportMessage, setReportMessage] = useState('')
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfError, setPdfError] = useState('')
  const [pdfMessage, setPdfMessage] = useState('')

  async function refreshHistory() {
    const [temporarios, permanentes] = await Promise.all([
      listarHistorico('TEMPORARIO'),
      listarHistorico('PERMANENTE'),
    ])
    const todos = [...temporarios, ...permanentes].sort(
      (a, b) => new Date(b.data_consulta) - new Date(a.data_consulta),
    )
    setHistory(todos)
    return todos
  }

  useEffect(() => {
    obterPreferencias().then(setPreferences).catch((e) => setPanelError(e.message))
  }, [])

  useEffect(() => {
    if (sideSelected === 'historico') refreshHistory().catch((e) => setPanelError(e.message))
  }, [sideSelected])

  useEffect(() => {
    if (!preferences) return
    document.documentElement.dataset.theme = preferences.tema
    document.documentElement.dataset.contrast = preferences.alto_contraste ? 'high' : 'normal'
  }, [preferences])

  useEffect(() => {
    document.documentElement.dataset.textSize = accessibility.ampliadores ? 'large' : 'normal'
    document.documentElement.dataset.screenReader = accessibility.leitores ? 'enhanced' : 'normal'
    document.documentElement.dataset.keyboardMode = accessibility.teclado ? 'quick' : 'normal'
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(accessibility))
  }, [accessibility])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])

  async function submitReport(event) {
    event.preventDefault()
    setReportMessage('')
    if (reportSending) return
    setReportSending(true)
    try {
      await enviarRelato({ categoria: reportCategory, pagina: 'painel/relatar-problema', descricao: reportDescription })
      setReportDescription('')
      setReportMessage('Relato enviado com sucesso.')
    } catch (requestError) { setReportMessage(requestError.message) }
    finally { setReportSending(false) }
  }

  useEffect(() => {
    if (!accessibility.teclado) return
    const handleShortcut = (event) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.key.toLowerCase() === 'l' ? 'latitude' : event.key.toLowerCase() === 'o' ? 'longitude' : null
      if (target) { event.preventDefault(); document.getElementById(target)?.focus() }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [accessibility.teclado])

  function handleSideSelect(id) {
    if (id === 'sair') {
      setMenuOpen(false)
      onLogout?.()
      return
    }
    setSideSelected(id === 'painel' ? '' : id)
    setMenuOpen(false)
    setPanelError('')
  }

  function openAccountSettings() {
    setSideSelected('config-conta')
  }

  function onOpenAccessibility(){
    setSideSelected('acessibilidade')
  }

  function startNewConsultation() {
    setMenuOpen(false)
    setSideSelected('')
    setLatitude('')
    setLongitude('')
    setResult(null)
    setPdfFile(null)
    setPdfError('')
    setPdfMessage('')
    setTemporaryRecord(null)
    setExplanation(null)
    setDuplicatePrompt(null)
  }

  function toggleAccessibility(key, value) {
    setAccessibility((current) => ({ ...current, [key]: value }))
  }

  async function openRecord(record) {
    setPanelError('')
    setPdfFile(null)
    setPdfError('')
    setPdfMessage('')
    try {
      const salvo = await obterRegistro(record.id)
      setLatitude(String(salvo.latitude)); setLongitude(String(salvo.longitude))
      setResult({ id: salvo.id, status: salvo.status, latitude: Number(salvo.latitude), longitude: Number(salvo.longitude), altitude_m: salvo.altitude_m == null ? null : Number(salvo.altitude_m), declividade_percentual: salvo.declividade_percentual == null ? null : Number(salvo.declividade_percentual), tipo_solo: salvo.tipo_solo, aptidao_agricola: salvo.aptidao_agricola, status_consulta: salvo.status_consulta, data_consulta: salvo.data_consulta, dados_ausentes: salvo.dados_ausentes || [], falhas_fontes: salvo.falhas_fontes || [], dados_desatualizados: salvo.dados_desatualizados || [], explicacao_ia: salvo.explicacao_ia || null, fora_area_monitorada: salvo.fora_area_monitorada ?? null })
      setTemporaryRecord(null); setExplanation(salvo.explicacao_ia || null); setExplanationError(''); setSideSelected('')
    } catch (requestError) {
      setPanelError(requestError.message || 'Não foi possível abrir o registro salvo.')
    }
  }

  async function deleteRecord(record) {
    if (!window.confirm('Excluir este registro?')) return
    try { await excluirRegistro(record.id); await refreshHistory() }
    catch (requestError) { setPanelError(requestError.message) }
  }

  async function clearHistory() {
    if (!window.confirm('Limpar todo o histórico permanente?')) return
    try { await excluirHistorico(); await refreshHistory() }
    catch (requestError) { setPanelError(requestError.message) }
  }

  async function changePreference(patch) {
    try { setPreferences(await atualizarPreferencias(patch)) }
    catch (requestError) { setPanelError(requestError.message) }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setResult(null)
    setPdfFile(null)
    setPdfError('')
    setPdfMessage('')
    setExplanationError('')
    setExplanation(null)
    setDuplicatePrompt(null)

    let coordenadas
    try {
      coordenadas = validarCoordenadasManuais(latitude, longitude)
    } catch (validationError) {
      setError(validationError.message)
      return
    }

    await executarConsulta(coordenadas)
  }

  async function handleUseCurrentLocation() {
    setError('')
    setResult(null)
    setPdfFile(null)
    setPdfError('')
    setPdfMessage('')
    setExplanation(null)
    setExplanationError('')
    setDuplicatePrompt(null)
    if (typeof window !== 'undefined' && !window.isSecureContext && window.location?.hostname !== 'localhost' && window.location?.hostname !== '127.0.0.1') {
      setError('O navegador exige uma conexão segura (HTTPS) para acessar a localização. Informe as coordenadas manualmente.')
      return
    }
    setLocating(true)
    try {
      const coordenadas = await obterLocalizacaoAtual()
      setLatitude(String(coordenadas.latitude))
      setLongitude(String(coordenadas.longitude))
      await executarConsulta(coordenadas)
    } catch (locationError) {
      setError(locationError.message || 'Não foi possível obter a localização. Informe as coordenadas manualmente.')
    } finally {
      setLocating(false)
    }
  }

  async function executarConsulta(coordenadas, decisao = {}) {
    setLoading(true)
    try {
      const data = await consultarCoordenada(coordenadas, decisao)
      setResult(data)
      setExplanation(data.explicacao_ia || null)
      setTemporaryRecord(data.id && data.status === 'TEMPORARIO' ? { id: data.id } : null)
      setDuplicatePrompt(null)
    } catch (requestError) {
      const detail = requestError.payload?.detail
      if (requestError.status === 409 && detail?.code === 'CONSULTA_REPETIDA') {
        setDuplicatePrompt({ coordenadas, registros: detail.registros || [] })
      } else {
        setError(requestError.message || 'Não foi possível concluir a consulta.')
      }
    } finally {
      setLoading(false)
    }
  }

  function prosseguirConsulta(acaoRepeticao, registroId) {
    if (!duplicatePrompt) return
    const coordenadas = duplicatePrompt.coordenadas
    setDuplicatePrompt(null)
    executarConsulta(coordenadas, { acaoRepeticao, registroId })
  }

  async function handleExplain() {
    if (!result?.id || !online) {
      setExplanationError('Conecte-se à internet para gerar a interpretação.')
      return
    }
    if (explanation) return

    setExplanationError('')
    setExplanation(null)
    setExplanationLoading(true)

    try {
      const data = await solicitarExplicacao(result.id)
      setExplanation(data)
      setResult((atual) => atual ? { ...atual, explicacao_ia: data } : atual)
      const estadoPdf = estadoPdfAposInterpretacao()
      setPdfFile(estadoPdf.pdfFile)
      setPdfError(estadoPdf.pdfError)
      setPdfMessage(estadoPdf.pdfMessage)
    } catch (requestError) {
      setExplanationError(
        requestError.message || 'Não foi possível gerar a explicação.',
      )
    } finally {
      setExplanationLoading(false)
    }
  }

  function handleGeneratePdf() {
    setPdfError('')
    setPdfMessage('')
    if (!online) {
      setPdfError('Conecte-se à internet para gerar o relatório PDF.')
      return
    }
    try {
      const blob = gerarRelatorioPDF({
        resultado: result,
        latitude,
        longitude,
        explicacao: explanation || result?.explicacao_ia,
      })
      const nomeArquivo = `lesolo-consulta-${new Date(result.data_consulta || Date.now()).toISOString().slice(0, 10)}.pdf`
      const arquivo = typeof File === 'function'
        ? new File([blob], nomeArquivo, { type: 'application/pdf' })
        : blob
      setPdfFile({ arquivo, blob, nomeArquivo })
      setPdfMessage('PDF gerado com os dados armazenados nesta consulta.')
    } catch (requestError) {
      setPdfError(requestError.message || 'Não foi possível gerar o PDF.')
    }
  }

  function handleDownloadPdf() {
    if (!pdfFile) return
    baixarRelatorioPDF(pdfFile.blob, pdfFile.nomeArquivo)
    setPdfMessage('Arquivo baixado. Você pode compartilhá-lo pelo dispositivo.')
  }

  async function handleSharePdf() {
    if (!pdfFile) return
    setPdfError('')
    try {
      const resultadoCompartilhamento = await compartilharRelatorioPDF(pdfFile.arquivo, pdfFile.nomeArquivo)
      setPdfMessage(resultadoCompartilhamento === 'compartilhado'
        ? 'PDF compartilhado.'
        : 'PDF baixado. Compartilhe-o externamente pelo dispositivo ou navegador.')
    } catch (requestError) {
      if (requestError.name === 'AbortError') {
        setPdfMessage('Compartilhamento cancelado.')
      } else {
        setPdfError(requestError.message || 'Não foi possível compartilhar o PDF.')
      }
    }
  }

  const pdfPendente = result?.status === 'PENDENTE' || result?.status_consulta === 'PENDENTE'

  const explanationCanBeGenerated = Boolean(result?.id && [
    result.altitude_m,
    result.declividade_percentual,
    result.tipo_solo,
    result.aptidao_agricola,
  ].some((value) => value !== null && value !== undefined && value !== ''))

  return (
    <div className="painel">
      <header className="painel-header">
        <SideMenu open={menuOpen} selected={sideSelected || 'painel'} onSelect={handleSideSelect} onToggle={setMenuOpen} />
      </header>

      <main className="painel-body" aria-live={accessibility.leitores ? 'polite' : undefined}>
        {!online && <p className="offline-notice" role="status">Sem conexão. Consultas, histórico e relatos precisam do servidor; a interface básica segue disponível.</p>}
        {panelError && <div role="alert"><ErrorMessage>{panelError}</ErrorMessage></div>}
        {sideSelected === 'historico' && <Registros records={history} onOpen={openRecord} onDelete={deleteRecord} onSave={async (record) => { try { await salvarRegistro(record.id); await refreshHistory() } catch (e) { setPanelError(e.message) } }} onClear={clearHistory} onBack={() => handleSideSelect('painel')} />}
        {sideSelected === 'perfil' && <Perfil user={user} preferences={preferences} onPreference={changePreference} onOpenAccountSettings={openAccountSettings} onOpenAccessibility={onOpenAccessibility} onBack={() => handleSideSelect('painel')} />}
        {sideSelected === 'config-conta' && <EditarConta user={user} onUpdated={onUserUpdate} onOpenCloseAccount={() => setSideSelected('fechar-conta')} onBack={() => setSideSelected('perfil')} />}
        {sideSelected === 'fechar-conta' && <FecharConta onBack={() => setSideSelected('config-conta')} />}
        {sideSelected === 'acessibilidade' && <Acessibilidade preferences={{ ...accessibility, tema: preferences?.tema || 'escuro', alto_contraste: Boolean(preferences?.alto_contraste) }} onToggle={toggleAccessibility} onTheme={(tema) => changePreference({ tema })} onContrast={(alto_contraste) => changePreference({ alto_contraste })} onBack={() => setSideSelected('perfil')} />}
        {(sideSelected === 'sobre' || sideSelected === 'como-funciona') && <section className="location-section"><h1 className="location-section__title">{sideSelected === 'sobre' ? 'Sobre o Lê Solo' : 'Como funciona'}</h1><p>{sideSelected === 'sobre' ? 'Aplicação para consulta de informações relacionadas à aptidão agrícola das terras.' : 'Informe latitude e longitude para consultar altitude, declividade, tipo de solo e aptidão agrícola disponíveis para o local.'}</p></section>}
        {sideSelected === 'erro' && <section className="location-section"><h1 className="location-section__title">Relatar problema</h1><form className="location-form" onSubmit={submitReport}><label className="location-field">Categoria<select value={reportCategory} onChange={(event) => setReportCategory(event.target.value)}><option value="bug">Falha no sistema</option><option value="dados">Dados da consulta</option><option value="acessibilidade">Acessibilidade</option><option value="outro">Outro</option></select></label><label className="location-field">Página ou funcionalidade<input value="Painel / Relatar problema" readOnly /></label><label className="location-field">Descrição<textarea required minLength={10} maxLength={5000} value={reportDescription} onChange={(event) => setReportDescription(event.target.value)} /></label><Button type="submit" disabled={reportSending || !online || reportDescription.trim().length < 10}>{reportSending ? 'Enviando...' : 'Enviar relato'}</Button>{reportMessage && <p role="status">{reportMessage}</p>}<p>O relato será associado à sua conta e registrado com data e horário do servidor.</p></form></section>}
        <section className={`location-section${sideSelected ? ' location-section--hidden' : ''}`} aria-labelledby="location-title">
          <div className={`dashboard-layout${result ? ' dashboard-layout--results' : ''}`}>
          <section className="dashboard-left-area" aria-label="Consulta e mapa">
          <section className="dashboard-query" aria-label="Consulta geográfica">
          <h1 id="location-title" className="location-section__title">
            Localização atual
          </h1>

          <form className="location-form" onSubmit={handleSubmit} aria-busy={loading || locating}>
            <Button variant="secondary" type="button" disabled={loading || locating || Boolean(duplicatePrompt)} onClick={handleUseCurrentLocation}>
              {locating ? 'Obtendo localização...' : 'Usar minha localização atual'}
            </Button>
            <p className="location-hint">O navegador solicitará permissão. Você também pode inserir as coordenadas abaixo.</p>
            <div className="location-section__fields">
              <label className="location-field" htmlFor="latitude">
                <span className="location-field__label">Latitude</span>
                <input
                  id="latitude"
                  className="location-field__input"
                  type="text"
                  inputMode="decimal"
                  value={latitude}
                  placeholder="Inserir valor"
                  disabled={loading || locating || Boolean(duplicatePrompt)}
                  onChange={(event) => handleManualCoordinateChange(event, setLatitude)}
                />
              </label>

              <label className="location-field" htmlFor="longitude">
                <span className="location-field__label">Longitude</span>
                <input
                  id="longitude"
                  className="location-field__input"
                  type="text"
                  inputMode="decimal"
                  value={longitude}
                  placeholder="Inserir valor"
                  disabled={loading || locating || Boolean(duplicatePrompt)}
                  onChange={(event) => handleManualCoordinateChange(event, setLongitude)}
                />
              </label>
            </div>

            <Button variant="primary" type="submit" disabled={loading || locating || Boolean(duplicatePrompt)}>
              {loading ? 'Consultando...' : 'Consultar'}
            </Button>
          </form>

          {duplicatePrompt && <section className="duplicate-consultation" role="group" aria-labelledby="duplicate-consultation-title">
            <h2 id="duplicate-consultation-title">Já existe consulta para estas coordenadas</h2>
            <p>Latitude {duplicatePrompt.coordenadas.latitude.toFixed(6)}, longitude {duplicatePrompt.coordenadas.longitude.toFixed(6)}. Escolha criar outro registro ou atualizar um dos anteriores.</p>
            <Button variant="primary" type="button" onClick={() => prosseguirConsulta('NOVO')}>Criar novo registro</Button>
            <div className="duplicate-consultation__records">{duplicatePrompt.registros.map((record) => <div key={record.id}>
              <span>{record.status === 'TEMPORARIO' ? 'Temporário' : 'Permanente'} · {record.nome || 'Consulta'} · {new Date(record.data_consulta).toLocaleString('pt-BR')}</span>
              <Button variant="secondary" type="button" onClick={() => prosseguirConsulta('ATUALIZAR', record.id)}>Atualizar este registro</Button>
            </div>)}</div>
            <Button variant="secondary" type="button" onClick={() => setDuplicatePrompt(null)}>Cancelar consulta</Button>
          </section>}

          {loading && <p role="status">Consultando coordenadas...</p>}
          {error && (
            <div role="alert">
              <ErrorMessage>{error}</ErrorMessage>
            </div>
          )}
          </section>

          {result && <section className="dashboard-map-area" aria-label="Mapa da consulta">
            <section className="map-panel" aria-labelledby="map-title"><h2 id="map-title">Localização consultada</h2><iframe title={`Mapa OpenStreetMap em ${latitude}, ${longitude}`} loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(longitude)-0.01}%2C${Number(latitude)-0.01}%2C${Number(longitude)+0.01}%2C${Number(latitude)+0.01}&layer=mapnik&marker=${latitude}%2C${longitude}`} /><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors — licença ODbL</a></section>
          </section>}
          </section>

          {result && (
            <>
              <section className="dashboard-results-area" aria-label="Resultados da consulta">
              {result.status_consulta === 'PARCIAL' && <p role="status">Consulta parcial. {result.fora_area_monitorada === false ? 'A localização está dentro da área monitorada. ' : ''}Não foram obtidos: {(result.dados_ausentes || []).map((key) => geographicLabels[key] || key).join(', ') || 'dados não identificados'}.{result.falhas_fontes?.length ? ` Falha nas fontes: ${result.falhas_fontes.map((key) => geographicLabels[key] || key).join(', ')}.` : ''}</p>}
              {result.status_consulta === 'SEM_RESULTADOS' && <p role="status">{result.fora_area_monitorada === true ? 'A localização está fora da cobertura geográfica monitorada; não há dados disponíveis para este ponto.' : result.fora_area_monitorada === false ? 'A localização está dentro da cobertura monitorada, mas as fontes não retornaram dados para este ponto.' : result.falhas_fontes?.length ? `Não foi possível obter resultados. Falha nas fontes: ${result.falhas_fontes.map((key) => geographicLabels[key] || key).join(', ')}.` : 'As fontes consultadas não retornaram dados para estas coordenadas.'}</p>}
              <section className="results-grid" aria-label="Resultados geoespaciais">
                <ResultCard
                  label="Altitude (MDE)"
                  value={valueWithFreshness(result, 'altitude_m', formatMetric(result.altitude_m))}
                  unit="m"
                  icon="altitude"
                />
                <ResultCard
                  label="Declividade"
                  value={valueWithFreshness(result, 'declividade_percentual', formatMetric(result.declividade_percentual))}
                  unit="%"
                  icon="slope"
                />
                <ResultCard
                  label="Tipo de solo"
                  value={valueWithFreshness(result, 'tipo_solo', result.tipo_solo)}
                  icon="soil"
                />
                <ResultCard
                  label="Aptidão agrícola"
                  value={valueWithFreshness(result, 'aptidao_agricola', result.aptidao_agricola)}
                  icon="agriculture"
                />
              </section>
              </section>

              <section className="explanation-panel" aria-labelledby="explanation-title">
                <h2 id="explanation-title" className="explanation-panel__title">
                  Interpretação dos resultados
                </h2>
                {!explanation && <>
                  <p>A interpretação ainda não foi gerada.</p>
                  {!online && <p role="status">Conecte-se à internet para gerar a interpretação.</p>}
                  {online && !explanationCanBeGenerated && <p role="status">A consulta não possui dados geográficos para interpretar.</p>}
                </>}

                {explanationLoading && (
                  <p role="status">A IA está analisando os resultados e as referências técnicas.</p>
                )}
                {explanationError && (
                  <div role="alert">
                    <ErrorMessage>{explanationError}</ErrorMessage>
                  </div>
                )}
                {explanation && (
                  <div className="explanation-content">
                    <p className="explanation-content__status">
                      Explicação {explanation.status === 'parcial' ? 'parcial' : 'concluída'}
                    </p>
                    <p>{buildExplanationSummary(result, explanation)}</p>

                    {explanation.referencias.length > 0 && (
                      <div className="explanation-reference">
                        {explanation.referencias.map((referencia, index) => (
                          <div key={`${referencia.titulo}-${index}`}>
                            <p>
                              <strong>Referência técnica:</strong> {referencia.titulo} — {referencia.origem}
                            </p>
                            <details>
                              <summary>Ver trecho consultado</summary>
                              <p>{referencia.trecho_utilizado}</p>
                            </details>
                          </div>
                        ))}
                      </div>
                    )}

                    {explanation.avisos.length > 0 && (
                      <>
                        <h3>Avisos</h3>
                        <ul>
                          {explanation.avisos.map((aviso, index) => (
                            <li key={`${aviso}-${index}`}>{aviso}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
                {!online && <p role="status">A geração do relatório PDF requer conexão com a internet.</p>}
                {pdfPendente && <p role="status">Consultas pendentes não podem ser exportadas em PDF.</p>}
                {pdfError && <div role="alert"><ErrorMessage>{pdfError}</ErrorMessage></div>}
                {pdfMessage && <p role="status">{pdfMessage}</p>}
                <div className="explanation-actions">
                  {!explanation && <Button variant="primary" type="button" disabled={explanationLoading || !online || !explanationCanBeGenerated} onClick={handleExplain}>{explanationLoading ? 'Gerando explicação...' : 'Gerar interpretação com IA'}</Button>}
                  {!pdfFile && <Button variant="secondary" type="button" disabled={!online || pdfPendente || !result.id} onClick={handleGeneratePdf}>Gerar relatório PDF</Button>}
                  {pdfFile && <div className="report-actions"><Button variant="secondary" type="button" onClick={handleSharePdf}>Compartilhar PDF</Button><Button variant="secondary" type="button" onClick={handleDownloadPdf}>Baixar PDF</Button></div>}
                  {temporaryRecord && <Button variant="success" type="button" onClick={async () => { try { await salvarRegistro(temporaryRecord.id); setTemporaryRecord(null); await refreshHistory(); setSideSelected('historico') } catch(e) { setPanelError(e.message) } }}>Salvar consulta no histórico</Button>}
                </div>
              </section>
            </>
          )}
          </div>
        </section>
      </main>

      <BottomMenu onNewConsultation={startNewConsultation} />
    </div>
  )
}
