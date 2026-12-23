let map;
let directionsService;
let directionsRenderer;

// Coordenadas centrais de Várzea Alegre - CE
const VARZEA_ALEGRE_LATLNG = { lat: -6.7943, lng: -39.2982 };

// Regras comerciais da operação com carrocinhas
const TAXA_SAIDA_GARAGEM = 19.90;
const VALOR_POR_KM = 4.50;
const LIMITE_KM_URBANO_ALERTA = 18; // Aviso informativo caso o trajeto pareça sair do perímetro urbano

function initMap() {
    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer();

    map = new google.maps.Map(document.getElementById("map"), {
        zoom: 14,
        center: VARZEA_ALEGRE_LATLNG,
    });

    directionsRenderer.setMap(map);

    const origemInput = document.getElementById("origem");
    const destinoInput = document.getElementById("destino");

    // Restrição ao Brasil + viés forte para Várzea Alegre - CE
    const varzeaAlegreBounds = new google.maps.LatLngBounds(
        { lat: -6.9200, lng: -39.4300 },
        { lat: -6.6400, lng: -39.1400 }
    );

    const autocompleteOptions = {
        componentRestrictions: { country: "br" },
        bounds: varzeaAlegreBounds,
        locationBias: { center: VARZEA_ALEGRE_LATLNG, radius: 12000 },
        fields: ["formatted_address", "geometry", "name"],
        strictBounds: false
    };

    new google.maps.places.Autocomplete(origemInput, autocompleteOptions);
    new google.maps.places.Autocomplete(destinoInput, autocompleteOptions);

    if (!origemInput.value) {
        origemInput.value = "Várzea Alegre, CE";
    }
}

let ultimaDistancia = "";
let ultimoCustoKm = "";
let ultimoValorFrete = "";
let ultimoAviso = "";

function normalizarEnderecoVarzeaAlegre(endereco) {
    const texto = endereco.trim();
    const lower = texto.toLowerCase();
    if (!lower.includes("várzea alegre") && !lower.includes("varzea alegre") && !lower.includes("ce")) {
        return `${texto}, Várzea Alegre, CE, Brasil`;
    }
    return texto;
}

document.getElementById("calcularBtn").addEventListener("click", () => {
    const origemBruta = document.getElementById("origem").value.trim();
    const destinoBruto = document.getElementById("destino").value.trim();

    if (!origemBruta || !destinoBruto) {
        alert("Por favor, preencha os endereços de partida e chegada.");
        return;
    }

    const origem = normalizarEnderecoVarzeaAlegre(origemBruta);
    const destino = normalizarEnderecoVarzeaAlegre(destinoBruto);

    const request = {
        origin: origem,
        destination: destino,
        travelMode: google.maps.TravelMode.DRIVING,
        region: "BR"
    };

    directionsService.route(request, (result, status) => {
        if (status === "OK") {
            directionsRenderer.setDirections(result);

            const leg = result.routes[0].legs[0];
            const distanciaKm = leg.distance.value / 1000;
            ultimaDistancia = leg.distance.text;

            const custoKm = distanciaKm * VALOR_POR_KM;
            const valorTotal = TAXA_SAIDA_GARAGEM + custoKm;

            ultimoCustoKm = custoKm.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
            ultimoValorFrete = valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

            const avisoEl = document.getElementById("avisoDistancia");
            if (distanciaKm > LIMITE_KM_URBANO_ALERTA) {
                ultimoAviso = "Atenção: distância elevada para uso urbano em carrocinha. Confirme se o trajeto está dentro de Várzea Alegre.";
                avisoEl.innerText = ultimoAviso;
                avisoEl.classList.remove("hidden");
            } else {
                ultimoAviso = "";
                avisoEl.innerText = "";
                avisoEl.classList.add("hidden");
            }

            document.getElementById("distancia").innerText = ultimaDistancia;
            document.getElementById("custoKm").innerText = ultimoCustoKm;
            document.getElementById("valorFrete").innerText = ultimoValorFrete;
            document.getElementById("resultado").classList.remove("hidden");
        } else {
            alert("Não foi possível calcular a rota. Tente informar rua, bairro e Várzea Alegre - CE.");
        }
    });
});

document.getElementById("whatsappBtn").addEventListener("click", () => {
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
        `\n\nOlá! Gostaria de confirmar este frete de carrocinha em Várzea Alegre.`;

    const telefone = "5588993082035";
    const urlWhatsapp = `https://api.whatsapp.com/send?phone=${telefone}&text=${encodeURIComponent(mensagem)}`;

    window.open(urlWhatsapp, "_blank", "noopener,noreferrer");
});

window.onload = initMap;

