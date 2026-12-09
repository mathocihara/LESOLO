import test from 'node:test'
import assert from 'node:assert/strict'
import {
  baixarRelatorioPDF,
  compartilharRelatorioPDF,
  estadoPdfAposInterpretacao,
  gerarRelatorioPDF,
} from './relatorio.js'

function hex(texto) {
  const winAnsi = new Map([[0x2014, 0x97], [0x2013, 0x96], [0x2019, 0x92], [0x201c, 0x93], [0x201d, 0x94]])
  return [...texto].map((caractere) => {
    const codigo = caractere.codePointAt(0)
    return (winAnsi.get(codigo) ?? (codigo <= 0xff ? codigo : 0x3f)).toString(16).padStart(2, '0')
  }).join('').toUpperCase()
}

function resultadoBase(overrides = {}) {
  return {
    id: 'consulta-1',
    status: 'PERMANENTE',
    status_consulta: 'COMPLETA',
    latitude: -24.72,
    longitude: -53.74,
    data_consulta: '2026-11-27T15:00:00Z',
    altitude_m: 850,
    declividade_percentual: 8.5,
    tipo_solo: 'Latossolo',
    aptidao_agricola: 'Boa',
    dados_ausentes: [],
    falhas_fontes: [],
    dados_desatualizados: [],
    ...overrides,
  }
}

async function pdfTexto(resultado, explicacao = null) {
  const arquivo = gerarRelatorioPDF({ resultado, explicacao })
  return { arquivo, texto: await arquivo.text() }
}

test('gera PDF completo, organizado e com campos geográficos armazenados', async () => {
  const { arquivo, texto } = await pdfTexto(resultadoBase())

  assert.equal(arquivo.type, 'application/pdf')
  assert.ok(texto.startsWith('%PDF-1.4'))
  assert.match(texto, /\/Count 1/)
  assert.match(texto, /\/BaseFont \/Helvetica-Bold/)
  assert.match(texto, /\/F2 4 0 R/)
  assert.ok(texto.includes(`<${hex('Dados geográficos')}>`))
  assert.ok(texto.includes(`<${hex('Altitude (m): 850')}>`))
  assert.ok(texto.includes(`<${hex('Aptidão agrícola: Boa')}>`))
  assert.ok(texto.includes(`<${hex('LESOLO | Pagina 1 de 1')}>`))
})

test('inclui estado parcial, dados ausentes, falhas e valores não confirmados', async () => {
  const { texto } = await pdfTexto(resultadoBase({
    status: 'TEMPORARIO',
    status_consulta: 'PARCIAL',
    aptidao_agricola: null,
    dados_ausentes: ['aptidao_agricola'],
    falhas_fontes: ['tipo_solo'],
    dados_desatualizados: ['altitude_m'],
  }))

  assert.ok(texto.includes(`<${hex('Estado da consulta: PARCIAL')}>`))
  assert.ok(texto.includes(`<${hex('Aptidão agrícola: Sem dados')}>`))
  assert.ok(texto.includes(`<${hex('Dados ausentes: Aptidão agrícola')}>`))
  assert.ok(texto.includes(`<${hex('Falhas nas fontes: Tipo de solo')}>`))
  assert.ok(texto.includes(`<${hex('Altitude (m): 850 (valor anterior, não confirmado nesta consulta)')}>`))
})

test('inclui interpretação e referências da IA quando disponíveis', async () => {
  const { texto } = await pdfTexto(resultadoBase(), {
    status: 'parcial',
    explicacao: {
      dados_recebidos: 'Altitude e tipo de solo disponíveis.',
      interpretacao_aptidao: 'A aptidão deve ser avaliada no contexto local.',
      relacao_variaveis_geoespaciais: 'Declividade influencia o manejo.',
      implicacoes_praticas: 'Verificar condições de campo.',
      limitacoes: 'Há dados ausentes.',
    },
    referencias: [{
      titulo: 'Manual técnico',
      origem: 'Embrapa',
      trecho_utilizado: 'Classificação de solos.',
    }],
    avisos: ['Interpretação parcial.'],
  })

  assert.ok(texto.includes(`<${hex('Interpretação da inteligência artificial')}>`))
  assert.ok(texto.includes(`<${hex('Status: Parcial')}>`))
  assert.ok(texto.includes(`<${hex('Interpretação da aptidão: A aptidão deve ser avaliada no contexto local.')}>`))
  assert.ok(texto.includes(`<${hex('Referência: Manual técnico — Embrapa')}>`))
  assert.ok(texto.includes(`<${hex('Trecho: Classificação de solos.')}>`))
  assert.ok(texto.includes(`<${hex('Aviso: Interpretação parcial.')}>`))
})

