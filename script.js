let map;
let directionsService;
let directionsRenderer;
let autocompleteOrigem;
let autocompleteDestino;
let mapaPronto = false;

// Dicionário de coordenadas e limites por cidade (pronto para você adicionar novas no futuro)
const CIDADES_CONFIG = {
    "Várzea Alegre, CE": {
        center: { lat: -6.7943, lng: -39.2982 },
        bounds: {
            south: -6.9200,
            west: -39.4300,
            north: -6.6400,
            east: -39.1400
        },
        zoom: 14
    }
};

const TAXA_SAIDA_GARAGEM = 19.90;
const VALOR_POR_KM = 4.50;
const LIMITE_KM_URBANO_ALERTA = 18;

// Função para focar o mapa e o Autocomplete na cidade escolhida
function focarCidadeNoMapa(nomeCidade) {
    if (!mapaPronto || !CIDADES_CONFIG[nomeCidade]) return;

    const config = CIDADES_CONFIG[nomeCidade];
    const cityBounds = new google.maps.LatLngBounds(
        { lat: config.bounds.south, lng: config.bounds.west },
        { lat: config.bounds.north, lng: config.bounds.east }
    );

    // Centraliza e aproxima o mapa na cidade
    map.setCenter(config.center);
    map.setZoom(config.zoom);

    // Atualiza o viés do Autocomplete para priorizar ruas da cidade selecionada
    if (autocompleteOrigem) autocompleteOrigem.setBounds(cityBounds);
    if (autocompleteDestino) autocompleteDestino.setBounds(cityBounds);
}

// Chamada automaticamente pela API do Google Maps (callback=initMap)
window.initMap = function () {
    try {
        const padrao = CIDADES_CONFIG["Várzea Alegre, CE"];

        directionsService = new google.maps.DirectionsService();
        directionsRenderer = new google.maps.DirectionsRenderer();

        map = new google.maps.Map(document.getElementById("map"), {
            zoom: padrao.zoom,
            center: padrao.center,
            gestureHandling: "greedy"
        });

        directionsRenderer.setMap(map);

        const origemInput = document.getElementById("origem");
        const destinoInput = document.getElementById("destino");

        const initialBounds = new google.maps.LatLngBounds(
            { lat: padrao.bounds.south, lng: padrao.bounds.west },
            { lat: padrao.bounds.north, lng: padrao.bounds.east }
        );

        const autocompleteOptions = {
            componentRestrictions: { country: "br" },
            bounds: initialBounds,
            fields: ["formatted_address", "geometry", "name"],
            strictBounds: false
        };

        autocompleteOrigem = new google.maps.places.Autocomplete(origemInput, autocompleteOptions);
        autocompleteDestino = new google.maps.places.Autocomplete(destinoInput, autocompleteOptions);

        mapaPronto = true;

        // Se o usuário já tiver selecionado uma cidade antes do mapa terminar de carregar, foca nela
        const cidadeSelecionada = document.getElementById("cidade").value;
        if (cidadeSelecionada) {
            focarCidadeNoMapa(cidadeSelecionada);
        }
    } catch (e) {
        console.error("Erro ao inicializar o mapa:", e);
    }
};

let ultimaCidade = "";
let ultimaDistancia = "";
let ultimoCustoKm = "";
let ultimoValorFrete = "";
let ultimoAviso = "";

function normalizarEndereco(endereco, cidade) {
    const texto = endereco.trim();
    const lower = texto.toLowerCase();
    const cidadeBase = cidade.split(",")[0].trim().toLowerCase();
    if (!lower.includes(cidadeBase) && !lower.includes("ce")) {
        return `${texto}, ${cidade}, Brasil`;
    }
    return texto;
}

