# Yellow SDK Payment Demo - VERSION 5.0

Demo de integración con Yellow Network SDK usando autenticación oficial Nitrolite con EIP-712.

## 🎯 Características

- ✅ Autenticación oficial Nitrolite (3 pasos con EIP-712)
- ✅ Session keys persistentes con `viem`
- ✅ JWT tokens para re-autenticación rápida
- ✅ Pagos instantáneos a través de state channels
- ✅ Modo Sandbox/Testnet para pruebas sin fondos reales
- ✅ Flujo user-initiated (sin errores -32002)
- ✅ Integración con MetaMask

## 📚 Documentación Base

Esta implementación está basada en la documentación oficial:
- [Yellow Network Quick Start](https://docs.yellow.org/docs/build/quick-start/)
- [Nitrolite Session Authentication](https://github.com/erc7824/nitrolite-example/blob/final-p2p-transfer/docs/chapter-3-session-auth.md)
- [Nitrolite Implementation Checklist](https://docs.yellow.org/docs/protocol/implementation-checklist)

## 🚀 Instalación

### Requisitos previos
- Node.js 18+ (18.14.2 o superior)
- MetaMask instalado en el navegador
- npm o yarn

### Pasos de instalación

```bash
# 1. Instalar dependencias
npm install

# 2. Crear archivo .env (opcional)
cp .env.example .env

# 3. Iniciar servidor de desarrollo
npm run dev
```

## ⚙️ Configuración

### Variables de Entorno (Opcionales)

Crea un archivo `.env` en la raíz del proyecto:

```env
# URL del backend para webhook (opcional)
VITE_BACKEND_WEBHOOK_URL=https://api.tudominio.com/yellow/payment-callback
```

### Configuración de Red

Edita `src/config/paymentConfig.js` para cambiar:

```javascript
// Cambiar entre 'testnet' y 'mainnet'
export const NETWORK_MODE = 'testnet';

// Monto del pago
export const HARD_CODED_AMOUNT_USD = 1; // 1 USD para testnet

// Dirección del receptor
export const RECEIVER_ADDRESS = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb';
```

## 🔐 Flujo de Autenticación (VERSION 5.0)

### Proceso automático de 3 pasos:

1. **`auth_request`** - Envía solicitud sin firma
   - Incluye: dirección, session key, scope, expires_at
   
2. **`auth_challenge`** - Recibe challenge del servidor
   - Servidor responde con un challenge único
   
3. **`auth_verify`** - Firma EIP-712 y verifica
   - Usuario firma en MetaMask con EIP-712 estructurado
   - Servidor retorna JWT token

### Tecnologías usadas:

- **`viem`** - Para crear wallet client y session keys
- **`@erc7824/nitrolite`** - SDK oficial de Yellow Network
  - `createAuthRequestMessage()`
  - `createEIP712AuthMessageSigner()`
  - `createAuthVerifyMessage()`
  - `parseAnyRPCResponse()`
  - `createAppSessionMessage()`

## 💳 Flujo de Pago

1. **Usuario conecta wallet** → Click en "Conectar Wallet"
2. **Autenticación automática** → Firma en MetaMask (EIP-712)
3. **Sistema listo** → Click en "Pagar ahora"
4. **Crear sesión de pago** → Si no existe
5. **Enviar pago** → Firma en MetaMask
6. **Confirmación instantánea** → A través de Yellow Network
7. **Notificación webhook** → Backend recibe confirmación

## 📁 Estructura del Proyecto

```
YELLOW/
├── src/
│   ├── components/
│   │   └── PayButton.jsx          # Componente de botón
│   ├── config/
│   │   └── paymentConfig.js       # Configuración de pagos
│   ├── lib/
│   │   └── utils.js               # Session keys + JWT helpers
│   ├── services/
│   │   ├── yellowClient.js        # Cliente Yellow SDK (VERSION 5.0)
│   │   └── webhookService.js      # Servicio de webhook
│   ├── App.jsx                    # Componente principal
│   ├── App.css                    # Estilos
│   ├── main.jsx                   # Entry point
│   └── index.css                  # Estilos globales
├── .env                           # Variables de entorno
├── package.json                   # Dependencias
├── vite.config.js                 # Configuración Vite
└── README.md                      # Este archivo
```

## 🧪 Testing en Sandbox

### URL del Sandbox:
```
wss://clearnet-sandbox.yellow.com/ws
```

### Características del Sandbox:
- ✅ Pagos mock (no se usan fondos reales)
- ✅ Autenticación completa requerida
- ✅ WebSocket estable
- ✅ Lista de activos de testnet

## 🔧 Solución de Problemas

### Error: "parseRPCResponse is not a function"
- **Causa**: Caché del navegador con código antiguo
- **Solución**: Ctrl + Shift + R o modo incognito

### Error: "Request already pending" (código -32002)
- **Causa**: React StrictMode llamando funciones dos veces
- **Solución**: StrictMode deshabilitado en `main.jsx`

### Error: "authentication required"
- **Causa**: Autenticación no completada o inválida
- **Solución**: VERSION 5.0 usa autenticación EIP-712 correcta

### Error: "MetaMask no está instalado"
- **Solución**: Instalar [MetaMask](https://metamask.io/download/)

### WebSocket se cierra inesperadamente
- **Causa**: Inactividad o timeout del servidor
- **Solución**: Reconexión automática implementada

## 📝 Logs Esperados

### Conexión exitosa:
```
🔧 [yellowClient.js] VERSION 5.0 - Official Nitrolite auth loaded
✅ [yellowClient.js] VERSION 5.0 completamente cargado
🔐 Paso 1/4: Conectando wallet...
✅ Wallet conectado exitosamente: 0x...
✅ Wallet client creado con soporte EIP-712
🔑 Paso 2/4: Inicializando session key...
✅ Session key lista: 0x...
🌐 Paso 3/4: Conectando a Yellow Network...
✅ Conectado a Yellow Network! (SANDBOX - Mock Payments)
🔐 Paso 4/4: Iniciando autenticación automática...
📝 Paso 1/3: Enviando auth_request...
✅ auth_request enviado
📝 Paso 2/3: auth_challenge recibido
📝 Paso 3/3: Firmando con EIP-712...
✅ auth_verify enviado con firma EIP-712
✅ Autenticación exitosa!
✅ Sistema listo para pagos
```

### Pago exitoso:
```
💳 Ejecutando pago completo...
📝 Creando sesión de pago...
✅ Mensaje de sesión creado
📤 Mensaje de sesión enviado al servidor
✅ Sesión de pago creada: <sessionId>
💸 Preparando pago instantáneo...
✅ Pago firmado
✅ Pago enviado instantáneamente!
✅ Pago confirmado
✅ Backend notificado
```

## 🏗️ Tecnologías Utilizadas

- **React 18.2** - Framework UI
- **Vite 5.0** - Build tool
- **@erc7824/nitrolite 0.4.0** - Yellow Network SDK
- **viem 2.39** - Ethereum library para EIP-712
- **MetaMask** - Wallet provider

## 📦 Scripts Disponibles

```bash
# Desarrollo
npm run dev

# Build para producción
npm run build

# Preview de build
npm run preview
```

## 🔒 Seguridad

### Session Keys
- Generadas localmente con `viem`
- Almacenadas en localStorage
- Private key nunca se transmite
- Rotación automática posible

### JWT Tokens
- Almacenados en localStorage
- Expiración de 1 hora
- Re-autenticación automática con JWT

### Firmas
- **EIP-712**: Para autenticación (estructurado, transparente)
- **personal_sign**: Para sesiones y pagos (simple, compatible)

## 🎓 Recursos

- [Yellow Network Documentation](https://docs.yellow.org/)
- [Nitrolite GitHub](https://github.com/erc7824/nitrolite)
- [Nitrolite Examples](https://github.com/erc7824/nitrolite-example)
- [EIP-712 Standard](https://eips.ethereum.org/EIPS/eip-712)
- [Viem Documentation](https://viem.sh/)

## 📄 Licencia

MIT

---

**VERSION 5.0** - Implementación oficial completa de autenticación Nitrolite con EIP-712