test('ao concluir interpretação, invalida PDF em cache e pede nova geração', async () => {
  const pdfAnterior = { arquivo: new Blob(['PDF antigo']), nomeArquivo: 'consulta.pdf' }
  const estado = estadoPdfAposInterpretacao(pdfAnterior)
  const explicacao = {
    status: 'concluida',
    explicacao: {
      dados_recebidos: 'Dados da consulta analisados.',
      interpretacao_aptidao: 'Interpretação técnica atualizada.',
      relacao_variaveis_geoespaciais: 'Relação avaliada.',
      implicacoes_praticas: 'Verificar em campo.',
      limitacoes: 'Dados limitados à consulta.',
    },
    referencias: [{ titulo: 'Referência atual', origem: 'Fonte técnica', trecho_utilizado: 'Trecho de apoio.' }],
    avisos: ['Aviso atualizado.'],
  }

  assert.equal(estado.pdfFile, null)
  assert.equal(estado.pdfError, '')
  assert.match(estado.pdfMessage, /Gere novamente o PDF/)

  const { arquivo: pdfAtual, texto } = await pdfTexto(resultadoBase(), explicacao)
  assert.notEqual(pdfAtual, pdfAnterior.arquivo)
  assert.ok(texto.includes(`<${hex('Interpretação da aptidão: Interpretação técnica atualizada.')}>`))
  assert.ok(texto.includes(`<${hex('Referência: Referência atual — Fonte técnica')}>`))
  assert.ok(texto.includes(`<${hex('Aviso: Aviso atualizado.')}>`))
})

test('sem interpretação, informa que ela ainda não foi gerada', async () => {
  const { texto } = await pdfTexto(resultadoBase())
  assert.ok(texto.includes(`<${hex('Interpretação ainda não gerada.')}>`))
})

test('quebra conteúdo longo em múltiplas páginas numeradas com xref consistente', async () => {
  const textoLongo = 'Informação técnica detalhada '.repeat(280)
  const { texto } = await pdfTexto(resultadoBase(), {
    status: 'concluida',
    explicacao: { dados_recebidos: textoLongo },
    referencias: [],
  })
  const paginas = Number(texto.match(/\/Count (\d+)/)?.[1])

  assert.ok(paginas > 1)
  assert.ok(texto.includes(`<${hex(`LESOLO | Pagina 1 de ${paginas}`)}>`))
  assert.ok(texto.includes(`<${hex(`LESOLO | Pagina ${paginas} de ${paginas}`)}>`))
  assert.match(texto, /startxref\n\d+\n%%EOF/)
  assert.equal((texto.match(/\/Type \/Page /g) || []).length, paginas)
})

test('recusa consultas pendentes', () => {
  assert.throws(
    () => gerarRelatorioPDF({ resultado: resultadoBase({ status: 'PENDENTE' }) }),
    /pendentes não podem ser exportadas/,
  )
  assert.throws(
    () => gerarRelatorioPDF({ resultado: resultadoBase({ status_consulta: 'PENDENTE' }) }),
    /pendentes não podem ser exportadas/,
  )
})

function comAmbienteCompartilhamento({ navigatorValue, onClick = () => {}, onCreateObjectURL = () => {} }, executar) {
  const descritores = new Map(['navigator', 'document', 'URL'].map((nome) => [
    nome,
    Object.getOwnPropertyDescriptor(globalThis, nome),
  ]))
  const urlAnterior = globalThis.URL
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigatorValue })
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ click: onClick }) },
  })
  Object.defineProperty(globalThis, 'URL', {
    configurable: true,
    value: Object.assign(class URLMock {}, {
      createObjectURL: (arquivo) => { onCreateObjectURL(arquivo); return 'blob:lesolo' },
      revokeObjectURL: () => {},
    }),
  })
  return Promise.resolve().then(executar).finally(() => {
    for (const [nome, descritor] of descritores) {
      if (descritor) Object.defineProperty(globalThis, nome, descritor)
      else delete globalThis[nome]
    }
    if (urlAnterior && !descritores.get('URL')) globalThis.URL = urlAnterior
  })
}

test('usa compartilhamento nativo quando arquivos são aceitos', async () => {
  let dadosCompartilhamento
  const arquivo = new Blob(['PDF'], { type: 'application/pdf' })
  const resultado = await comAmbienteCompartilhamento({
    navigatorValue: {
      canShare: ({ files }) => files[0] === arquivo,
      share: async (dados) => { dadosCompartilhamento = dados },
    },
  }, () => compartilharRelatorioPDF(arquivo, 'consulta.pdf'))

  assert.equal(resultado, 'compartilhado')
  assert.deepEqual(dadosCompartilhamento.files, [arquivo])
  assert.equal(dadosCompartilhamento.title, 'Relatório LESOLO')
})

