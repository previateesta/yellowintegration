import React from 'react';

/**
 * Componente PayButton
 * 
 * Botón reutilizable para disparar pagos.
 * Muestra estado de carga durante el procesamiento y deshabilita el botón para prevenir doble-clicks.
 * 
 * @param {Object} props
 * @param {Function} props.onClick - Función a llamar cuando se hace clic
 * @param {boolean} props.disabled - Si el botón está deshabilitado
 * @param {boolean} props.isLoading - Si el pago se está procesando
 */
const PayButton = ({ onClick, disabled, isLoading }) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled || isLoading}
      className="pay-button"
      style={{
        padding: '12px 24px',
        fontSize: '16px',
        fontWeight: '600',
        color: '#fff',
        backgroundColor: disabled || isLoading ? '#ccc' : '#4CAF50',
        border: 'none',
        borderRadius: '6px',
        cursor: disabled || isLoading ? 'not-allowed' : 'pointer',
        transition: 'background-color 0.2s',
        minWidth: '180px',
      }}
      onMouseEnter={(e) => {
        if (!disabled && !isLoading) {
          e.currentTarget.style.backgroundColor = '#45a049';
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled && !isLoading) {
          e.currentTarget.style.backgroundColor = '#4CAF50';
        }
      }}
    >
      {isLoading ? (
        <span>
          <span style={{ marginRight: '8px' }}>⏳</span>
          Procesando...
        </span>
      ) : (
        'Pagar ahora con crypto'
      )}
    </button>
  );
};

export default PayButton;
