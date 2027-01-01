const { WEIGHT_LIMITS } = require('../config/constants');

/**
 * Regla de negocio: la categoría de peso depende del peso en kg.
 * < 55 kg => ligero | 55 - 69.99 kg => medio | >= 70 kg => pesado
 */
function calcularCategoriaPeso(pesoKg) {
  if (pesoKg < WEIGHT_LIMITS.LIGERO_MAX_KG) {
    return 'ligero';
  }
  if (pesoKg < WEIGHT_LIMITS.MEDIO_MAX_KG) {
    return 'medio';
  }
  return 'pesado';
}

/**
 * Devuelve una copia de los datos con la categoría de peso recalculada.
 * Si no viene pesoKg, devuelve los datos tal cual.
 */
function applyWeightCategory(data) {
  if (data.pesoKg === undefined) {
    return { ...data };
  }
  return { ...data, categoriaPeso: calcularCategoriaPeso(data.pesoKg) };
}

module.exports = { calcularCategoriaPeso, applyWeightCategory };
