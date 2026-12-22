import React from 'react';
import { useSettings } from '../context/SettingsContext';

function renderInline(text: string, formatRu: (s: string) => string): React.ReactNode[] {
  const transformed = formatRu(text);
  // Tokenize **bold**, `code`, and *italic* recursively for nested markers
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*(?:(?!\*\*).)+\*\*|`[^`]+`|\*(?:(?!\*).)+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(transformed)) !== null) {
    if (match.index > lastIdx) {
      parts.push(transformed.slice(lastIdx, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**')) {
      parts.push(<strong key={key++}>{renderInline(tok.slice(2, -2), (s) => s)}</strong>);
    } else if (tok.startsWith('`')) {
      parts.push(<code key={key++}>{tok.slice(1, -1)}</code>);
    } else {
      parts.push(<em key={key++}>{renderInline(tok.slice(1, -1), (s) => s)}</em>);
    }
    lastIdx = match.index + tok.length;
  }
  if (lastIdx < transformed.length) {
    parts.push(transformed.slice(lastIdx));
  }
  return parts;
}

export const MarkdownLite: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const { formatRu } = useSettings();
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    // Markdown table
    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const headers = line.replace(/^\||\|$/g, '').split('|').map((s) => s.trim());
      i += 2; // skip separator row
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i].trim().replace(/^\||\|$/g, '').split('|').map((s) => s.trim())
        );
        i++;
      }
      blocks.push(
        <div key={key++} className="w-full max-w-full overflow-x-auto my-3 rounded-lg border border-[var(--border-subtle)] -mx-0.5 px-0.5">
          <table className="min-w-[460px]">
            <thead>
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi}>{renderInline(h, formatRu)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci}>{renderInline(cell, formatRu)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    if (line.startsWith('### ') || line.startsWith('#### ')) {
      blocks.push(<h4 key={key++}>{renderInline(line.replace(/^#+\s*/, ''), formatRu)}</h4>);
      i++;
      continue;
    }

    // Unordered list
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={key++}>
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it, formatRu)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Paragraph (join contiguous non-special lines)
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('- ') &&
      !lines[i].trim().startsWith('* ') &&
      !lines[i].trim().startsWith('#')
    ) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(<p key={key++}>{renderInline(para.join(' '), formatRu)}</p>);
  }

  return <div className={`prose-editorial text-[0.94rem] min-w-0 max-w-full break-words ${className}`}>{blocks}</div>;
};
