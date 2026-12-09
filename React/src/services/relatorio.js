const rotulos = {
  altitude_m: 'Altitude (m)',
  declividade_percentual: 'Declividade (%)',
  tipo_solo: 'Tipo de solo',
  aptidao_agricola: 'Aptidão agrícola',
}

const acentosWinAnsi = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84],
  [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88],
  [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c],
  [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92], [0x201c, 0x93],
  [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b],
  [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f],
])

function paraWinAnsiHex(texto) {
  return [...String(texto)].map((caractere) => {
    const codigo = caractere.codePointAt(0)
    const byte = acentosWinAnsi.get(codigo) ?? (codigo <= 0xff ? codigo : 0x3f)
    return byte.toString(16).padStart(2, '0')
  }).join('').toUpperCase()
}

function larguraAproximada(texto, fonte) {
  const fator = fonte === 'titulo' ? 1.08 : fonte === 'secao' ? 1.04 : 1
  return [...String(texto)].reduce((total, caractere) => {
    const peso = /[ilI.,:;'!|]/.test(caractere) ? 0.32
      : /[mwMW@%]/.test(caractere) ? 0.88
        : /[A-Z0-9]/.test(caractere) ? 0.62
          : caractere === ' ' ? 0.28 : 0.52
    return total + peso * fator
  }, 0)
}

function quebrarPalavra(palavra, limite, fonte) {
  const partes = []
  let atual = ''
  for (const caractere of palavra) {
    if (atual && larguraAproximada(atual + caractere, fonte) > limite) {
      partes.push(atual)
      atual = caractere
    } else {
      atual += caractere
    }
  }
  if (atual) partes.push(atual)
  return partes
}

function quebrarLinha(texto, limite = 92, fonte = 'texto') {
  const palavras = String(texto).split(/\s+/)
  const linhas = []
  let atual = ''
  for (const palavra of palavras) {
    if (!palavra) continue
    if (larguraAproximada(palavra, fonte) > limite) {
      if (atual) linhas.push(atual)
      const partes = quebrarPalavra(palavra, limite, fonte)
      linhas.push(...partes.slice(0, -1))
      atual = partes.at(-1) || ''
      continue
    }
    if (atual && larguraAproximada(`${atual} ${palavra}`, fonte) > limite) {
      linhas.push(atual)
      atual = palavra
    } else {
      atual = atual ? `${atual} ${palavra}` : palavra
    }
  }
  if (atual) linhas.push(atual)
  return linhas.length ? linhas : ['']
}

function dataFormatada(valor) {
  if (!valor) return 'Data não informada'
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? 'Data não informada' : data.toLocaleString('pt-BR')
}

function montarLinhas({ resultado, latitude, longitude, explicacao }) {
  const linhas = [
    { texto: 'LESOLO — Relatório de consulta', tipo: 'titulo' },
    { texto: `Data da consulta: ${dataFormatada(resultado.data_consulta)}` },
    { texto: `Relatório gerado em: ${dataFormatada(new Date())}` },
    { texto: `Latitude: ${resultado.latitude ?? latitude ?? 'Não informada'}` },
    { texto: `Longitude: ${resultado.longitude ?? longitude ?? 'Não informada'}` },
    { texto: `Registro: ${resultado.status === 'TEMPORARIO' ? 'Temporário' : resultado.status === 'PERMANENTE' ? 'Permanente' : 'Consulta atual'}` },
    { texto: `Estado da consulta: ${resultado.status_consulta || 'Não informado'}` },
    ...(resultado.fora_area_monitorada === true
      ? [{ texto: 'Cobertura: fora da área monitorada' }]
      : resultado.fora_area_monitorada === false
        ? [{ texto: 'Cobertura: dentro da área monitorada' }]
        : []),
    { texto: 'Dados geográficos', tipo: 'secao' },
  ]

  for (const [campo, rotulo] of Object.entries(rotulos)) {
    const valor = resultado[campo]
    const exibido = valor === null || valor === undefined || valor === '' ? 'Sem dados' : String(valor)
    const anterior = (resultado.dados_desatualizados || []).includes(campo)
      ? ' (valor anterior, não confirmado nesta consulta)'
      : ''
    linhas.push({ texto: `${rotulo}: ${exibido}${anterior}` })
  }

  const ausentes = (resultado.dados_ausentes || []).map((campo) => rotulos[campo] || campo)
  linhas.push({ texto: `Dados ausentes: ${ausentes.length ? ausentes.join(', ') : 'Nenhum informado'}` })
  const falhas = (resultado.falhas_fontes || []).map((campo) => rotulos[campo] || campo)
  if (falhas.length) linhas.push({ texto: `Falhas nas fontes: ${falhas.join(', ')}` })

  linhas.push({ texto: 'Interpretação da inteligência artificial', tipo: 'secao' })
  if (explicacao?.explicacao) {
    linhas.push({ texto: `Status: ${explicacao.status === 'parcial' ? 'Parcial' : 'Concluída'}` })
    const titulos = {
      dados_recebidos: 'Dados recebidos',
      interpretacao_aptidao: 'Interpretação da aptidão',
      relacao_variaveis_geoespaciais: 'Relação entre variáveis geoespaciais',
      implicacoes_praticas: 'Implicações práticas',
      limitacoes: 'Limitações',
    }
    for (const [campo, rotulo] of Object.entries(titulos)) {
      const valor = explicacao.explicacao[campo]
      if (typeof valor === 'string' && valor.trim()) linhas.push({ texto: `${rotulo}: ${valor}` })
    }
    for (const referencia of explicacao.referencias || []) {
      linhas.push({ texto: `Referência: ${referencia.titulo} — ${referencia.origem}` })
      if (referencia.trecho_utilizado) linhas.push({ texto: `Trecho: ${referencia.trecho_utilizado}` })
    }
    for (const aviso of explicacao.avisos || []) linhas.push({ texto: `Aviso: ${aviso}` })
  } else {
    linhas.push({ texto: 'Interpretação ainda não gerada.' })
  }
  linhas.push({ texto: 'Relatório elaborado somente com os dados armazenados nesta consulta.' })
  return linhas
}

function montarPaginas(linhas) {
  const paginas = []
  let pagina = []
  let y = 786
  const topo = 786
  const base = 56
  for (const linha of linhas) {
    const nomeFonte = linha.tipo || 'texto'
    const fonte = linha.tipo === 'titulo' ? 18 : linha.tipo === 'secao' ? 12 : 10
    const espacamento = linha.tipo === 'secao' ? 20 : linha.tipo === 'titulo' ? 26 : 14
    const partes = quebrarLinha(linha.texto, 92, nomeFonte)
    const alturaNecessaria = partes.length * espacamento + (linha.tipo === 'secao' ? 3 : 0)
    if (y - alturaNecessaria < base) {
      if (pagina.length) paginas.push(pagina)
      pagina = []
      y = topo
    }
    for (const parte of partes) {
      if (y < base) {
        paginas.push(pagina)
        pagina = []
        y = topo
      }
      const face = linha.tipo === 'titulo' || linha.tipo === 'secao' ? 'F2' : 'F1'
      pagina.push(`BT /${face} ${fonte} Tf 52 ${y} Td <${paraWinAnsiHex(parte)}> Tj ET`)
      y -= espacamento
    }
    if (linha.tipo === 'secao') y -= 3
  }
  if (pagina.length) paginas.push(pagina)
  paginas.forEach((conteudo, indice) => {
    conteudo.push(`BT /F1 8 Tf 52 32 Td <${paraWinAnsiHex(`LESOLO | Pagina ${indice + 1} de ${paginas.length}`)}> Tj ET`)
  })
  return paginas
}

function montarPdf(paginas) {
  const objetos = []
  const paginasIds = paginas.map((_, indice) => 5 + indice * 2)
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objetos[2] = `<< /Type /Pages /Kids [${paginasIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${paginas.length} >>`
  objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'

  paginas.forEach((linhas, indice) => {
    const paginaId = 5 + indice * 2
    const conteudoId = paginaId + 1
    const conteudo = `${linhas.join('\n')}\n`
    objetos[paginaId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${conteudoId} 0 R >>`
    objetos[conteudoId] = `<< /Length ${conteudo.length} >>\nstream\n${conteudo}endstream`
  })

  let documento = '%PDF-1.4\n%LESOLO\n'
  const offsets = [0]
  for (let id = 1; id < objetos.length; id += 1) {
    offsets[id] = documento.length
    documento += `${id} 0 obj\n${objetos[id]}\nendobj\n`
  }
  const inicioXref = documento.length
  documento += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`
  for (let id = 1; id < objetos.length; id += 1) {
    documento += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  }
  documento += `trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`
  return new Blob([documento], { type: 'application/pdf' })
}

export function gerarRelatorioPDF({ resultado, latitude, longitude, explicacao }) {
  if (!resultado) throw new Error('Selecione um registro concluído para gerar o PDF.')
  if (resultado.status === 'PENDENTE' || resultado.status_consulta === 'PENDENTE') {
    throw new Error('Consultas pendentes não podem ser exportadas em PDF.')
  }
  return montarPdf(montarPaginas(montarLinhas({ resultado, latitude, longitude, explicacao })))
}

export function estadoPdfAposInterpretacao() {
  return {
    pdfFile: null,
    pdfError: '',
    pdfMessage: 'InterpretaÃ§Ã£o concluÃ­da. Gere novamente o PDF para incluÃ­-la.',
  }
}

export function baixarRelatorioPDF(arquivo, nomeArquivo = 'lesolo-relatorio.pdf') {
  const url = URL.createObjectURL(arquivo)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function compartilharRelatorioPDF(arquivo, nomeArquivo) {
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({
      title: 'Relatório LESOLO',
      text: 'Relatório da consulta geográfica.',
      files: [arquivo],
    })
      return 'compartilhado'
    } catch (erro) {
      if (erro?.name === 'AbortError') throw erro
      baixarRelatorioPDF(arquivo, nomeArquivo)
      return 'baixado'
    }
  }
  baixarRelatorioPDF(arquivo, nomeArquivo)
  return 'baixado'
}
