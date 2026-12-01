// 1. CONFIGURACIÓN: servicios gratuitos de Open-Meteo (sin clave)
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// 2. ELEMENTOS DEL HTML Y VARIABLES
const formulario = document.getElementById("formulario");
const campoUbicacion = document.getElementById("campoUbicacion");
const botonRefrescar = document.getElementById("botonRefrescar");
const textoMensaje = document.getElementById("mensaje");
const seccionActual = document.getElementById("seccionActual");
const seccionHoras = document.getElementById("seccionHoras");
const textoLugar = document.getElementById("lugar");
const textoCondicion = document.getElementById("condicion");
const textoTemperatura = document.getElementById("temperatura");
const textoViento = document.getElementById("viento");
const textoLluvia = document.getElementById("lluvia");
const listaPrevias = document.getElementById("listaPrevias");
const listaSiguientes = document.getElementById("listaSiguientes");

// Guarda el último lugar consultado (nombre, latitud y longitud) para Refrescar
let lugarActual = null;

// 3. MENSAJES
function mostrarCargando() {
    textoMensaje.textContent = "Cargando pronóstico...";
    textoMensaje.className = "mensaje cargando";
}

function mostrarError(texto) {
    textoMensaje.textContent = texto;
    textoMensaje.className = "mensaje error";
}

function limpiarMensaje() {
    textoMensaje.textContent = "";
    textoMensaje.className = "mensaje";
}

// 4. TRADUCIR EL CÓDIGO DEL CLIMA A TEXTO
// Open-Meteo devuelve un número (código WMO) para la condición del clima
function textoDelClima(codigo) {
    if (codigo === 0) return "Despejado";
    if (codigo <= 3) return "Parcialmente nublado";
    if (codigo <= 48) return "Niebla";
    if (codigo <= 57) return "Llovizna";
    if (codigo <= 67) return "Lluvia";
    if (codigo <= 77) return "Nieve";
    if (codigo <= 82) return "Chubascos";
    if (codigo <= 86) return "Chubascos de nieve";
    return "Tormenta";
}

// 5. CONSULTAS A LA API

// Convierte el nombre de una ciudad en latitud y longitud
async function buscarCoordenadas(nombre) {
    const url = GEO_URL + "?name=" + encodeURIComponent(nombre) +
                "&count=1&language=es&format=json";

    let respuesta;
    try {
        respuesta = await fetch(url);
    } catch (error) {
        throw new Error("No se pudo conectar. Revisa tu conexión a internet.");
    }

    if (!respuesta.ok) {
        throw new Error("El servicio de ubicaciones respondió con un error (código " + respuesta.status + ").");
    }

    const datos = await respuesta.json();

    // Si no encuentra nada, la respuesta no trae la propiedad "results"
    if (!datos.results || datos.results.length === 0) {
        throw new Error("No se encontró esa ubicación. Prueba con otro nombre.");
    }

    const lugar = datos.results[0];
    return {
        nombre: lugar.name + ", " + lugar.country,
        latitud: lugar.latitude,
        longitud: lugar.longitude
    };
}

// Pide el clima de unas coordenadas: ayer, hoy y mañana (por horas)
async function pedirClima(latitud, longitud) {
    const url = FORECAST_URL +
        "?latitude=" + latitud +
        "&longitude=" + longitud +
        "&current=temperature_2m,wind_speed_10m,weather_code" +
        "&hourly=temperature_2m,precipitation_probability,weather_code" +
        "&past_days=1&forecast_days=2&timezone=auto";

    let respuesta;
    try {
        respuesta = await fetch(url);
    } catch (error) {
        throw new Error("No se pudo conectar. Revisa tu conexión a internet.");
    }

    if (!respuesta.ok) {
        throw new Error("La API respondió con un error (código " + respuesta.status + ").");
    }

    return await respuesta.json();
}

// 6. MOSTRAR LOS DATOS

// Busca en qué posición de la lista por horas está la hora actual
function buscarPosicionActual(datos) {
    // current.time es como "2026-11-30T14:15"; las horas son "2026-11-30T14:00"
    const horaActual = datos.current.time.slice(0, 13) + ":00";
    return datos.hourly.time.indexOf(horaActual);
}

