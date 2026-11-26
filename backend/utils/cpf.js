/**
 * Valida matematicamente os dígitos verificadores de um CPF brasileiro.
 * Aceita CPF com ou sem máscara e rejeita sequências de dígitos repetidos.
 *
 * @param {string} cpfInput
 * @returns {boolean}
 */
function validarCPF(cpfInput) {
  if (!cpfInput || typeof cpfInput !== 'string') return false;

  const cpf = cpfInput.replace(/\D/g, '');

  if (cpf.length !== 11) return false;

  // Rejeita CPFs com todos os dígitos iguais (ex: 00000000000, 11111111111)
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  // Cálculo do 1º dígito verificador
  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.charAt(9), 10)) return false;

  // Cálculo do 2º dígito verificador
  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.charAt(10), 10)) return false;

  return true;
}

/**
 * Remove qualquer formatação do CPF, mantendo apenas os 11 dígitos numéricos.
 *
 * @param {string} cpfInput
 * @returns {string}
 */
function limparCPF(cpfInput) {
  return String(cpfInput || '').replace(/\D/g, '');
}

module.exports = {
  validarCPF,
  limparCPF,
};

