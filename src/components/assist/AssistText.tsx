import React, { useMemo } from 'react';
import type { FuriganaMode } from '../../utils/accessibilitySettings';
import { tokenizeAssistText } from '../../utils/easyJapanese';

interface AssistTextProps {
  text: string;
  furiganaMode: FuriganaMode;
  glossaryEnabled: boolean;
  onSelectGlossaryTerm?: (termId: string) => void;
  className?: string;
}

/**
 * Safely renders Japanese disaster text with verified <ruby> furigana
 * and clickable Disaster Glossary highlights using pure React nodes (zero raw HTML).
 */
export const AssistText: React.FC<AssistTextProps> = ({
  text,
  furiganaMode,
  glossaryEnabled,
  onSelectGlossaryTerm,
  className,
}) => {
  const tokens = useMemo(
    () => tokenizeAssistText(text, furiganaMode, glossaryEnabled),
    [text, furiganaMode, glossaryEnabled],
  );

  return (
    <span className={className}>
      {tokens.map((token, idx) => {
        const inner = token.reading ? (
          <ruby>
            {token.text}
            <rp>（</rp>
            <rt className="text-slate-500 dark:text-slate-400">{token.reading}</rt>
            <rp>）</rp>
          </ruby>
        ) : (
          token.text
        );

        if (token.glossaryId && glossaryEnabled && onSelectGlossaryTerm) {
          return (
            <button
              key={`${idx}-${token.text}`}
              type="button"
              onClick={() => onSelectGlossaryTerm(token.glossaryId!)}
              className="inline underline decoration-dotted underline-offset-4 decoration-[var(--nein-accent)] hover:bg-[var(--nein-accent-soft)] rounded px-0.5 font-semibold text-inherit cursor-pointer"
              title="防災用語解説を開く / Open Disaster Glossary"
            >
              {inner}
            </button>
          );
        }

        return <React.Fragment key={`${idx}-${token.text}`}>{inner}</React.Fragment>;
      })}
    </span>
  );
};