// Muestra el clima actual
function mostrarActual(datos, nombreLugar, posicion) {
    const actual = datos.current;
    const lluvia = datos.hourly.precipitation_probability[posicion];

    textoLugar.textContent = nombreLugar;
    textoCondicion.textContent = textoDelClima(actual.weather_code);
    textoTemperatura.textContent = actual.temperature_2m + " °C";
    textoViento.textContent = "Viento: " + actual.wind_speed_10m + " km/h";

    if (lluvia === null || lluvia === undefined) {
        textoLluvia.textContent = "Probabilidad de lluvia: no disponible";
    } else {
        textoLluvia.textContent = "Probabilidad de lluvia: " + lluvia + "%";
    }

    seccionActual.classList.remove("oculto");
}

// Crea la tarjeta de UNA hora (i = posición en las listas)
function crearTarjetaHora(datos, i) {
    const tarjeta = document.createElement("div");
    tarjeta.className = "hora";

    // "2026-11-30T14:00" -> "11-30 14:00"
    const tiempo = datos.hourly.time[i];
    const etiqueta = tiempo.slice(5, 10) + " " + tiempo.slice(11, 16);

    const lluvia = datos.hourly.precipitation_probability[i];
    let textoLluviaHora = "n/d";
    if (lluvia !== null && lluvia !== undefined) {
        textoLluviaHora = lluvia + "%";
    }

    tarjeta.innerHTML =
        "<div>" + etiqueta + "</div>" +
        "<strong>" + datos.hourly.temperature_2m[i] + " °C</strong>" +
        "<div>" + textoDelClima(datos.hourly.weather_code[i]) + "</div>" +
        "<div>Lluvia: " + textoLluviaHora + "</div>";

    return tarjeta;
}

// Dibuja las 24 horas previas y las 24 siguientes
function mostrarHoras(datos, posicion) {
    listaPrevias.innerHTML = "";
    listaSiguientes.innerHTML = "";

    // 24 horas previas
    for (let i = posicion - 24; i < posicion; i++) {
        if (i >= 0) {
            listaPrevias.appendChild(crearTarjetaHora(datos, i));
        }
    }

    // 24 horas siguientes
    for (let i = posicion + 1; i <= posicion + 24; i++) {
        if (i < datos.hourly.time.length) {
            listaSiguientes.appendChild(crearTarjetaHora(datos, i));
        }
    }

    seccionHoras.classList.remove("oculto");
}

// 7. FUNCIONES PRINCIPALES

// Consulta el clima de un lugar que ya tiene coordenadas
async function cargarClimaDeLugar(lugar) {
    mostrarCargando();

    try {
        const datos = await pedirClima(lugar.latitud, lugar.longitud);
        const posicion = buscarPosicionActual(datos);

        if (posicion === -1) {
            throw new Error("No se pudo determinar la hora actual en los datos.");
        }

        lugarActual = lugar;
        mostrarActual(datos, lugar.nombre, posicion);
        mostrarHoras(datos, posicion);
        limpiarMensaje();
    } catch (error) {
        mostrarError(error.message);
    }
}

// Busca el nombre escrito por el usuario y luego consulta su clima
async function buscarPorNombre(nombre) {
    if (nombre === "") {
        mostrarError("Escribe una ubicación.");
        return;
    }

    mostrarCargando();

    try {
        const lugar = await buscarCoordenadas(nombre);
        await cargarClimaDeLugar(lugar);
    } catch (error) {
        mostrarError(error.message);
    }
}
// 8. EVENTOS

// Buscar
formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    buscarPorNombre(campoUbicacion.value.trim());
});

// Refrescar: vuelve a consultar el último lugar (sin repetir la búsqueda del nombre)
botonRefrescar.addEventListener("click", function () {
    if (lugarActual === null) {
        mostrarError("Primero busca una ubicación.");
        return;
    }
    cargarClimaDeLugar(lugarActual);
});

// 9. EXTRA: UBICACIÓN ACTUAL DEL USUARIO AL INICIAR
if (navigator.geolocation) {
    mostrarCargando();

    navigator.geolocation.getCurrentPosition(
        function (posicion) {
            cargarClimaDeLugar({
                nombre: "Tu ubicación actual",
                latitud: posicion.coords.latitude,
                longitud: posicion.coords.longitude
            });
        },
        function () {
            // Si el usuario no da permiso, esperamos a que escriba
            limpiarMensaje();
        }
    );
}