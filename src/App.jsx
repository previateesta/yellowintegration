import { useState, useEffect, useRef } from 'react';
import { parseAnyRPCResponse, RPCMethod } from '@erc7824/nitrolite';
import PayButton from './components/PayButton.jsx';
import { 
  setupWallet,
  initializeYellowClient,
  getUserAddress,
  getWalletClient,
  getSessionKey,
  initializeSessionKey,
  startAuthentication,
  handleAuthChallenge,
  setAuthenticationComplete,
  addMessageListener,
  sendMessage,
  disconnectYellowClient,
  getIsAuthenticated
} from './services/yellowClient.js';
import { notifyBackendWebhook } from './services/webhookService.js';
import {
  HARD_CODED_AMOUNT_USD,
  PAYMENT_ASSET_SYMBOL,
  IS_TESTNET
} from './config/paymentConfig.js';
import './App.css';

/**
 * App Component - VERSION 5.0: OFFICIAL NITROLITE AUTHENTICATION
 * 
 * Implementación basada en:
 * https://github.com/erc7824/nitrolite-example/blob/final-p2p-transfer/docs/chapter-3-session-auth.md
 * 
 * Flujo de autenticación automática:
 * 1. Usuario conecta wallet
 * 2. App conecta a Yellow Network
 * 3. Autenticación automática (3 pasos con EIP-712)
 * 4. Listo para pagos
 */

