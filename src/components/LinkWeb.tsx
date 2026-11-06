import React from 'react';
import { ExternalLink, Globe } from 'lucide-react';
import { formatarUrlExterna, encurtarUrl } from '../utils/urlUtils';

interface LinkWebProps {
  href?: string | null;
  children?: React.ReactNode;
  rotulo?: string;
  className?: string;
  mostrarIcone?: boolean;
  variante?: 'pill' | 'simples' | 'botao' | 'texto';
  textoTruncado?: boolean;
  maxCarac?: number;
  fallbackTexto?: string;
  onClick?: (e: React.MouseEvent) => void;
}

export const LinkWeb: React.FC<LinkWebProps> = ({
  href,
  children,
  rotulo,
  className = '',
  mostrarIcone = true,
  variante = 'simples',
  textoTruncado = true,
  maxCarac = 32,
  fallbackTexto = 'Sem link',
  onClick,
}) => {
  const urlValida = formatarUrlExterna(href);

  if (!urlValida) {
    return (
      <span className={`text-slate-400 italic text-xs ${className}`}>
        {fallbackTexto}
      </span>
    );
  }

  const textoExibicao =
    children ||
    rotulo ||
    (textoTruncado ? encurtarUrl(urlValida, maxCarac) : urlValida);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
    if (onClick) onClick(e);
  };

  if (variante === 'pill') {
    return (
      <a
        href={urlValida}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        title={`Abrir página web: ${urlValida}`}
        className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-800 border border-emerald-200/80 transition-all duration-150 cursor-pointer group shadow-2xs ${className}`}
      >
        <Globe className="w-3.5 h-3.5 mr-1 text-emerald-600 group-hover:scale-110 transition-transform shrink-0" />
        <span className="truncate">{textoExibicao}</span>
        {mostrarIcone && (
          <ExternalLink className="w-3.5 h-3.5 ml-1.5 text-emerald-600/80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
        )}
      </a>
    );
  }

  if (variante === 'botao') {
    return (
      <a
        href={urlValida}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        title={`Acessar portal web: ${urlValida}`}
        className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors shadow-2xs group cursor-pointer ${className}`}
      >
        <span>{textoExibicao}</span>
        {mostrarIcone && (
          <ExternalLink className="w-3.5 h-3.5 ml-1.5 text-white/90 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
        )}
      </a>
    );
  }

  // Variante simples / texto interativo com link
  return (
    <a
      href={urlValida}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      title={`Acessar endereço web: ${urlValida}`}
      className={`inline-flex items-center text-xs font-semibold text-emerald-600 hover:text-emerald-800 hover:underline decoration-emerald-400 underline-offset-2 transition-colors cursor-pointer group ${className}`}
    >
      <span className="truncate">{textoExibicao}</span>
      {mostrarIcone && (
        <ExternalLink className="w-3.5 h-3.5 ml-1 text-emerald-500 group-hover:text-emerald-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
      )}
    </a>
  );
};
