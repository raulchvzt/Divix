// Negativos como "-$55.00" (no "$-55.00"); lo que redondea a cero sale sin signo.
export const dinero = (n) => {
  const valor = Math.round(Number(n) * 100) / 100
  const texto = Math.abs(valor).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (valor < 0 ? '-$' : '$') + texto
}