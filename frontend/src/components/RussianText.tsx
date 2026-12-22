import React from 'react';
import { useSettings } from '../context/SettingsContext';

interface RussianTextProps {
  text: string;
  className?: string;
  clickable?: boolean;
  onWordClick?: (word: string, rect: DOMRect) => void;
}

const CYRILLIC_TOKEN_RE = /([А-Яа-яЁё\u0301]+(?:-[А-Яа-яЁё\u0301]+)*)/g;

export const RussianText: React.FC<RussianTextProps> = ({
  text,
  className = '',
  clickable = false,
  onWordClick,
}) => {
  const { formatRu } = useSettings();
  const display = formatRu(text);

  if (!clickable || !onWordClick) {
    return <span className={`font-cyrillic ${className}`}>{display}</span>;
  }

  const parts = display.split(CYRILLIC_TOKEN_RE);
  const rawParts = text.split(CYRILLIC_TOKEN_RE);

  return (
    <span className={`font-cyrillic ${className}`}>
      {parts.map((part, idx) => {
        if (idx % 2 === 1) {
          const rawWord = rawParts[idx] || part;
          return (
            <span
              key={idx}
              role="button"
              tabIndex={0}
              className="ru-word-token"
              onClick={(e) => {
                e.stopPropagation();
                onWordClick(rawWord, e.currentTarget.getBoundingClientRect());
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onWordClick(rawWord, e.currentTarget.getBoundingClientRect());
                }
              }}
            >
              {part}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
};
