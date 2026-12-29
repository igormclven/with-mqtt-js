export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

export function getTopicNameError(topic: string): string | null {
  if (topic.length === 0) return "El topic no puede estar vacío.";
  if (topic.includes("\u0000")) {
    return "El topic no puede contener caracteres nulos.";
  }
  if (topic.includes("+") || topic.includes("#")) {
    return "Un topic de publicación no puede contener comodines (+ o #).";
  }
  if (utf8ByteLength(topic) > 65_535) {
    return "El topic supera el límite de 65 535 bytes UTF-8.";
  }
  return null;
}

export function getTopicFilterError(filter: string): string | null {
  if (filter.length === 0) return "El filtro no puede estar vacío.";
  if (filter.includes("\u0000")) {
    return "El filtro no puede contener caracteres nulos.";
  }
  if (utf8ByteLength(filter) > 65_535) {
    return "El filtro supera el límite de 65 535 bytes UTF-8.";
  }

  const levels = filter.split("/");
  for (let index = 0; index < levels.length; index += 1) {
    const level = levels[index] ?? "";
    if (level.includes("#")) {
      if (level !== "#") {
        return "El comodín # debe ocupar un nivel completo del filtro.";
      }
      if (index !== levels.length - 1) {
        return "El comodín # solo puede aparecer al final del filtro.";
      }
    }
    if (level.includes("+") && level !== "+") {
      return "El comodín + debe ocupar un nivel completo del filtro.";
    }
  }
  return null;
}

export function isValidTopicName(topic: string): boolean {
  return getTopicNameError(topic) === null;
}

export function isValidTopicFilter(filter: string): boolean {
  return getTopicFilterError(filter) === null;
}

/**
 * Comprueba si un topic concreto coincide con un filtro MQTT.
 * Respeta la regla de que los comodines iniciales no casan con topics $.
 */
export function topicMatchesFilter(filter: string, topic: string): boolean {
  if (!isValidTopicFilter(filter) || !isValidTopicName(topic)) return false;

  if (topic.startsWith("$") && (filter.startsWith("#") || filter.startsWith("+"))) {
    return false;
  }

  const filterLevels = filter.split("/");
  const topicLevels = topic.split("/");
  let filterIndex = 0;

  while (filterIndex < filterLevels.length) {
    const filterLevel = filterLevels[filterIndex] ?? "";

    if (filterLevel === "#") {
      return filterIndex === filterLevels.length - 1;
    }

    if (filterIndex >= topicLevels.length) return false;

    const topicLevel = topicLevels[filterIndex] ?? "";
    if (filterLevel !== "+" && filterLevel !== topicLevel) return false;

    filterIndex += 1;
  }

  return filterIndex === topicLevels.length;
}
