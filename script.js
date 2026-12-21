/* =========================================================
   ENTRE DOIS LARES · script.js
   JavaScript puro, sem bibliotecas.
   A página e os botões ficam visíveis desde o início.
   ========================================================= */

/* ===================== CONFIGURAÇÃO ===================== */
/* Edite apenas este bloco. */
/* Vídeo de vendas: false = esconde o vídeo (enquanto ele não estiver pronto).
   Quando o vídeo estiver na pasta, troque para true. */
const MOSTRAR_VIDEO = false;
const VIDEO_SRC = 'video/vsl.mp4';
const VAGAS_ABERTAS = true;

/* WhatsApp: código do país + DDD + número, só números.
   Ex.: Brasil (11) 99999-9999 -> '5511999999999' */
const WHATSAPP_NUMERO = '5538998240780';

/* Mensagem que já aparece escrita quando a pessoa abre o WhatsApp */
const MENSAGEM_AGENDAR = 'Olá, Jefferson! Vi a sua página e queria saber como funciona a primeira sessão.';

/* Pixel da Meta: cole aqui o número do seu Pixel (ex.: '123456789012345').
   Vazio = o Pixel não é carregado. */
const META_PIXEL_ID = '1510487197872403';

/* Mensagem por anúncio: o nome à esquerda é o NOME DO ANÚNCIO no Gerenciador.
   Quem chega por esse anúncio manda a frase da direita.
   Anúncio que não está na lista (ou visita sem anúncio) = mensagem normal acima. */
const MENSAGENS_ANUNCIO = {
  'A1-saudade': 'Olá, Jefferson! Me identifiquei com o que você falou sobre a saudade de quem mora fora e queria saber como funciona a primeira sessão.',
  'A2-ficar-voltar': 'Olá, Jefferson! Me identifiquei com o que você falou sobre ficar ou voltar para o Brasil e queria saber como funciona a primeira sessão.',
  'A3-fim-de-ano': 'Olá, Jefferson! Me identifiquei com o que você falou sobre passar as festas longe da família e queria saber como funciona a primeira sessão.',
  'A4-video': 'Olá, Jefferson! Assisti ao seu vídeo e queria saber como funciona a primeira sessão.',
  'A5-fe': 'Olá, Jefferson! Me identifiquei com o que você falou sobre fé e terapia e queria saber como funciona a primeira sessão.'
};

/* Textos da lista de espera */
const TEXTO_LISTA_ESPERA = 'Entrar na lista de espera';
const MENSAGEM_LISTA_ESPERA = 'Olá, Jefferson! Vi a sua página e quero entrar na lista de espera para a primeira sessão.';
const AVISO_VAGAS = 'As vagas desta semana foram preenchidas. Deixe seu contato e eu te aviso quando abrir um horário.';

/* Nome usado no localStorage */
const CHAVE_TEMPO = 'edl_tempo_video';
/* ======================================================== */