test('download e compartilhamento recebem o PDF recém-gerado com interpretação', async () => {
  const explicacao = {
    status: 'concluida',
    explicacao: {
      dados_recebidos: 'Dados recebidos.',
      interpretacao_aptidao: 'Interpretação incluída no PDF atualizado.',
      relacao_variaveis_geoespaciais: 'Relações avaliadas.',
      implicacoes_praticas: 'Implicações disponíveis.',
      limitacoes: 'Limitações registradas.',
    },
    referencias: [{ titulo: 'Fonte', origem: 'Origem', trecho_utilizado: 'Trecho.' }],
    avisos: ['Aviso.'],
  }
  const { arquivo: pdfAtual } = await pdfTexto(resultadoBase(), explicacao)
  let arquivoDoDownload
  let arquivoCompartilhado

  await comAmbienteCompartilhamento({
    navigatorValue: {
      canShare: ({ files }) => files[0] === pdfAtual,
      share: async ({ files }) => { [arquivoCompartilhado] = files },
    },
    onCreateObjectURL: (arquivo) => { arquivoDoDownload = arquivo },
  }, async () => {
    baixarRelatorioPDF(pdfAtual, 'consulta-atualizada.pdf')
    assert.equal(await compartilharRelatorioPDF(pdfAtual, 'consulta-atualizada.pdf'), 'compartilhado')
  })

  assert.equal(arquivoDoDownload, pdfAtual)
  assert.equal(arquivoCompartilhado, pdfAtual)
  const conteudo = await pdfAtual.text()
  assert.ok(conteudo.includes(`<${hex('Interpretação da aptidão: Interpretação incluída no PDF atualizado.')}>`))
  assert.ok(conteudo.includes(`<${hex('Referência: Fonte — Origem')}>`))
  assert.ok(conteudo.includes(`<${hex('Aviso: Aviso.')}>`))
})

test('usa fallback de download quando compartilhamento nativo não existe', async () => {
  let cliques = 0
  const arquivo = new Blob(['PDF'])
  const resultado = await comAmbienteCompartilhamento({
    navigatorValue: {},
    onClick: () => { cliques += 1 },
  }, () => compartilharRelatorioPDF(arquivo, 'consulta.pdf'))

  assert.equal(resultado, 'baixado')
  assert.equal(cliques, 1)
})

test('usa fallback se a API nativa falhar, preservando o PDF gerado', async () => {
  let cliques = 0
  const arquivo = new Blob(['PDF'])
  const resultado = await comAmbienteCompartilhamento({
    navigatorValue: {
      canShare: () => true,
      share: async () => { throw new Error('Falha da API') },
    },
    onClick: () => { cliques += 1 },
  }, () => compartilharRelatorioPDF(arquivo, 'consulta.pdf'))

  assert.equal(resultado, 'baixado')
  assert.equal(cliques, 1)
})

test('propaga cancelamento do compartilhamento sem iniciar download', async () => {
  let cliques = 0
  const cancelamento = Object.assign(new Error('Cancelado'), { name: 'AbortError' })
  const arquivo = new Blob(['PDF'])
  await comAmbienteCompartilhamento({
    navigatorValue: {
      canShare: () => true,
      share: async () => { throw cancelamento },
    },
    onClick: () => { cliques += 1 },
  }, async () => {
    await assert.rejects(compartilharRelatorioPDF(arquivo, 'consulta.pdf'), (erro) => erro === cancelamento)
  })

  assert.equal(cliques, 0)
})

test('mecanismo existente de download cria link com nome e revoga a URL', () => {
  let link
  let urlRevogada
  const descritores = new Map(['document', 'URL'].map((nome) => [nome, Object.getOwnPropertyDescriptor(globalThis, nome)]))
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => (link = { click() { this.clicked = true } }) },
  })
  Object.defineProperty(globalThis, 'URL', {
    configurable: true,
    value: Object.assign(class URLMock {}, {
      createObjectURL: () => 'blob:lesolo',
      revokeObjectURL: (url) => { urlRevogada = url },
    }),
  })
  const timers = globalThis.setTimeout
  globalThis.setTimeout = (callback, delay) => { assert.equal(delay, 1000); callback() }
  try {
    baixarRelatorioPDF(new Blob(['PDF']), 'consulta.pdf')
  } finally {
    globalThis.setTimeout = timers
    for (const [nome, descritor] of descritores) {
      if (descritor) Object.defineProperty(globalThis, nome, descritor)
      else delete globalThis[nome]
    }
  }
  assert.equal(link.href, 'blob:lesolo')
  assert.equal(link.download, 'consulta.pdf')
  assert.equal(link.clicked, true)
  assert.equal(urlRevogada, 'blob:lesolo')
})
