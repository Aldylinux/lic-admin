import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase, ref, onValue, update, get } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAp6jTYjesCK55QFi-fk-T-f5ENBAbp5iY",
  authDomain: "premium-pos-5257d.firebaseapp.com",
  projectId: "premium-pos-5257d",
  storageBucket: "premium-pos-5257d.firebasestorage.app",
  messagingSenderId: "1986300916",
  appId: "1:1986300916:web:1f8401a9910a5bff3a47a1"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// Guardar la sesión de administrador permanentemente
setPersistence(auth, browserLocalPersistence).then(() => {
  onAuthStateChanged(auth, (user) => {
    if (user) {
      document.getElementById('login-screen').style.display = 'none';
      document.getElementById('dashboard-screen').style.display = 'flex';
      cargarTodosLosClientes();
    } else {
      document.getElementById('login-screen').style.display = 'flex';
      document.getElementById('dashboard-screen').style.display = 'none';
    }
  });
}).catch(console.error);

// Función de Inicio de Sesión segura
window.iniciarSesionAdmin = function() {
  const email = document.getElementById('admin-email').value;
  const pass = document.getElementById('admin-pass').value;
  const btn = document.getElementById('btn-login');

  if (!email || !pass) {
    alert("Por favor, completa ambos campos.");
    return;
  }

  btn.textContent = "Verificando...";
  signInWithEmailAndPassword(auth, email, pass)
    .then(() => {
      btn.textContent = "Ingresar al Panel";
    })
    .catch((error) => {
      alert("Error: Usuario o contraseña incorrectos.");
      btn.textContent = "Ingresar al Panel";
    });
}

window.cerrarSesion = function() {
  signOut(auth);
}

function cargarTodosLosClientes() {
  const negociosRef = ref(db, 'negocios');
  
  // onValue leerá todos los negocios, con manejo de errores por si Firebase nos bloquea
  onValue(negociosRef, async (snapshot) => {
    const tabla = document.getElementById('tabla-clientes');
    tabla.innerHTML = '';
    
    if (!snapshot.exists()) {
      tabla.innerHTML = '<tr><td colspan="5" style="text-align: center;">No hay clientes registrados aún.</td></tr>';
      return;
    }

    let serverTime = Date.now();
    try {
        const offsetRef = ref(db, ".info/serverTimeOffset");
        const snapOffset = await get(offsetRef);
        serverTime = Date.now() + (snapOffset.val() || 0);
    } catch(e) {}

    const clientes = snapshot.val();
    let total = 0; let activas = 0; let vencidas = 0;

    for (const uid in clientes) {
      const datos = clientes[uid];
      if (!datos.perfil) continue; 
      
      total++;
      const perfil = datos.perfil;
      const licencia = datos.licencia || null;
      
      let estadoClase = 'none';
      let estadoTexto = 'Sin Licencia';
      let fechaTexto = '--';
      let diasRestantes = 0;

      if (licencia) {
        diasRestantes = (licencia.fecha_vencimiento - serverTime) / (1000 * 60 * 60 * 24);
        
        if (diasRestantes <= 0) {
            estadoClase = 'vencida'; estadoTexto = 'Expirada'; vencidas++;
        } else if (licencia.estado === 'prueba') {
            estadoClase = 'prueba'; estadoTexto = 'Prueba 24h'; activas++;
        } else {
            estadoClase = 'activa'; estadoTexto = 'Activa'; activas++;
        }

        const f = new Date(licencia.fecha_vencimiento);
        const mes = new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(f);
        fechaTexto = `${f.getDate()} ${mes} ${f.getFullYear()}`;
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <strong>${perfil.nombre_comercial}</strong><br>
          <span style="font-size:11px; color:#64748b;">UID: ${uid.substring(0,8)}...</span>
        </td>
        <td>
          ${perfil.propietario}<br>
          <span style="font-size:11px; color:#64748b;">NIT: ${perfil.documento}</span>
        </td>
        <td><span class="badge ${estadoClase}">${estadoTexto}</span></td>
        <td>
          ${fechaTexto}<br>
          <span style="font-size:11px; color:${diasRestantes <= 1.5 && diasRestantes > 0 ? '#f59e0b' : '#64748b'}; font-weight: bold;">
            ${diasRestantes > 0 ? 'Faltan ' + Math.ceil(diasRestantes) + ' días' : 'Vencido'}
          </span>
        </td>
        <td>
          <button class="btn-action btn-renovar" onclick="renovarCliente('${uid}', 30)"><i class="fas fa-check"></i> 30 Días</button>
          <button class="btn-action btn-suspender" onclick="renovarCliente('${uid}', 0)"><i class="fas fa-ban"></i> Cortar</button>
        </td>
      `;
      tabla.appendChild(tr);
    }

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-activas').textContent = activas;
    document.getElementById('stat-vencidas').textContent = vencidas;
    
  }, (error) => {
     // Si Firebase nos dice "Acceso Denegado", saldrá esta alerta
     alert("¡Atención! Iniciaste sesión correctamente, pero Firebase bloqueó la lectura de la lista de clientes por seguridad. Necesitamos darle permiso a tu correo.");
  });
}

window.renovarCliente = async function(uid, dias) {
  const confirmacion = confirm(`¿Estás seguro de inyectar ${dias} días de licencia a este cliente?`);
  if (!confirmacion) return;

  try {
    let serverTime = Date.now();
    try {
        const offsetRef = ref(db, ".info/serverTimeOffset");
        const snapOffset = await get(offsetRef);
        serverTime = Date.now() + (snapOffset.val() || 0);
    } catch(e) {}

    const tiempoExtra = dias <= 0 ? -(1000 * 60 * 60 * 24) : (dias * 24 * 60 * 60 * 1000); 
    const nuevaFecha = serverTime + tiempoExtra;

    await update(ref(db, `negocios/${uid}/licencia`), {
      estado: dias > 0 ? 'activa' : 'suspendida',
      fecha_vencimiento: nuevaFecha,
      valor_mensualidad: 20000
    });

    alert("¡Acción aplicada con éxito! El cliente se desbloqueará al instante en su pantalla.");
  } catch (error) {
    alert("Error al actualizar la base de datos: " + error.message);
  }
}