(function () {
  'use strict';

  /* ---------- localStorage seguro (alguns navegadores bloqueiam) ---------- */
  function lerStorage(chave) {
    try { return window.localStorage.getItem(chave); } catch (e) { return null; }
  }
  function salvarStorage(chave, valor) {
    try { window.localStorage.setItem(chave, valor); } catch (e) { /* ignora */ }
  }
  function removerStorage(chave) {
    try { window.localStorage.removeItem(chave); } catch (e) { /* ignora */ }
  }

  /* ---------- Modo de teste: ?reset apaga o tempo salvo do vídeo ---------- */
  const params = new URLSearchParams(window.location.search);
  if (params.has('reset')) removerStorage(CHAVE_TEMPO);

  /* O Meta abre a página com ?utm_content=NOME-DO-ANUNCIO.
     Se o anúncio estiver em MENSAGENS_ANUNCIO, o botão usa a frase dele.
     Nada é enviado ao Meta: a informação só aparece na mensagem do WhatsApp. */
  const anuncio = params.get('utm_content') || '';
  const mensagemDoAnuncio = Object.prototype.hasOwnProperty.call(MENSAGENS_ANUNCIO, anuncio)
    ? MENSAGENS_ANUNCIO[anuncio]
    : null;

  /* =========================================================
     PIXEL DA META
     Carrega o Pixel só se META_PIXEL_ID estiver preenchido.
     ========================================================= */
  function iniciarPixel() {
    if (!META_PIXEL_ID) return;

    /* Código oficial do Pixel da Meta */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
      n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
    window.fbq('track', 'ViewContent');
  }

  /* Envia um evento ao Pixel (se ele estiver ativo) */
  function eventoPixel(tipo, nome, dados) {
    if (!META_PIXEL_ID || typeof window.fbq !== 'function') return;
    window.fbq(tipo, nome, dados || {});
  }

  iniciarPixel();

  /* ---------- Usuário pediu menos movimento? ---------- */
  const reduzirMovimento = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Elementos ---------- */
  const video = document.getElementById('video');
  const player = document.getElementById('player');
  const overlay = document.getElementById('overlay');
  const overlayInicio = document.getElementById('overlayInicio');
  const overlayRetomar = document.getElementById('overlayRetomar');
  const btnContinuar = document.getElementById('btnContinuar');
  const btnDoInicio = document.getElementById('btnDoInicio');
  const barraProgresso = document.getElementById('barraProgresso');
  const barraFixa = document.getElementById('barraFixa');
  const ctaTopo = document.getElementById('ctaTopo');
  const ctaFinal = document.getElementById('ctaFinal');

  /* ---------- Estado ---------- */
  let modoOverlay = 'inicio'; // 'inicio' (início/pausa) ou 'retomar'
  let tempoSalvo = 0;
  let rafId = null;

  /* =========================================================
     BOTÕES: vagas abertas ou lista de espera
     ========================================================= */
  /* Monta o link do WhatsApp com a mensagem pronta */
  function linkWhatsapp(mensagem) {
    return 'https://wa.me/' + WHATSAPP_NUMERO + '?text=' + encodeURIComponent(mensagem);
  }

  function configurarBotoes() {
    document.querySelectorAll('.js-cta').forEach(function (botao) {
      // Todos os botões abrem o WhatsApp em outra aba
      botao.target = '_blank';
      botao.rel = 'noopener';

      // Avisa o Pixel quando alguém clica (o agendamento acontece no WhatsApp)
      botao.addEventListener('click', function () {
        eventoPixel('track', 'Contact');
      });

      if (VAGAS_ABERTAS) {
        botao.textContent = botao.dataset.texto;
        botao.href = linkWhatsapp(mensagemDoAnuncio || MENSAGEM_AGENDAR);
      } else {
        botao.textContent = botao.dataset.textoEspera || TEXTO_LISTA_ESPERA;
        botao.href = linkWhatsapp(MENSAGEM_LISTA_ESPERA);

        // Frase acima do botão (menos na barra fixa e no menu)
        if (!botao.closest('.barra-fixa, .menu')) {
          const aviso = document.createElement('p');
          aviso.className = 'aviso-vagas';
          aviso.textContent = AVISO_VAGAS;
          botao.parentNode.insertBefore(aviso, botao);
        }
      }
    });
  }

  /* =========================================================
     FOTO: mostra o retrato ilustrado se a foto não existir
     ========================================================= */
  function configurarFoto() {
    const img = document.getElementById('fotoJefferson');
    const iniciais = document.getElementById('fotoIniciais');
    if (!img || !iniciais) return;

    function semFoto() {
      img.hidden = true;
      iniciais.hidden = false;
    }

    if (img.complete && img.naturalWidth === 0) {
      semFoto();
    } else {
      img.addEventListener('error', semFoto);
    }
  }

  /* =========================================================
     CAMADA POR CIMA DO VÍDEO
     ========================================================= */
  function mostrarOverlay(modo) {
    modoOverlay = modo;
    overlayInicio.hidden = modo !== 'inicio';
    overlayRetomar.hidden = modo !== 'retomar';
    overlay.classList.toggle('overlay--capa', modo === 'inicio'); // foto só no início/pausa
    overlay.classList.remove('overlay--oculto');
  }

  function esconderOverlay() {
    overlay.classList.add('overlay--oculto');
  }

  /* Toca o vídeo com som (opcionalmente a partir de um tempo) */
  function tocar(aPartirDe) {
    if (typeof aPartirDe === 'number') {
      if (video.readyState >= 1) {
        video.currentTime = aPartirDe;
      } else {
        video.addEventListener('loadedmetadata', function () {
          video.currentTime = aPartirDe;
        }, { once: true });
      }
    }

    video.muted = false;
    const promessa = video.play();
    if (promessa && typeof promessa.catch === 'function') {
      promessa.catch(function () { mostrarOverlay('inicio'); });
    }
  }

  /* =========================================================
     BARRA DE PROGRESSO "ACELERADA"
     Rápida até 20% nos primeiros 15s, depois constante até 100%.
     ========================================================= */
  function calcularProgresso(t, duracao) {
    if (!isFinite(duracao) || duracao <= 0) return 0;
    if (duracao <= 15) return Math.min(t / duracao, 1);

    let progresso;
    if (t < 15) {
      progresso = (t / 15) * 0.20;
    } else {
      progresso = 0.20 + ((t - 15) / (duracao - 15)) * 0.80;
    }
    return Math.min(Math.max(progresso, 0), 1);
  }

  function desenharBarra(progresso) {
    barraProgresso.style.width = (progresso * 100) + '%';
  }

  function atualizarBarra(t) {
    desenharBarra(calcularProgresso(t, video.duration));
  }

  /* Atualiza a barra a cada quadro enquanto toca */
  function loop() {
    atualizarBarra(video.currentTime);
    if (!video.paused && !video.ended) {
      rafId = window.requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function iniciarLoop() {
    if (rafId === null) rafId = window.requestAnimationFrame(loop);
  }

  /* =========================================================
     EVENTOS DO VÍDEO PARA O PIXEL
     Usa o tempo REAL do vídeo (não a barra acelerada).
     Cada marco é enviado uma vez por visita.
     ========================================================= */
  const marcosVideo = [25, 50, 75, 95];
  const marcosEnviados = {};
  let playEnviado = false;

  function verificarMarcos() {
    if (!isFinite(video.duration) || video.duration <= 0) return;
    const percentual = (video.currentTime / video.duration) * 100;
    marcosVideo.forEach(function (marco) {
      if (percentual >= marco && !marcosEnviados[marco]) {
        marcosEnviados[marco] = true;
        eventoPixel('trackCustom', 'VideoProgresso', { percentual: marco });
      }
    });
  }

  /* =========================================================
     CONTINUAR DE ONDE PAROU (salva a cada 3 segundos)
     ========================================================= */
  function salvarTempo() {
    if (video.currentTime > 0 && !video.ended) {
      salvarStorage(CHAVE_TEMPO, video.currentTime.toFixed(1));
    }
  }

  window.setInterval(function () {
    if (!video.paused && !video.ended) salvarTempo();
  }, 3000);

  /* =========================================================
     BARRA FIXA NO CELULAR
     Aparece quando o botão do topo sai da tela e some
     quando o último botão da página aparece.
     ========================================================= */
  function iniciarBarraFixa() {
    if (!('IntersectionObserver' in window) || !ctaTopo || !ctaFinal) return;

    let topoVisivel = true;
    let finalVisivel = false;

    function atualizar() {
      const esconder = topoVisivel || finalVisivel;
      barraFixa.classList.toggle('barra-fixa--oculta', esconder);
      barraFixa.inert = esconder; // não recebe foco quando escondida
    }

    const observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.target === ctaTopo) topoVisivel = entrada.isIntersecting;
        if (entrada.target === ctaFinal) finalVisivel = entrada.isIntersecting;
      });
      atualizar();
    }, { threshold: 0 });

    observador.observe(ctaTopo);
    observador.observe(ctaFinal);
    atualizar();
  }

  /* =========================================================
     SEÇÕES APARECEM SUAVEMENTE AO ENTRAR NA TELA
     ========================================================= */
  function iniciarAnimacaoSecoes() {
    if (reduzirMovimento || !('IntersectionObserver' in window)) return;

    const observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          entrada.target.classList.add('na-tela');
          observador.unobserve(entrada.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('main .secao').forEach(function (secao) {
      secao.classList.add('animar');
      observador.observe(secao);
    });
  }

  /* =========================================================
     EVENTOS DO VÍDEO
     ========================================================= */
  video.addEventListener('play', function () {
    esconderOverlay();
    iniciarLoop();
    if (!playEnviado) {
      playEnviado = true;
      eventoPixel('trackCustom', 'VideoPlay');
    }
  });

  video.addEventListener('pause', function () {
    if (video.ended) return;
    salvarTempo();
    mostrarOverlay('inicio');
  });

  video.addEventListener('ended', function () {
    removerStorage(CHAVE_TEMPO);
    desenharBarra(1);
    mostrarOverlay('inicio');
  });

  video.addEventListener('timeupdate', function () {
    verificarMarcos();
    if (video.paused) atualizarBarra(video.currentTime);
  });

  video.addEventListener('loadedmetadata', function () {
    if (modoOverlay !== 'retomar') return;

    // Tempo salvo maior que o vídeo: volta ao início
    if (isFinite(video.duration) && tempoSalvo >= video.duration - 1) {
      removerStorage(CHAVE_TEMPO);
      tempoSalvo = 0;
      mostrarOverlay('inicio');
      desenharBarra(0);
    } else {
      atualizarBarra(tempoSalvo);
    }
  });

  // Clicar no vídeo enquanto toca → pausa
  video.addEventListener('click', function () {
    if (!video.paused) video.pause();
  });

  // Clicar na camada (início/pausa) → toca
  overlay.addEventListener('click', function () {
    if (modoOverlay === 'retomar') return;
    tocar();
  });

  btnContinuar.addEventListener('click', function (e) {
    e.stopPropagation();
    tocar(tempoSalvo);
  });

  btnDoInicio.addEventListener('click', function (e) {
    e.stopPropagation();
    removerStorage(CHAVE_TEMPO);
    tempoSalvo = 0;
    desenharBarra(0);
    tocar(0);
  });

  // Teclado: Espaço/Enter no player toca ou pausa
  player.addEventListener('keydown', function (e) {
    if (e.target !== player) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'k') {
      e.preventDefault();
      if (!video.paused) {
        video.pause();
      } else if (modoOverlay !== 'retomar') {
        tocar();
      }
    }
  });

  /* =========================================================
     "CONTINUAR LENDO" DA HISTÓRIA
     Sem JavaScript, a história aparece inteira.
     ========================================================= */
  function iniciarLerMais() {
    const mais = document.getElementById('historiaMais');
    const botao = document.getElementById('btnLerMais');
    if (!mais || !botao) return;

    mais.classList.add('historia-mais--recolhida');
    botao.hidden = false;
    botao.setAttribute('aria-expanded', 'false');

    botao.addEventListener('click', function () {
      mais.classList.remove('historia-mais--recolhida');
      botao.hidden = true;
      botao.setAttribute('aria-expanded', 'true');
      eventoPixel('trackCustom', 'LeuHistoria');
    });
  }

  /* =========================================================
     FOTOS OPCIONAIS: aparecem só quando o arquivo existe.
     No seu computador (arquivo aberto direto ou localhost),
     o espaço vazio aparece tracejado com o nome do arquivo.
     Na página publicada, o espaço vazio fica escondido.
     Para ver os espaços também na página publicada: ?fotos
     ========================================================= */
  const MODO_PREVIA = window.location.protocol === 'file:' ||
    ['localhost', '127.0.0.1'].indexOf(window.location.hostname) !== -1 ||
    params.has('fotos');

  function configurarFotosOpcionais() {
    document.querySelectorAll('img[data-foto-opcional]').forEach(function (img) {
      const figura = img.closest('figure');
      if (!figura) return;

      function mostrar() {
        figura.classList.remove('foto-pendente');
        // Se esta foto substitui uma ilustração, esconde a ilustração
        const idSubstitui = img.dataset.substitui;
        if (idSubstitui) {
          const ilustracao = document.getElementById(idSubstitui);
          if (ilustracao) ilustracao.style.display = 'none';
        }
      }

      function semArquivo() {
        if (!MODO_PREVIA) return; // publicada: continua escondido
        img.style.display = 'none';
        const nomeArquivo = img.getAttribute('src');
        const aviso = document.createElement('div');
        aviso.className = 'foto-espaco';
        aviso.innerHTML =
          '<span class="foto-espaco__icone" aria-hidden="true">📷</span>' +
          '<strong>Espaço para foto</strong>' +
          '<code>' + nomeArquivo + '</code>' +
          '<span class="foto-espaco__dica">' + (img.dataset.descricao || '') + '</span>';
        figura.insertBefore(aviso, img);
        figura.classList.remove('foto-pendente');
      }

      if (img.complete) {
        // Já terminou de carregar (com sucesso ou erro) antes deste código rodar
        if (img.naturalWidth > 0) mostrar(); else semArquivo();
      } else {
        img.addEventListener('load', mostrar);
        img.addEventListener('error', semArquivo);
      }
    });
  }

  /* =========================================================
     INÍCIO
     ========================================================= */
  configurarBotoes();
  configurarFoto();
  configurarFotosOpcionais();
  iniciarLerMais();
  iniciarBarraFixa();
  iniciarAnimacaoSecoes();

  // Sem vídeo: esconde o player e para por aqui (a página já está visível)
  // O bloco do vídeo começa escondido no HTML (atributo hidden)
  if (!MOSTRAR_VIDEO) return;
  const blocoVideo = player.closest('.hero__video');
  if (blocoVideo) blocoVideo.hidden = false;

  // Tem tempo salvo maior que 5 segundos? Oferece continuar
  const salvo = parseFloat(lerStorage(CHAVE_TEMPO));
  if (!isNaN(salvo) && salvo > 5) {
    tempoSalvo = salvo;
    mostrarOverlay('retomar');
  } else {
    mostrarOverlay('inicio');
  }

  // Define o vídeo por último (com os eventos já prontos)
  video.src = VIDEO_SRC;
})();