document.addEventListener("DOMContentLoaded", () => {
    const cidadeSelect = document.getElementById("cidade");
    const origemInput = document.getElementById("origem");
    const calcularBtn = document.getElementById("calcularBtn");
    const whatsappBtn = document.getElementById("whatsappBtn");
    const loadingBox = document.getElementById("loadingBox");
    const progressBar = document.getElementById("progressBar");
    const resultadoBox = document.getElementById("resultado");

    // Quando o usuário escolher a cidade, o mapa e o Autocomplete já focam nela
    cidadeSelect.addEventListener("change", () => {
        const cidade = cidadeSelect.value;
        if (cidade) {
            focarCidadeNoMapa(cidade);
            origemInput.placeholder = `Ex: Rua ou bairro em ${cidade.replace(", CE", "")}...`;
            origemInput.focus();
        }
    });

    calcularBtn.addEventListener("click", () => {
        const cidade = cidadeSelect.value;
        const origemBruta = document.getElementById("origem").value.trim();
        const destinoBruto = document.getElementById("destino").value.trim();

        if (!cidade) {
            alert("Por favor, selecione a cidade antes de calcular.");
            cidadeSelect.focus();
            return;
        }

        if (!origemBruta || !destinoBruto) {
            alert("Por favor, preencha os endereços de partida e chegada.");
            return;
        }

        if (!mapaPronto || !directionsService) {
            alert("O mapa ainda está carregando. Aguarde um instante e tente novamente.");
            return;
        }

        // Reseta e exibe a barra de progresso
        resultadoBox.classList.add("hidden");
        loadingBox.classList.remove("hidden");
        progressBar.style.width = "10%";
        calcularBtn.disabled = true;

        let progresso = 10;
        const timerProgresso = setInterval(() => {
            if (progresso < 90) {
                progresso += 10;
                progressBar.style.width = progresso + "%";
            }
        }, 120);

        const tempoMinimo = new Promise((resolve) => setTimeout(resolve, 1000));

        const buscaRota = new Promise((resolve) => {
            const request = {
                origin: normalizarEndereco(origemBruta, cidade),
                destination: normalizarEndereco(destinoBruto, cidade),
                travelMode: google.maps.TravelMode.DRIVING,
                region: "BR"
            };

            directionsService.route(request, (result, status) => {
                resolve({ result, status });
            });
        });

        Promise.all([tempoMinimo, buscaRota]).then(([, { result, status }]) => {
            clearInterval(timerProgresso);
            progressBar.style.width = "100%";

            setTimeout(() => {
                loadingBox.classList.add("hidden");
                progressBar.style.width = "0%";
                calcularBtn.disabled = false;

                if (status === "OK") {
                    directionsRenderer.setDirections(result);

                    const leg = result.routes[0].legs[0];
                    const distanciaKm = leg.distance.value / 1000;
                    ultimaCidade = cidade.replace(", CE", " - CE");
                    ultimaDistancia = leg.distance.text;

                    const custoKm = distanciaKm * VALOR_POR_KM;
                    const valorTotal = TAXA_SAIDA_GARAGEM + custoKm;

                    ultimoCustoKm = custoKm.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
                    ultimoValorFrete = valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

                    const avisoEl = document.getElementById("avisoDistancia");
                    if (distanciaKm > LIMITE_KM_URBANO_ALERTA) {
                        ultimoAviso = "Atenção: distância elevada para uso urbano em carrocinha. Confirme se o trajeto está dentro de " + ultimaCidade + ".";
                        avisoEl.innerText = ultimoAviso;
                        avisoEl.classList.remove("hidden");
                    } else {
                        ultimoAviso = "";
                        avisoEl.innerText = "";
                        avisoEl.classList.add("hidden");
                    }

                    document.getElementById("resCidade").innerText = ultimaCidade;
                    document.getElementById("distancia").innerText = ultimaDistancia;
                    document.getElementById("custoKm").innerText = ultimoCustoKm;
                    document.getElementById("valorFrete").innerText = ultimoValorFrete;
                    resultadoBox.classList.remove("hidden");

                    resultadoBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
                } else {
                    alert("Não foi possível calcular a rota. Tente informar rua e bairro em " + cidade + ".");
                }
            }, 150);
        });
    });

    whatsappBtn.addEventListener("click", () => {
        const origem = document.getElementById("origem").value.trim();
        const destino = document.getElementById("destino").value.trim();
        const tipoCarga = document.getElementById("tipoCarga").value;
        const dataFrete = document.getElementById("dataFrete").value;
        const horaFrete = document.getElementById("horaFrete").value || "Não informado";

        let dataFormatada = "Não informada";
        if (dataFrete && dataFrete.includes("-")) {
            const [ano, mes, dia] = dataFrete.split("-");
            dataFormatada = `${dia}/${mes}/${ano}`;
        }

        const mensagem =
            `🚚 *SOLICITAÇÃO DE FRETE (CARROCINHA) - FRETEFÁCIL* 🚚\n\n` +
            `🏙️ *Cidade:* ${ultimaCidade}\n` +
            `📍 *Origem:* ${origem}\n` +
            `🎯 *Destino:* ${destino}\n` +
            `📦 *Carga:* ${tipoCarga}\n` +
            `📅 *Data:* ${dataFormatada}\n` +
            `⏰ *Horário:* ${horaFrete}\n` +
            `📏 *Distância:* ${ultimaDistancia}\n` +
            `🔑 *Saída da Garagem:* R$ 19,90\n` +
            `🛣️ *Custo por Km (R$ 4,50/km):* ${ultimoCustoKm}\n` +
            `💰 *Valor Estimado:* ${ultimoValorFrete}\n` +
            (ultimoAviso ? `\n⚠️ ${ultimoAviso}` : "") +
            `\n\nOlá! Gostaria de confirmar este frete de carrocinha em ${ultimaCidade}.`;

        const telefone = "5588993082035";
        const urlWhatsapp = `https://api.whatsapp.com/send?phone=${telefone}&text=${encodeURIComponent(mensagem)}`;

        window.open(urlWhatsapp, "_blank", "noopener,noreferrer");
    });
});