const App = () => {
  // Estados
  const [appState, setAppState] = useState('disconnected'); // disconnected, connecting, authenticating, ready, processing, success, error
  const [userAddress, setUserAddress] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [paymentResult, setPaymentResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [webhookWarning, setWebhookWarning] = useState('');

  // Refs para guards y estado de autenticación
  const isConnectingRef = useRef(false);
  const isPayingRef = useRef(false);
  const authExpireTimestampRef = useRef(null);

  /**
   * Maneja la conexión del wallet (user-initiated)
   */
  const handleConnectWallet = async () => {
    if (isConnectingRef.current) {
      console.log('⚠️ Ya hay una conexión en progreso');
      return;
    }

    isConnectingRef.current = true;
    setAppState('connecting');
    setErrorMessage(null);

    try {
      // Paso 1: Conectar wallet
      console.log('🔐 Paso 1/4: Conectando wallet...');
      await setupWallet();
      const address = getUserAddress();
      setUserAddress(address);
      console.log('✅ Wallet conectado:', address);

      // Paso 2: Inicializar session key
      console.log('🔑 Paso 2/4: Inicializando session key...');
      initializeSessionKey();
      console.log('✅ Session key lista');

      // Paso 3: Conectar a Yellow Network
      console.log('🌐 Paso 3/4: Conectando a Yellow Network...');
      await initializeYellowClient();
      console.log('✅ Conectado a Yellow Network');

      // Paso 4: Iniciar autenticación automática
      console.log('🔐 Paso 4/4: Iniciando autenticación automática...');
      setAppState('authenticating');
      
      const { expireTimestamp } = await startAuthentication();
      authExpireTimestampRef.current = expireTimestamp;
      
      console.log('⏳ Esperando auth_challenge del servidor...');
      
    } catch (error) {
      console.error('❌ Error durante la conexión:', error);

      let errorMsg = 'Error conectando. Por favor intenta de nuevo.';

      if (error.code === 'NO_WALLET' || error.message.includes('MetaMask')) {
        errorMsg = (
          <>
            <p style={{ marginBottom: '12px', fontWeight: 'bold' }}>
              {error.message}
            </p>
            <p style={{ marginBottom: '12px', fontSize: '14px' }}>
              {error.details || 'Para usar esta aplicación necesitas tener MetaMask instalado.'}
            </p>
            <div style={{ marginTop: '16px' }}>
              <a 
                href="https://metamask.io/download/" 
                target="_blank" 
                rel="noopener noreferrer"
                style={{
                  display: 'inline-block',
                  padding: '10px 20px',
                  backgroundColor: '#f6851b',
                  color: '#fff',
                  textDecoration: 'none',
                  borderRadius: '6px',
                  fontWeight: '600'
                }}
              >
                📥 Descargar MetaMask
              </a>
            </div>
          </>
        );
      } else {
        errorMsg = error.message || errorMsg;
      }

      setErrorMessage(errorMsg);
      setAppState('error');
    } finally {
      isConnectingRef.current = false;
    }
  };

  /**
   * Maneja mensajes del servidor para autenticación
   */
  useEffect(() => {
    const handleMessage = async (data) => {
      try {
        const response = parseAnyRPCResponse(JSON.stringify(data));
        console.log('📨 Mensaje parseado:', response);

        // Paso 2/3: Manejar auth_challenge
        if (response.method === RPCMethod.AuthChallenge) {
          console.log('📝 Paso 2/3: auth_challenge recibido');
          
          if (!authExpireTimestampRef.current) {
            console.error('❌ No hay expire timestamp guardado');
            return;
          }

          try {
            await handleAuthChallenge(response, authExpireTimestampRef.current);
            console.log('⏳ Esperando confirmación de autenticación...');
          } catch (error) {
            console.error('❌ Error en auth_verify:', error);
            setErrorMessage('Firma rechazada. Por favor intenta de nuevo.');
            setAppState('error');
          }
        }

        // Paso 3/3: Manejar auth_verify success
        if (response.method === RPCMethod.AuthVerify && response.params?.success) {
          console.log('✅ Autenticación exitosa!');
          const jwtToken = response.params.jwtToken || response.params.jwt_token;
          setAuthenticationComplete(jwtToken);
          setIsAuthenticated(true);
          setAppState('ready');
          console.log('✅ Sistema listo para pagos');
        }

        // Manejar errores
        if (response.method === RPCMethod.Error) {
          console.error('❌ Error del servidor:', response.params?.error);
          setErrorMessage(`Error: ${response.params?.error || 'Error desconocido'}`);
          setAppState('error');
        }

      } catch (error) {
        console.error('❌ Error procesando mensaje:', error);
      }
    };

    // Añadir listener si tenemos conexión
    if (appState === 'authenticating' || appState === 'ready') {
      const removeListener = addMessageListener(handleMessage);
      return removeListener;
    }
  }, [appState]);

  /**
   * Maneja el pago
   */
  const handlePayment = async () => {
    if (isPayingRef.current) {
      console.log('⚠️ Ya hay un pago en progreso');
      return;
    }

    if (!isAuthenticated) {
      setErrorMessage('No autenticado. Por favor conecta tu wallet primero.');
      return;
    }

    isPayingRef.current = true;
    setAppState('processing');
    setErrorMessage(null);
    setWebhookWarning('');

    try {
      console.log('💳 Iniciando pago...');
      
      // Importar la función de pago
      const { createAndExecutePayment } = await import('./services/yellowClient.js');
      const result = await createAndExecutePayment();
      
      console.log('✅ Pago exitoso:', result);
      setPaymentResult(result);
      setAppState('success');

      // Notificar al backend
      try {
        await notifyBackendWebhook(result);
        console.log('✅ Backend notificado');
      } catch (webhookError) {
        console.warn('⚠️ Error notificando al backend:', webhookError);
        setWebhookWarning('Pago exitoso pero hubo un problema notificando al backend');
      }
    } catch (error) {
      console.error('❌ Error durante el pago:', error);
      setErrorMessage(error.message || 'Error procesando el pago');
      setAppState('ready');
    } finally {
      isPayingRef.current = false;
    }
  };

  /**
   * Renderiza el mensaje de estado
   */
  const renderStatusMessage = () => {
    switch (appState) {
      case 'disconnected':
        return (
          <p className="status-message">
            <span style={{ marginRight: '8px' }}>🔌</span>
            Conecta tu wallet para comenzar
          </p>
        );

      case 'connecting':
        return (
          <p className="status-message status-info">
            <span style={{ marginRight: '8px' }}>🔄</span>
            Conectando wallet y red de pagos...
          </p>
        );

      case 'authenticating':
        return (
          <p className="status-message status-info">
            <span style={{ marginRight: '8px' }}>🔐</span>
            Autenticando con Yellow Network... Por favor firma en MetaMask.
          </p>
        );

      case 'ready':
        return (
          <div className="status-message status-success">
            <p>✓ Listo para pagar</p>
            {userAddress && (
              <p style={{ fontSize: '12px', marginTop: '8px', opacity: 0.8 }}>
                Wallet: {userAddress.substring(0, 6)}...{userAddress.substring(38)}
              </p>
            )}
            {isAuthenticated && (
              <p style={{ fontSize: '11px', marginTop: '4px', color: '#4CAF50' }}>
                ✓ Autenticado con Yellow Network
              </p>
            )}
          </div>
        );

      case 'processing':
        return (
          <p className="status-message status-info">
            <span style={{ marginRight: '8px' }}>⏳</span>
            Procesando pago...
          </p>
        );

      case 'success':
        return (
          <div className="status-message status-success">
            <p style={{ marginBottom: '8px' }}>
              <span style={{ marginRight: '8px' }}>✓</span>
              ¡Pago exitoso!
            </p>
            {paymentResult && (
              <div style={{ fontSize: '14px', marginTop: '12px', textAlign: 'left' }}>
                <p><strong>ID de Transacción:</strong></p>
                <p style={{ 
                  fontFamily: 'monospace', 
                  fontSize: '12px',
                  wordBreak: 'break-all',
                  backgroundColor: '#f5f5f5',
                  padding: '8px',
                  borderRadius: '4px'
                }}>
                  {paymentResult.txId}
                </p>
                <p style={{ marginTop: '8px' }}>
                  <strong>Monto:</strong> {paymentResult.amount} {paymentResult.asset}
                </p>
              </div>
            )}
          </div>
        );

      case 'error':
        return (
          <div className="status-message status-error">
            <p>
              <span style={{ marginRight: '8px' }}>✗</span>
              {typeof errorMessage === 'string' ? errorMessage : ''}
            </p>
            {typeof errorMessage !== 'string' && errorMessage}
            <button
              onClick={() => {
                setAppState('disconnected');
                setErrorMessage(null);
              }}
              style={{
                marginTop: '12px',
                padding: '8px 16px',
                fontSize: '14px',
                backgroundColor: '#2196F3',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Intentar de Nuevo
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>Yellow SDK Demo Payment</h1>
        <p style={{ fontSize: '12px', opacity: 0.8, marginTop: '8px' }}>VERSION 5.1 - Transfer RPC</p>
        {IS_TESTNET && (
          <div style={{
            marginTop: '12px',
            padding: '8px 16px',
            backgroundColor: '#ff9800',
            color: '#fff',
            borderRadius: '6px',
            display: 'inline-block',
            fontWeight: '600',
            fontSize: '14px'
          }}>
            🧪 MODO TESTNET - Pagos de Prueba
          </div>
        )}
        <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '12px' }}>
          Basado en <a href="https://github.com/erc7824/nitrolite-example/blob/final-p2p-transfer/docs/chapter-3-session-auth.md" target="_blank" rel="noopener noreferrer" style={{ color: '#fff', textDecoration: 'underline' }}>Nitrolite Official Auth Docs</a>
        </p>
      </header>

      <main className="app-main">
        <div className="payment-info">
          <h2>Detalles del Pago</h2>
          <div className="payment-details">
            <p>
              <strong>Monto:</strong> {HARD_CODED_AMOUNT_USD} {PAYMENT_ASSET_SYMBOL}
            </p>
            <p>
              <strong>Red:</strong> Sepolia Testnet
            </p>
            <p>
              <strong>Red:</strong> {IS_TESTNET ? 'Yellow Network Sandbox (Testnet)' : 'Yellow Network'}
            </p>
            {IS_TESTNET && (
              <div style={{ fontSize: '12px', color: '#ff9800', marginTop: '8px', fontStyle: 'italic' }}>
                <p>⚠️ Modo Sandbox - Pagos Mock (No se usarán fondos reales)</p>
              </div>
            )}
          </div>
        </div>

        <div className="payment-controls">
          {appState === 'disconnected' || appState === 'error' ? (
            <button
              onClick={handleConnectWallet}
              disabled={appState === 'connecting'}
              style={{
                padding: '16px 32px',
                fontSize: '16px',
                fontWeight: '600',
                backgroundColor: appState === 'connecting' ? '#ccc' : '#4CAF50',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                cursor: appState === 'connecting' ? 'not-allowed' : 'pointer',
                transition: 'all 0.3s ease',
              }}
            >
              {appState === 'connecting' ? '🔄 Conectando...' : '🔌 Conectar Wallet'}
            </button>
          ) : appState === 'authenticating' ? (
            <button
              disabled
              style={{
                padding: '16px 32px',
                fontSize: '16px',
                fontWeight: '600',
                backgroundColor: '#ff9800',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                cursor: 'not-allowed',
                opacity: 0.7
              }}
            >
              🔐 Autenticando... (Firma en MetaMask)
            </button>
          ) : (
            <PayButton
              onClick={handlePayment}
              disabled={appState !== 'ready' || !isAuthenticated}
              isLoading={appState === 'processing'}
            />
          )}
        </div>

        <div className="status-container">
          {renderStatusMessage()}
          {webhookWarning && (
            <p className="status-warning" style={{ marginTop: '12px', color: '#ff9800' }}>
              ⚠️ {webhookWarning}
            </p>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <p style={{ fontSize: '12px', color: '#666' }}>
          VERSION 5.1 - Autenticación EIP-712 + Transfer RPC
          <br />
          Requiere MetaMask instalado para funcionar.
          {IS_TESTNET && (
            <>
              <br />
              <strong style={{ color: '#ff9800' }}>Modo TESTNET activo - Pagos de prueba únicamente</strong>
            </>
          )}
        </p>
      </footer>
    </div>
  );
};

export default App;
