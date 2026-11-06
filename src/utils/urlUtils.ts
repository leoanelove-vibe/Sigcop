/**
 * Utilitários para tratamento e renderização de URLs e Links Web no SIGCOP
 */

/**
 * Garante que uma URL seja válida e navegável para páginas externas
 * Adiciona https:// se a URL não possuir protocolo
 */
export function formatarUrlExterna(url?: string | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (
    !trimmed ||
    trimmed === '-' ||
    trimmed === '--' ||
    trimmed.toLowerCase() === 'sem link' ||
    trimmed.toLowerCase() === 'n/a' ||
    trimmed.toLowerCase() === 'na' ||
    trimmed.toLowerCase() === 'null' ||
    trimmed.toLowerCase() === 'undefined'
  ) {
    return '';
  }

  // Se já possui protocolo http:// ou https://
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Se for endereço web sem protocolo (ex: www.compras.gov.br ou pncp.gov.br)
  return `https://${trimmed}`;
}

/**
 * Retorna uma versão encurtada e limpa da URL para exibição amigável
 * Ex: "https://www.gov.br/compras/pt-br" -> "gov.br/compras/..."
 */
export function encurtarUrl(url: string, maxLen = 30): string {
  if (!url) return '';
  const limpa = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  if (limpa.length <= maxLen) return limpa;
  return `${limpa.slice(0, maxLen)}...`;
}

/**
 * Verifica se um texto contém padrão de URL navegável
 */
export function contemUrl(texto?: string | null): boolean {
  if (!texto) return false;
  return /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.(?:gov|br|com|org|net|jus|leg)[^\s]*)/i.test(
    String(texto)
  );
}
